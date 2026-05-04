# 🚀 UMUHINZI AI Hosting Guide (Vercel + GitHub)

Follow these steps exactly to have your AI working perfectly on Vercel without any API errors.

## Phase 1: Preparation
1. **Download the Zip** of your project or **Sync to GitHub**.
2. Go to the [Google AI Studio API Key page](https://aistudio.google.com/app/apikey) and copy your **API Key**.

## Option A: Vercel (Most Popular)
1. Push your code to GitHub.
2. Link the repo in Vercel.
3. Add `GEMINI_API_KEY` in the Environment Variables section.
4. **IMPORTANT:** If you add the key AFTER deploying, you must click the "..." next to your deployment and select **REDEPLOY**.

## Option B: Netlify (Alternative Free Choice)
Netlify is an excellent alternative if you find Vercel's deployment flow tricky.
1. Connect your GitHub to [Netlify.com](https://netlify.com).
2. Go to **Site Configuration -> Environment Variables**.
3. Create a variable:
   - Key: `GEMINI_API_KEY`
   - Value: (Your API Key)
4. Go to **Deploys** and click **Trigger Deploy -> Clear cache and deploy site** to ensure the key is active.

## Phase 3: Troubleshooting (Read if AI Fails)
If you see "AI Service NOT active":
1. **The Re-deploy Rule:** On almost all free hosts, changing a variable does nothing until you **RE-DEPLOY** the site.
2. **Typos:** Ensure there are no spaces before or after your key.
3. **Variable Names:** Ensure it is exactly `GEMINI_API_KEY`. The app also checks `VITE_GEMINI_API_KEY` for extra safety.

## Real-Time Search
The AI is now configured with **Google Search Grounding**. This means it can find live sports results (like CAVB matches) and news that isn't in its memory yet.

**Status: READY FOR HOSTING!**
