// Gemini client with retries and a fallback model.
// Set MOCK_AI=1 in .env to run without Gemini (for UI testing or when the free tier is down).
import { GoogleGenAI } from '@google/genai';
import { mockGenerate } from './mock.js';

const ai = process.env.MOCK_AI === '1' ? null : new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODELS = [process.env.GEMINI_MODEL, process.env.GEMINI_FALLBACK_MODEL].filter(Boolean);
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function generate(request, onStatus = () => {}) {
  if (!ai) return mockGenerate(request);
  let lastErr;
  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await ai.models.generateContent({ ...request, model });
        res.modelUsed = model;
        return res;
      } catch (err) {
        lastErr = err;
        if (err.status !== 503 && err.status !== 429) throw err;
        onStatus(`${model} is busy, retrying (${attempt}/2)…`);
        await sleep(2000 * attempt);
      }
    }
    if (MODELS.length > 1) onStatus('Switching to backup model…');
  }
  throw lastErr;
}
