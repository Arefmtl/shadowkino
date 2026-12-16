import { describe, expect, it } from "vitest";
import { parseGoogleFontInput } from "../googleFonts";

describe("parseGoogleFontInput", () => {
  it("parses plain font names and normalizes whitespace", () => {
    const parsed = parseGoogleFontInput("  Playpen   Sans  ");
    expect(parsed).toEqual({
      fontName: "Playpen Sans",
      cssUrl:
        "https://fonts.googleapis.com/css2?family=Playpen+Sans:wght@400;500;600;700&display=swap",
    });
  });

  it("parses Google Fonts specimen and CSS2 URLs", () => {
    expect(
      parseGoogleFontInput("https://fonts.google.com/specimen/Fira+Code")
    ).toEqual({
      fontName: "Fira Code",
      cssUrl:
        "https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&display=swap",
    });

    expect(
      parseGoogleFontInput(
        "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap"
      )
    ).toEqual({
      fontName: "Space Grotesk",
      cssUrl:
        "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap",
    });
  });

  it("rejects empty strings, invalid characters, and non-Google domains", () => {
    expect(parseGoogleFontInput("")).toBeNull();
    expect(parseGoogleFontInput("https://evil.example.com/font.css")).toBeNull();
    expect(parseGoogleFontInput("<script>alert(1)</script>")).toBeNull();
  });
});
