export interface WordMeaning {
  partOfSpeech: string;
  definitions: string[];
  example?: string;
}

export interface WordLookupResult {
  word: string;
  found: boolean;
  phonetic: string;
  audioUrl: string;
  meanings: WordMeaning[];
}

const cache = new Map<string, WordLookupResult>();

/** Lowercases and strips surrounding punctuation, keeping inner apostrophes/hyphens. */
export function normalizeLookupWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[^a-z0-9]+/i, "")
    .replace(/[^a-z0-9]+$/i, "");
}

function emptyResult(word: string): WordLookupResult {
  return { word, found: false, phonetic: "", audioUrl: "", meanings: [] };
}

interface RawEntry {
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{ definition?: string; example?: string }>;
  }>;
}

export function parseDictionaryEntries(
  word: string,
  data: unknown
): WordLookupResult {
  if (!Array.isArray(data) || data.length === 0) return emptyResult(word);
  const entries = data as RawEntry[];

  let phonetic = "";
  let audioUrl = "";
  const meanings: WordMeaning[] = [];

  for (const entry of entries) {
    if (!phonetic) {
      phonetic =
        entry.phonetic ??
        entry.phonetics?.find((p) => p.text)?.text ??
        "";
    }
    if (!audioUrl) {
      audioUrl = entry.phonetics?.find((p) => p.audio)?.audio ?? "";
    }
    for (const m of entry.meanings ?? []) {
      const defs = (m.definitions ?? [])
        .map((d) => d.definition?.trim() ?? "")
        .filter(Boolean)
        .slice(0, 3);
      if (defs.length === 0) continue;
      const example = (m.definitions ?? []).find((d) => d.example)?.example;
      meanings.push({
        partOfSpeech: m.partOfSpeech ?? "",
        definitions: defs,
        example,
      });
    }
  }

  if (meanings.length === 0) return emptyResult(word);
  return { word, found: true, phonetic, audioUrl, meanings: meanings.slice(0, 4) };
}

/**
 * Looks up an English word via the free dictionaryapi.dev service.
 * Never throws: network/404 errors resolve to `found: false`.
 */
export async function lookupEnglishWord(
  rawWord: string,
  signal?: AbortSignal
): Promise<WordLookupResult> {
  const word = normalizeLookupWord(rawWord);
  if (!word) return emptyResult("");

  const cached = cache.get(word);
  if (cached) return cached;

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal }
    );
    if (!res.ok) {
      const miss = emptyResult(word);
      if (res.status === 404) cache.set(word, miss);
      return miss;
    }
    const result = parseDictionaryEntries(word, await res.json());
    cache.set(word, result);
    return result;
  } catch {
    return emptyResult(word);
  }
}
