#!/usr/bin/env node
/**
 * KinoType Real Caption Extractor (Amara Public API + yt-dlp fallback)
 * Usage:
 *   node scripts/fetch-lesson.mjs --id qp0HIF3SfI4 --amara 9gVpHGVKEdHh --slug simon-sinek-leaders --category career --level B2 --max 12
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function parseTimestamp(ts) {
  const clean = ts.trim().replace(",", ".");
  const parts = clean.split(":").map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return 0;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function cleanCueText(raw) {
  const withoutTags = raw.replace(/<[^>]+>/g, " ");
  const decoded = decodeHtmlEntities(withoutTags);
  return decoded.replace(/\s+/g, " ").trim();
}

function isNonSpeechCue(text) {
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

function stripInlineMarkers(text) {
  return text
    .replace(/^\([^)]*:[^)]*\)\s*/g, "")
    .replace(/^(?!For example|Note|Tip|Step|Hint)[A-Z][a-z]{1,15}:\s+/g, "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(
      /\((?:music|applause|laughter|cheering|sighs|laughs|screaming|gasp|cough|chime|beep|upbeat music|background music|sound effect)[^)]*\)/gi,
      " "
    )
    .replace(/!{3,}/g, "!")
    .replace(/♪/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseVtt(vttContent) {
  const normalized = vttContent.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const blocks = normalized.split(/\n{2,}/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim());
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) continue;

    const timeLine = lines[timeLineIdx];
    const match = timeLine.match(
      /(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}\s*-->\s*(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}/
    );
    if (!match) continue;

    const [startStr, endStr] = match[0].split("-->").map((s) => s.trim());
    const start = parseTimestamp(startStr);
    const end = parseTimestamp(endStr);
    if (!(end > start)) continue;

    const rawText = lines.slice(timeLineIdx + 1).join(" ");
    const cleaned = cleanCueText(rawText);
    if (isNonSpeechCue(cleaned)) continue;

    const text = stripInlineMarkers(cleaned);
    if (!text) continue;

    const prev = cues[cues.length - 1];
    if (prev && prev.text === text && Math.abs(prev.start - start) < 0.2) {
      prev.end = Math.max(prev.end, end);
      continue;
    }

    cues.push({ start, end, text });
  }

  return cues;
}

export function parseAmaraSubtitles(subtitles) {
  const cues = [];
  for (const item of subtitles || []) {
    const start = Number(item.start) / 1000;
    const end = Number(item.end) / 1000;
    if (!Number.isFinite(start) || !Number.isFinite(end) || !(end > start)) {
      continue;
    }
    const cleaned = cleanCueText(String(item.text || ""));
    if (isNonSpeechCue(cleaned)) continue;
    const text = stripInlineMarkers(cleaned);
    if (!text) continue;
    cues.push({ start, end, text });
  }
  return cues;
}

export function mergeCuesIntoSentences(
  cues,
  { maxChars = 115, isLyrics = false } = {}
) {
  if (cues.length === 0) return [];
  if (isLyrics) {
    return cues.map((c, idx) => {
      const next = cues[idx + 1];
      const paddedEnd = next
        ? Math.min(next.start - 0.04, c.end + 0.1)
        : c.end + 0.12;
      return {
        start: Number(c.start.toFixed(2)),
        end: Number(Math.max(c.end, paddedEnd).toFixed(2)),
        text: c.text,
      };
    });
  }

  const merged = [];
  let buf = { start: cues[0].start, end: cues[0].end, text: cues[0].text };

  for (let i = 1; i < cues.length; i += 1) {
    const cue = cues[i];
    const gap = cue.start - buf.end;
    const endsSentence = /[.?!]["”']?$/.test(buf.text);
    const wouldBeTooLong = buf.text.length + 1 + cue.text.length > maxChars;
    const durationTooLong = cue.end - buf.start > 11;

    if (
      (endsSentence && buf.text.length >= 18) ||
      gap > 1.2 ||
      wouldBeTooLong ||
      durationTooLong
    ) {
      merged.push(buf);
      buf = { start: cue.start, end: cue.end, text: cue.text };
    } else {
      buf.end = Math.max(buf.end, cue.end);
      buf.text = `${buf.text} ${cue.text}`.replace(/\s+/g, " ").trim();
    }
  }
  merged.push(buf);

  return merged.map((seg, idx) => {
    const next = merged[idx + 1];
    const safeEnd = next
      ? Math.min(Math.max(seg.end, seg.end + 0.12), next.start - 0.04)
      : seg.end + 0.15;
    return {
      start: Number(seg.start.toFixed(2)),
      end: Number(Math.max(seg.start + 0.4, safeEnd).toFixed(2)),
      text: seg.text,
    };
  });
}

export function alignTranslations(enSegments, faCues) {
  if (!faCues || faCues.length === 0) {
    return enSegments.map((s) => ({ ...s, fa: "" }));
  }

  return enSegments.map((seg) => {
    const overlapping = faCues.filter((fa) => {
      const overlap =
        Math.min(seg.end, fa.end) - Math.max(seg.start, fa.start);
      if (overlap <= 0) return false;
      const faDur = fa.end - fa.start;
      return overlap >= Math.min(0.4, faDur * 0.45);
    });

    const faText = overlapping
      .map((c) => c.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    return {
      ...seg,
      fa: faText,
    };
  });
}

export async function fetchAmaraLesson({
  youtubeId,
  amaraId,
  slug,
  category = "ted-talks",
  level = "B1",
  channel = "YouTube",
  tags = [],
  maxSegments = 12,
  isLyrics = false,
}) {
  let resolvedAmaraId = amaraId;
  let videoMeta = null;

  if (!resolvedAmaraId) {
    const metaRes = await fetch(
      `https://amara.org/api/videos/?video_url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`
    );
    if (!metaRes.ok) {
      throw new Error(`Amara lookup failed (${metaRes.status})`);
    }
    const metaData = await metaRes.json();
    videoMeta = metaData.objects?.[0];
    resolvedAmaraId = videoMeta?.id;
  } else {
    const metaRes = await fetch(
      `https://amara.org/api/videos/${resolvedAmaraId}/?format=json`
    );
    if (metaRes.ok) {
      videoMeta = await metaRes.json();
    }
  }

  if (!resolvedAmaraId) {
    throw new Error(`Video ${youtubeId} not found on Amara`);
  }

  let enSubs = null;
  for (const code of ["en", "en-gb"]) {
    const res = await fetch(
      `https://amara.org/api/videos/${resolvedAmaraId}/languages/${code}/subtitles/?format=json`
    );
    if (res.ok) {
      const json = await res.json();
      if ((json.subtitles || []).length > 0) {
        enSubs = json.subtitles;
        break;
      }
    }
  }

  if (!enSubs) {
    throw new Error(`No published English subtitles on Amara for ${resolvedAmaraId}`);
  }

  let faSubs = [];
  const faRes = await fetch(
    `https://amara.org/api/videos/${resolvedAmaraId}/languages/fa/subtitles/?format=json`
  );
  if (faRes.ok) {
    const faJson = await faRes.json();
    faSubs = faJson.subtitles || [];
  }

  const enCues = parseAmaraSubtitles(enSubs);
  const faCues = parseAmaraSubtitles(faSubs);
  const merged = mergeCuesIntoSentences(enCues, { isLyrics });
  const aligned = alignTranslations(merged, faCues).slice(0, maxSegments);

  return {
    id: slug,
    youtubeId,
    targetLang: "en",
    category,
    level,
    durationSec: Math.max(1, Math.round(videoMeta?.duration || 180)),
    title: videoMeta?.title || slug,
    channel,
    tags: tags.length > 0 ? tags : [category],
    segments: aligned.map((seg, i) => ({
      id: i + 1,
      start: seg.start,
      end: seg.end,
      text: seg.text,
      translations: {
        fa: seg.fa || "",
      },
    })),
  };
}

export function fetchYoutubeLesson({
  youtubeId,
  slug,
  category = "ted-talks",
  level = "B1",
  maxSegments = 12,
  startFromSec = 0,
  isLyrics = false,
}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kinotype-vtt-"));
  try {
    const infoRaw = execFileSync(
      "yt-dlp",
      [
        "--dump-single-json",
        "--skip-download",
        "--no-warnings",
        `https://www.youtube.com/watch?v=${youtubeId}`,
      ],
      { encoding: "utf8", maxBuffer: 25 * 1024 * 1024 }
    );
    const info = JSON.parse(infoRaw);
    const subKeys = Object.keys(info.subtitles || {});
    const enLang =
      subKeys.find((k) => k === "en") ||
      subKeys.find((k) => k === "en-US" || k === "en-GB") ||
      subKeys.find((k) => k.startsWith("en"));

    if (!enLang) {
      throw new Error(`No manual English subtitles found for ${youtubeId}`);
    }

    const faLang =
      subKeys.find((k) => k === "fa") ||
      subKeys.find((k) => k === "fa-IR") ||
      subKeys.find((k) => k.startsWith("fa"));

    const langs = faLang ? `${enLang},${faLang}` : enLang;

    execFileSync(
      "yt-dlp",
      [
        "--skip-download",
        "--no-warnings",
        "--write-subs",
        "--sub-langs",
        langs,
        "--sub-format",
        "vtt",
        "-o",
        path.join(tmpDir, "%(id)s.%(ext)s"),
        `https://www.youtube.com/watch?v=${youtubeId}`,
      ],
      { encoding: "utf8" }
    );

    const enFile = path.join(tmpDir, `${youtubeId}.${enLang}.vtt`);
    const enCues = parseVtt(fs.readFileSync(enFile, "utf8")).filter(
      (c) => c.start >= startFromSec
    );

    const faFile = faLang ? path.join(tmpDir, `${youtubeId}.${faLang}.vtt`) : null;
    const faCues =
      faFile && fs.existsSync(faFile)
        ? parseVtt(fs.readFileSync(faFile, "utf8"))
        : [];

    const merged = mergeCuesIntoSentences(enCues, { isLyrics });
    const aligned = alignTranslations(merged, faCues).slice(0, maxSegments);

    return {
      id: slug,
      youtubeId,
      targetLang: "en",
      category,
      level,
      durationSec: Math.max(1, Math.round(info.duration || 60)),
      title: info.title,
      channel: info.channel || info.uploader || "YouTube",
      tags: (info.tags || []).slice(0, 4).map((t) => String(t).toLowerCase()),
      segments: aligned.map((seg, i) => ({
        id: i + 1,
        start: seg.start,
        end: seg.end,
        text: seg.text,
        translations: {
          fa: seg.fa || "",
        },
      })),
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// CLI execution
const currentScriptPath = path.resolve(
  decodeURIComponent(new URL(import.meta.url).pathname).replace(
    /^\/([A-Za-z]:)/,
    "$1"
  )
);
if (process.argv[1] && path.resolve(process.argv[1]) === currentScriptPath) {
  const args = process.argv.slice(2);
  const getArg = (name, fallback) => {
    const idx = args.indexOf(`--${name}`);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const youtubeId = getArg("id", "");
  const amaraId = getArg("amara", "");
  const slug = getArg("slug", youtubeId.toLowerCase());
  const category = getArg("category", "ted-talks");
  const level = getArg("level", "B1");
  const maxSegments = Number(getArg("max", "12"));
  const outPath = getArg("out", "");

  if (!youtubeId) {
    console.error(
      "Usage: node scripts/fetch-lesson.mjs --id <youtubeId> [--amara <amaraId>] --slug <slug> --category <cat> --level <A1..C2> [--max 12] [--out path]"
    );
    process.exit(1);
  }

  const lesson = await fetchAmaraLesson({
    youtubeId,
    amaraId: amaraId || undefined,
    slug,
    category,
    level,
    maxSegments,
  }).catch(() =>
    fetchYoutubeLesson({ youtubeId, slug, category, level, maxSegments })
  );

  const json = JSON.stringify(lesson, null, 2);
  if (outPath) {
    fs.writeFileSync(outPath, `${json}\n`, "utf8");
    console.log(`Saved ${lesson.segments.length} segments to ${outPath}`);
  } else {
    console.log(json);
  }
}
