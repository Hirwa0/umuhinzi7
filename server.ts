import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json()); // Essential for parsing POST bodies
const PORT = process.env.PORT || 3000;

/**
 * Universal Key Discovery Logic
 */
function getActiveKey() {
  const possibleKeys = [
    'GEMINI_API_KEY',
    'VITE_GEMINI_API_KEY',
    'VITE_APP_ENGINE_TOKEN',
    'GOOGLE_API_KEY',
    'AI_KEY',
    'API_KEY',
    'GEMINI_TOKEN',
    'GOOGLE_AI_KEY'
  ];

  for (const k of possibleKeys) {
    const val = process.env[k];
    if (val) {
      const clean = val.replace(/['"]+/g, '').trim();
      if (clean.length > 10) return { key: clean, source: k };
    }
  }
  return { key: null, source: "None" };
}

// Configuration probe for the frontend
app.get("/api/ai-config", (req, res) => {
  const { key, source } = getActiveKey();
  res.json({ 
    status: key ? "configured" : "missing",
    detectedSource: source,
    instruction: key ? "System Online" : "CRITICAL: Set GEMINI_API_KEY in your hosting dashboard and RE-DEPLOY.",
    envKeysFound: Object.keys(process.env).filter(k => k.includes('API') || k.includes('KEY') || k.includes('GEMINI'))
  });
});

// AI Proxy Route - The "100% Success" Fix
app.post("/api/chat", async (req, res) => {
  try {
    const { key } = getActiveKey();
    if (!key) {
      return res.status(500).json({ error: "AI Service is not active on this host. GEMINI_API_KEY is missing." });
    }

    const { model, contents, generationConfig, tools } = req.body;
    const genAI = new GoogleGenerativeAI(key);
    
    // Use the requested model or default to high-performance one
    const modelId = model || "gemini-2.0-flash";
    
    // Enhanced config with Google Search tool for "live" answers
    const aiModel = genAI.getGenerativeModel({ 
      model: modelId,
      tools: tools || [{ googleSearch: {} }] 
    });

    console.log(`[AI Proxy] Processing request: model=${modelId}, grounding=${!!(tools || true)}`);
    
    const result = await aiModel.generateContent({ 
      contents, 
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 2048,
        ...generationConfig
      } 
    });

    const response = await result.response;
    const text = response.text();

    res.json({ 
      candidates: [{ 
        content: { parts: [{ text }] },
        groundingMetadata: response.candidates?.[0]?.groundingMetadata 
      }] 
    });
  } catch (error: any) {
    console.error("[AI Proxy Error]", error);
    res.status(error.status || 500).json({ 
      error: error.message || "Internal AI Proxy Error",
      code: error.code || "UNKNOWN"
    });
  }
});

async function setupVite() {
  const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*all", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    } else {
      app.get("*all", (req, res) => {
        res.status(500).send("Build artifacts missing. Please run 'npm run build' first.");
      });
    }
  }

  // Bind to 0.0.0.0 for external access (Local/Docker only)
  const isCloud = process.env.VERCEL === "1" || process.env.NETLIFY === "1" || process.env.RENDER === "1";
  
  if (!isCloud) {
    app.listen(Number(PORT), "0.0.0.0", () => {
      console.log(`[UMUHINZI AI] Server running on port ${PORT}`);
      console.log(`[UMUHINZI AI] Mode: ${isProd ? 'Production' : 'Development'}`);
    });
  }
}

setupVite().catch(err => console.error("Vite setup error:", err));

export default app;
