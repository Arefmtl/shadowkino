import { describe, expect, it } from "vitest";
import { normalizeLookupWord, parseDictionaryEntries } from "../lookup";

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
});
