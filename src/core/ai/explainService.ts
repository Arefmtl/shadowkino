import {
  type LessonSegment,
  type SegmentExplanation,
  SegmentExplanationSchema,
  type UiLocale,
} from "@/core/types/lesson";
import { getDb } from "@/store/db";
import type { AiProviderType } from "@/store/preferences";

export interface AiProviderConfig {
  provider: AiProviderType;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export const DEFAULT_AI_MODELS: Record<
  Exclude<AiProviderType, "none">,
  string
> = {
  gemini: "gemini-2.5-flash",
  openrouter: "google/gemini-2.0-flash-exp:free",
  groq: "llama-3.3-70b-versatile",
  ollama: "llama3.2",
};

/**
 * Strips optional markdown fences and validates AI JSON against SegmentExplanationSchema.
 */
export function parseExplanationJson(rawText: string): SegmentExplanation {
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    cleaned = fenceMatch[1].trim();
  }

  const parsed: unknown = JSON.parse(cleaned);
  return SegmentExplanationSchema.parse(parsed);
}

function buildPrompt(
  text: string,
  locale: UiLocale,
  lessonTitle: string
): string {
  const explainLang =
    locale === "fa"
      ? "Persian (natural, idiomatic Farsi)"
      : "English (clear, concise learner-friendly English)";

  return [
    `You are an expert English language coach helping a learner study the video "${lessonTitle}".`,
    `Analyze this English line: ${JSON.stringify(text)}`,
    `Write all meanings, usage notes, grammar, and nuance in ${explainLang}.`,
    `Return ONLY valid JSON matching this exact shape (no markdown fences, no extra text):`,
    `{`,
    `  "chunks": [`,
    `    { "phrase": "multi-word idiom or key vocab", "baseForm": "optional dictionary form", "pos": "part of speech", "meaning": "...", "usage": "short practical note" }`,
    `  ],`,
    `  "grammar": "1-2 sentences on the key grammar pattern",`,
    `  "nuance": "register/tone/cultural note"`,
    `}`,
  ].join("\n");
}

/**
 * Requests a segment explanation directly from the user's configured BYOK or local AI endpoint.
 */
export async function requestSegmentExplanation(params: {
  text: string;
  locale: UiLocale;
  lessonTitle: string;
  config: AiProviderConfig;
}): Promise<SegmentExplanation> {
  const { text, locale, lessonTitle, config } = params;
  if (config.provider === "none") {
    throw new Error("No AI provider configured.");
  }

  const model =
    config.model.trim() || DEFAULT_AI_MODELS[config.provider];
  const prompt = buildPrompt(text, locale, lessonTitle);

  if (config.provider === "gemini") {
    const key = config.apiKey.trim();
    if (!key) throw new Error("Gemini API key is required.");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.3,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini request failed (${res.status})`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error("Empty Gemini response.");
    return parseExplanationJson(raw);
  }

  // OpenAI-compatible endpoints (OpenRouter, Groq, Ollama)
  let baseUrl = config.baseUrl.trim();
  if (config.provider === "openrouter") {
    baseUrl = "https://openrouter.ai/api/v1";
  } else if (config.provider === "groq") {
    baseUrl = "https://api.groq.com/openai/v1";
  } else if (!baseUrl) {
    baseUrl = "http://localhost:11434/v1";
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.provider !== "ollama") {
    const key = config.apiKey.trim();
    if (!key) throw new Error(`${config.provider} API key is required.`);
    headers.Authorization = `Bearer ${key}`;
  }

  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.3,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    throw new Error(`AI provider request failed (${res.status})`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) throw new Error("Empty AI response.");
  return parseExplanationJson(raw);
}

/**
 * Resolves a segment explanation from:
 * 1) pre-cached lesson JSON -> 2) Dexie IndexedDB cache -> 3) optional live BYOK call.
 */
export async function resolveSegmentExplanation(params: {
  lessonId: string;
  lessonTitle: string;
  segment: LessonSegment;
  locale: UiLocale;
  config: AiProviderConfig;
  forceRefresh?: boolean;
}): Promise<{
  explanation: SegmentExplanation | null;
  source: "bundled" | "cache" | "live" | "none";
}> {
  const {
    lessonId,
    lessonTitle,
    segment,
    locale,
    config,
    forceRefresh = false,
  } = params;

  const bundled = segment.explain?.[locale] ?? segment.explain?.en;
  if (!forceRefresh && bundled) {
    return { explanation: bundled, source: "bundled" };
  }

  const db = getDb();
  const cacheKey = `${lessonId}:${segment.id}:${locale}`;

  if (!forceRefresh && db) {
    const cached = await db.aiCache.get(cacheKey);
    if (cached) {
      try {
        return {
          explanation: parseExplanationJson(cached.payloadJson),
          source: "cache",
        };
      } catch {
        // Ignore corrupted cache entry and continue
      }
    }
  }

  if (config.provider === "none") {
    return { explanation: bundled ?? null, source: bundled ? "bundled" : "none" };
  }

  const live = await requestSegmentExplanation({
    text: segment.text,
    locale,
    lessonTitle,
    config,
  });

  if (db) {
    await db.aiCache.put({
      key: cacheKey,
      locale,
      payloadJson: JSON.stringify(live),
      createdAt: Date.now(),
    });
  }

  return { explanation: live, source: "live" };
}
