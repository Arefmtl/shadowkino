import { describe, expect, it } from "vitest";
import {
  buildCustomSegments,
  decodeSubtitleBuffer,
  extractYouTubeVideoId,
  inferTitleFromFilename,
  mergeCuesIntoSegments,
  parseSubtitleText,
} from "../parser";

describe("subtitle & YouTube parser", () => {
  it("extracts YouTube video IDs from URLs and raw IDs", () => {
    expect(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=qp0HIF3SfI4")
    ).toBe("qp0HIF3SfI4");
    expect(
      extractYouTubeVideoId("https://youtu.be/Y_paSrH2ffw?si=abc")
    ).toBe("Y_paSrH2ffw");
    expect(
      extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")
    ).toBe("dQw4w9WgXcQ");
    expect(
      extractYouTubeVideoId("https://www.youtube.com/embed/5MgBikgcWnY")
    ).toBe("5MgBikgcWnY");
    expect(extractYouTubeVideoId("MBRqu0YOH14")).toBe("MBRqu0YOH14");
    expect(extractYouTubeVideoId("https://example.com/not-youtube")).toBeNull();
  });

  it("parses SRT and VTT subtitles, strips tags & noise, and merges sentences", () => {
    const srt = `\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\n<i>[Music]</i>\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,200\r\n<b>Hello</b> everyone,\r\n\r\n3\r\n00:00:05,400 --> 00:00:08,000\r\nStacy: welcome back to KinoType!\r\n`;
    const cues = parseSubtitleText(srt);
    expect(cues).toHaveLength(2);
    expect(cues[0].text).toBe("Hello everyone,");
    expect(cues[1].text).toBe("welcome back to KinoType!");

    const merged = mergeCuesIntoSegments(cues);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toEqual({
      start: 3,
      end: 8,
      text: "Hello everyone, welcome back to KinoType!",
    });

    const vtt = `WEBVTT\n\nNOTE ignore this\n\n00:01.000 --> 00:03.500 align:start position:0%\nFirst line here.\n\n00:04.000 --> 00:06.200\n♪ ♪\n\n00:07.000 --> 00:09.000\nSecond sentence!`;
    const vttCues = parseSubtitleText(vtt);
    expect(vttCues).toHaveLength(2);
    expect(vttCues[0].start).toBe(1);
    expect(vttCues[1].text).toBe("Second sentence!");
  });

  it("builds custom segments with optional Persian alignment", () => {
    const enSrt = `1\n00:00:02,000 --> 00:00:05,000\nPractice makes progress.\n\n2\n00:00:06,000 --> 00:00:09,000\nKeep going every day.`;
    const faSrt = `1\n00:00:02,100 --> 00:00:04,900\nتمرین باعث پیشرفت می‌شود.`;

    const bilingual = buildCustomSegments(enSrt, faSrt);
    expect(bilingual).toHaveLength(2);
    expect(bilingual[0].translations.fa).toBe("تمرین باعث پیشرفت می‌شود.");
    expect(bilingual[1].translations.fa).toBe("");

    const englishOnly = buildCustomSegments(enSrt, null);
    expect(englishOnly[0].translations.fa).toBe("");
  });

  it("decodes UTF-8 and Windows-1256 Persian subtitle buffers", () => {
    const utf8Text = "سلام دنیا";
    const utf8Buf = new TextEncoder().encode(`\uFEFF${utf8Text}`).buffer;
    expect(decodeSubtitleBuffer(utf8Buf)).toBe(utf8Text);

    // Windows-1256 bytes for "سلام" (0xD3=س, 0xE1=ل, 0xC7=ا, 0xE3=م) which are invalid UTF-8
    const winBytes = new Uint8Array([0xd3, 0xe1, 0xc7, 0xe3]);
    expect(decodeSubtitleBuffer(winBytes.buffer)).toBe("سلام");

    expect(inferTitleFromFilename("TED_Talk-2025.mp4")).toBe("TED Talk 2025");
  });
});
