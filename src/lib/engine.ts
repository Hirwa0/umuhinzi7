import { Type, ThinkingLevel } from "../types";

export { Type, ThinkingLevel };

let isConfigured: boolean | null = null;
let isInitializing = false;

async function checkConfig() {
  if (isConfigured !== null) return isConfigured;
  if (isInitializing) return false;

  isInitializing = true;
  try {
    const res = await fetch(`/api/ai-config?t=${Date.now()}`);
    if (res.ok) {
      const data = await res.json();
      isConfigured = data.status === "configured";
    }
  } catch (e) {
    console.warn("[AI Engine] Config check failed:", e);
  } finally {
    isInitializing = false;
  }
  return !!isConfigured;
}

export const isAiConfigured = async () => await checkConfig();

/**
 * Hard reset for AI configuration
 */
export async function resetAiEngine() {
  isConfigured = null;
  isInitializing = false;
  console.log("[AI Engine] Internal state reset. Next call will re-check server config.");
}

const ENGINE_MODEL = "gemini-2.0-flash"; 
const FALLBACK_MODELS = [
  "gemini-1.5-flash",
  "gemini-1.5-pro",
  "gemini-pro"
];

/**
 * Intelligent Engine Integration using Backend Proxy
 */
export async function callEngine<T = any>(
  fn: (ai: any, model: string) => Promise<T>,
  retries = 3,
  delay = 1500,
  onBusyState?: (busy: boolean) => void,
  isInternalRetry = false
): Promise<T> {
  if (!isInternalRetry) onBusyState?.(true);

  const modelsToTry = [ENGINE_MODEL, ...FALLBACK_MODELS];
  let lastError: any = null;

  for (const modelName of modelsToTry) {
    let currentRetries = retries;
    while (currentRetries >= 0) {
      try {
        const aiProxyStub = {
          models: {
            generateContent: async (params: any) => {
              const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: params.model || modelName,
                  contents: params.contents,
                  generationConfig: params.config || {}
                })
              });
              
              if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "AI Proxy Communication Failed");
              }
              const data = await res.json();
              return {
                text: data.candidates[0].content.parts[0].text,
                candidates: data.candidates
              };
            },
            generateContentStream: async (params: any) => {
              const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: params.model || modelName,
                  contents: params.contents,
                  generationConfig: params.config || {}
                })
              });
              
              if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "AI Proxy Streaming Failed");
              }
              const data = await res.json();
              
              // Return an async iterator to match the SDK expectation
              return {
                async *[Symbol.asyncIterator]() {
                  yield {
                    text: data.candidates[0].content.parts[0].text,
                    candidates: data.candidates
                  };
                }
              };
            }
          },
          // Maintain legacy compatibility
          getGenerativeModel: (config: any) => ({
            generateContent: async (params: any) => {
              return await (aiProxyStub.models.generateContent({ ...params, model: config.model }));
            }
          })
        };

        const result = await fn(aiProxyStub as any, modelName);
        if (!isInternalRetry) onBusyState?.(false);
        return result;
      } catch (error: any) {
        lastError = error;
        console.error(`[AI Proxy Attempt] ${modelName} failed:`, error.message);
        
        if (error.message?.includes("429") || error.message?.includes("busy")) {
          await new Promise(r => setTimeout(r, delay));
          currentRetries--;
          continue;
        }
        break;
      }
    }
  }

  if (!isInternalRetry) onBusyState?.(false);
  throw lastError || new Error("AI service is currently unresponsive through the proxy anchor.");
}

/**
 * Optimized result parser
 */
export function parseEngineResponse(response: any): any {
  if (!response) return "";
  let text = "";
  try {
    text = typeof response.text === 'function' ? response.text() : (response.text || String(response));
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    }
    return text;
  } catch (e) {
    return text || String(response);
  }
}

/**
 * Agricultural Image Generation via Unsplash (Reliable Fallback)
 */
export async function generateEngineImage(prompt: string, onBusyState?: (busy: boolean) => void): Promise<string | null> {
  onBusyState?.(true);
  const query = encodeURIComponent(prompt.slice(0, 50));
  const randomId = Math.floor(Math.random() * 1000);
  const url = `https://images.unsplash.com/photo-1592982537447-6f2a6a0c7c18?auto=format&fit=crop&q=80&w=800&q=agriculture,farming,${query}&sig=${randomId}`;
  onBusyState?.(false);
  return url;
}
