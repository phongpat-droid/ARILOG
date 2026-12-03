import { GoogleGenAI, type ContentListUnion, type Schema } from "@google/genai";

let genaiClient: GoogleGenAI | null = null;

// In-memory cooldown tracker so overloaded (503) or quota-full (429) models are skipped briefly
const modelCooldownUntil = new Map<string, number>();

const DEFAULT_FALLBACK_POOL = [
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash-lite",
];

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in .env.local.");
  }
  if (!genaiClient) {
    genaiClient = new GoogleGenAI({ apiKey });
  }
  return genaiClient;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.8-flash";
}

function getModelPool(): string[] {
  const primary = getGeminiModel();
  const customFallbacks = (process.env.GEMINI_FALLBACK_MODELS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return Array.from(
    new Set([primary, ...customFallbacks, ...DEFAULT_FALLBACK_POOL])
  );
}

function classifyFailoverError(err: unknown): {
  shouldFailover: boolean;
  cooldownMs: number;
} {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();

  // Quota / Rate limit reached on this model -> cool down 5 minutes & switch to next model
  if (
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("rate limit")
  ) {
    return { shouldFailover: true, cooldownMs: 5 * 60 * 1000 };
  }

  // Model unavailable / deprecated for this key -> cool down 30 minutes
  if (msg.includes("404") || msg.includes("not_found")) {
    return { shouldFailover: true, cooldownMs: 30 * 60 * 1000 };
  }

  // Temporary high demand / server overload -> cool down 60 seconds
  if (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("500") ||
    msg.includes("internal")
  ) {
    return { shouldFailover: true, cooldownMs: 60 * 1000 };
  }

  return { shouldFailover: false, cooldownMs: 0 };
}

/**
 * Generates structured JSON with automatic multi-model failover across Gemini Flash models.
 * Automatically switches to the next available model on 429 (quota full), 503 (high demand),
 * or 404 (deprecated), and remembers cooled-down models to keep scans fast.
 */
export async function generateJsonWithFallback<T>(params: {
  contents: ContentListUnion;
  temperature?: number;
  responseSchema?: Schema;
}): Promise<T> {
  const ai = getGeminiClient();
  const pool = getModelPool();
  const now = Date.now();

  // Try healthy models first; if all are cooling down, still try the remaining ones as last resort
  const healthy = pool.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now);
  const cooling = pool.filter((m) => (modelCooldownUntil.get(m) ?? 0) > now);
  const orderedModels = [...healthy, ...cooling];

  let lastError: unknown;

  for (const model of orderedModels) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          temperature: params.temperature ?? 0.2,
          responseMimeType: "application/json",
          ...(params.responseSchema
            ? { responseSchema: params.responseSchema }
            : {}),
        },
      });
      // Success clears any prior cooldown on this model
      modelCooldownUntil.delete(model);
      return parseJsonFromModel<T>(res.text || "");
    } catch (err) {
      lastError = err;
      const { shouldFailover, cooldownMs } = classifyFailoverError(err);
      if (!shouldFailover) {
        throw err;
      }
      modelCooldownUntil.set(model, Date.now() + cooldownMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini Flash models are temporarily busy or at quota.");
}

/**
 * Parses a data URL (data:image/jpeg;base64,...) or raw base64 string into { mimeType, data }.
 */
export function parseBase64Image(input: string): { mimeType: string; data: string } {
  const match = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: "image/jpeg", data: input };
}

/**
 * Safely strips markdown code fences and parses JSON from Gemini response text.
 */
export function parseJsonFromModel<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Fallback: extract first JSON object or array block if surrounded by commentary
    const firstObj = cleaned.indexOf("{");
    const lastObj = cleaned.lastIndexOf("}");
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(cleaned.slice(firstObj, lastObj + 1)) as T;
    }
    const firstArr = cleaned.indexOf("[");
    const lastArr = cleaned.lastIndexOf("]");
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(cleaned.slice(firstArr, lastArr + 1)) as T;
    }
    throw new Error("Invalid JSON returned by AI model.");
  }
}
