import { describe, expect, it } from "vitest";
import { enProfile, getTargetLanguageProfile } from "../index";

describe("enProfile", () => {
  it("normalizes typographic quotes, dashes, and non-breaking spaces", () => {
    expect(enProfile.normalizeChar("’")).toBe("'");
    expect(enProfile.normalizeChar("‘")).toBe("'");
    expect(enProfile.normalizeChar("“")).toBe('"');
    expect(enProfile.normalizeChar("”")).toBe('"');
    expect(enProfile.normalizeChar("—")).toBe("-");
    expect(enProfile.normalizeChar("–")).toBe("-");
    expect(enProfile.normalizeChar("\u00a0")).toBe(" ");
    expect(enProfile.normalizeChar("a")).toBe("a");
  });

  it("tokenizes English sentences into words cleanly", () => {
    expect(enProfile.tokenizeWords("  Hello   world,  how's it going? ")).toEqual([
      "Hello",
      "world,",
      "how's",
      "it",
      "going?",
    ]);
    expect(enProfile.tokenizeWords("   ")).toEqual([]);
  });

  it("resolves English profile from language registry", () => {
    const profile = getTargetLanguageProfile("en");
    expect(profile.code).toBe("en");
    expect(profile.dir).toBe("ltr");
    expect(profile.supportsFirstLetterMode).toBe(true);
  });
});
