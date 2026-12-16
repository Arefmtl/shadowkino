import type { LessonSegment } from "@/core/types/lesson";

export interface ParsedSubtitleCue {
  start: number;
  end: number;
  text: string;
}

const YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts a canonical 11-character YouTube video ID from any standard,
 * shortened, shorts, embed URL, or bare ID string.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YT_ID_REGEX.test(trimmed)) return trimmed;

  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

/**
 * Decodes subtitle file bytes with UTF-8 strict validation first, falling
 * back cleanly to Windows-1256 for legacy Persian `.srt` files and then UTF-8.
 */
export function decodeSubtitleBuffer(buffer: ArrayBuffer): string {
  try {
    const utf8 = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return utf8.replace(/^\uFEFF/, "");
  } catch {
    try {
      const win1256 = new TextDecoder("windows-1256", { fatal: false }).decode(
        buffer
      );
      return win1256.replace(/^\uFEFF/, "");
    } catch {
      return new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");
    }
  }
}

function parseTimestamp(ts: string): number {
  const clean = ts.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function cleanRawCueText(raw: string): string {
  const withoutTags = raw.replace(/<[^>]+>/g, " ");
  const decoded = decodeHtmlEntities(withoutTags);
  return decoded.replace(/\s+/g, " ").trim();
}

function isNonSpeechCue(text: string): boolean {
  if (!text) return true;
  if (/^Translator:/i.test(text) || /^Reviewer:/i.test(text)) return true;
  if (/(?:Subtitles|Captioned|Transcribed) by/i.test(text)) return true;
  if (/^https?:\/\//i.test(text)) return true;
  if (/\|/.test(text) && !/[.?!]$/.test(text.trim())) return true;
  if (
    /(?:upbeat music|background music|sound effect|\bbeep\b|\bchime\b)/i.test(
      text
    ) &&
    /^[\(\[\{♪♫\*]/.test(text.trim())
  ) {
    return true;
  }
  const stripped = text.replace(/\[[^\]]*\]|\([^)]*\)|♪[^♪]*♪/g, "").trim();
  return stripped.length === 0;
}

function stripInlineMarkers(text: string): string {
  return text
    .replace(/^\([^)]*:[^)]*\)\s*/g, "")
    .replace(/^(?!For example|Note|Tip|Step|Hint)[A-Z][a-z]{1,15}:\s+/g, "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(
      /\((?:music|applause|laughter|cheering|sighs|laughs|screaming|gasp|cough|chime|beep|upbeat music|background music|sound effect)[^)]*\)/gi,
      " "
    )
    .replace(/!{3,}/g, "!")
    .replace(/[♪♫]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses `.srt` and `.vtt` subtitle text into clean, deduplicated spoken cues.
 */
export function parseSubtitleText(raw: string): ParsedSubtitleCue[] {
  const normalized = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const blocks = normalized.split(/\n{2,}/);
  const cues: ParsedSubtitleCue[] = [];

  for (const block of blocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;
    if (/^(?:WEBVTT|NOTE\b|STYLE\b|REGION\b)/i.test(trimmedBlock)) continue;

    const lines = trimmedBlock.split("\n").map((l) => l.trim());
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx];
    const match = timeLine.match(
      /(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{3}/
    );
    if (!match) continue;

    const [startStr, endStr] = match[0].split("-->").map((s) => s.trim());
    const start = parseTimestamp(startStr);
    const end = parseTimestamp(endStr);
    if (!(end > start)) continue;

    const rawText = lines.slice(timeLineIdx + 1).join(" ");
    const cleaned = cleanRawCueText(rawText);
    if (isNonSpeechCue(cleaned)) continue;

    const text = stripInlineMarkers(cleaned);
    if (!text) continue;

    const prev = cues[cues.length - 1];
    if (prev && prev.text === text && Math.abs(prev.start - start) < 0.2) {
      prev.end = Math.max(prev.end, end);
      continue;
    }

    cues.push({
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text,
    });
  }

  return cues;
}

/**
 * Merges short subtitle cues into natural sentence chunks with strictly
 * non-overlapping monotonic timestamps.
 */
export function mergeCuesIntoSegments(
  cues: ParsedSubtitleCue[],
  options: { maxChars?: number; maxGapSec?: number } = {}
): ParsedSubtitleCue[] {
  if (cues.length === 0) return [];
  const maxChars = options.maxChars ?? 115;
  const maxGapSec = options.maxGapSec ?? 0.75;

  const merged: ParsedSubtitleCue[] = [];
  let buf: ParsedSubtitleCue = { ...cues[0] };

  for (let i = 1; i < cues.length; i += 1) {
    const cue = cues[i];
    const gap = cue.start - buf.end;
    const endsSentence = /[.?!]["”']?$/.test(buf.text);
    const wouldBeTooLong = buf.text.length + 1 + cue.text.length > maxChars;

    if (!endsSentence && gap <= maxGapSec && !wouldBeTooLong) {
      buf.end = Math.max(buf.end, cue.end);
      buf.text = `${buf.text} ${cue.text}`.replace(/\s+/g, " ").trim();
    } else {
      merged.push(buf);
      buf = { ...cue };
    }
  }
  merged.push(buf);

  const monotonic: ParsedSubtitleCue[] = [];
  let prevEnd = 0;
  for (const item of merged) {
    const start = Math.max(prevEnd, item.start);
    const end = Math.max(start + 0.4, item.end);
    monotonic.push({
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text: item.text,
    });
    prevEnd = end;
  }

  return monotonic;
}

function alignTranslation(
  seg: ParsedSubtitleCue,
  faCues: ParsedSubtitleCue[]
): string {
  if (faCues.length === 0) return "";

  const overlapping = faCues.filter((c) => {
    const overlap = Math.min(seg.end, c.end) - Math.max(seg.start, c.start);
    return overlap > 0.05;
  });

  if (overlapping.length > 0) {
    return overlapping
      .map((c) => c.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  let bestCue: ParsedSubtitleCue | null = null;
  let bestDist = Infinity;
  const mid = (seg.start + seg.end) / 2;

  for (const c of faCues) {
    const cMid = (c.start + c.end) / 2;
    const dist = Math.abs(mid - cMid);
    if (dist < bestDist) {
      bestDist = dist;
      bestCue = c;
    }
  }

  return bestCue && bestDist <= 1.2 ? bestCue.text : "";
}

/**
 * Converts English (and optional Persian) `.srt`/`.vtt` content into validated
 * KinoType `LessonSegment[]`.
 */
export function buildCustomSegments(
  enRaw: string,
  faRaw?: string | null
): LessonSegment[] {
  const enCues = parseSubtitleText(enRaw);
  const merged = mergeCuesIntoSegments(enCues);
  const faCues = faRaw ? parseSubtitleText(faRaw) : [];

  return merged.map((seg, idx) => ({
    id: idx + 1,
    start: seg.start,
    end: seg.end,
    text: seg.text,
    translations: {
      fa: alignTranslation(seg, faCues),
    },
  }));
}

/**
 * Generates a readable lesson title from a media or subtitle filename.
 */
export function inferTitleFromFilename(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, "");
  return withoutExt.replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
}
