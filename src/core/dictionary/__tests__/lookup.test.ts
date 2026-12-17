import { afterEach, describe, expect, it, vi } from "vitest";
import {
  lookupEnglishWord,
  normalizeLookupWord,
  parseDictionaryEntries,
} from "../lookup";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dictionary lookup", () => {
  it("normalizes words", () => {
    expect(normalizeLookupWord("  Hello, ")).toBe("hello");
    expect(normalizeLookupWord("\"don't!\"")).toBe("don't");
    expect(normalizeLookupWord("...")).toBe("");
  });

  it("parses dictionary entries", () => {
    const result = parseDictionaryEntries("run", [
      {
        phonetic: "/rʌn/",
        phonetics: [{ audio: "https://x/run.mp3" }],
        meanings: [
          {
            partOfSpeech: "verb",
            definitions: [{ definition: "To move fast.", example: "I run." }],
          },
        ],
      },
    ]);
    expect(result.found).toBe(true);
    expect(result.phonetic).toBe("/rʌn/");
    expect(result.audioUrl).toBe("https://x/run.mp3");
    expect(result.meanings[0].definitions[0]).toBe("To move fast.");
    expect(result.meanings[0].example).toBe("I run.");
  });

  it("returns not found for invalid payloads", () => {
    expect(parseDictionaryEntries("x", { title: "No Definitions Found" }).found).toBe(false);
    expect(parseDictionaryEntries("x", []).found).toBe(false);
  });

  it("fetches and caches dictionary hits", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          phonetic: "/ˈkɪnoʊ/",
          meanings: [
            {
              partOfSpeech: "noun",
              definitions: [{ definition: "Cinema-inspired practice." }],
            },
          ],
        },
      ],
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await lookupEnglishWord("KinotypeHitTest!");
    const second = await lookupEnglishWord("kinotypehittest");

    expect(first.found).toBe(true);
    expect(first.phonetic).toBe("/ˈkɪnoʊ/");
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("caches 404 misses and skips fetch for empty input", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal("fetch", fetchMock);

    expect((await lookupEnglishWord("...")).found).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();

    const miss1 = await lookupEnglishWord("nonexistentwordxyz1");
    const miss2 = await lookupEnglishWord("nonexistentwordxyz1");
    expect(miss1.found).toBe(false);
    expect(miss2.found).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns not found without caching on transient network errors", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            meanings: [
              { partOfSpeech: "verb", definitions: [{ definition: "Recover." }] },
            ],
          },
        ],
      });
    vi.stubGlobal("fetch", fetchMock);

    const failed = await lookupEnglishWord("transientwordtest");
    expect(failed.found).toBe(false);

    const recovered = await lookupEnglishWord("transientwordtest");
    expect(recovered.found).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
