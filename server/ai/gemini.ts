import { GoogleGenAI } from '@google/genai';

/** Returns a Gemini client, or null when no API key is configured. */
export function createGeminiClient(apiKey: string | undefined): GoogleGenAI | null {
  return apiKey ? new GoogleGenAI({ apiKey }) : null;
}

export type GeminiClient = GoogleGenAI;
