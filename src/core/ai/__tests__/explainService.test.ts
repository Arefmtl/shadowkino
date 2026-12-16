import { describe, expect, it } from "vitest";
import { parseExplanationJson } from "../explainService";

describe("parseExplanationJson", () => {
  it("parses plain JSON responses matching SegmentExplanationSchema", () => {
    const raw = JSON.stringify({
      chunks: [
        {
          phrase: "dive right in",
          pos: "phrasal verb",
          meaning: "بی‌تردید وارد کاری شدن",
          usage: "Informal encouragement.",
        },
      ],
      grammar: "Imperative verb phrase.",
      nuance: "Warm and encouraging.",
    });

    const parsed = parseExplanationJson(raw);
    expect(parsed.chunks).toHaveLength(1);
    expect(parsed.chunks[0].phrase).toBe("dive right in");
    expect(parsed.grammar).toBe("Imperative verb phrase.");
  });

  it("strips markdown code fences before parsing", () => {
    const raw = [
      "```json",
      JSON.stringify({
        chunks: [
          {
            phrase: "truth be told",
            pos: "idiom",
            meaning: "راستش را بخواهید",
          },
        ],
      }),
      "```",
    ].join("\n");

    const parsed = parseExplanationJson(raw);
    expect(parsed.chunks[0].phrase).toBe("truth be told");
  });

  it("rejects malformed JSON or invalid schema shapes", () => {
    expect(() => parseExplanationJson("{bad json")).toThrow();
    expect(() =>
      parseExplanationJson(JSON.stringify({ chunks: [{ phrase: "" }] }))
    ).toThrow();
  });
});
