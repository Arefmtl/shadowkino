#!/usr/bin/env node
/**
 * KinoType Bulk Catalog Builder
 * Preserves existing curated lessons in content/lessons/ and expands the catalog
 * to 100+ real, verbatim, millisecond-synced English + Persian YouTube lessons
 * from Amara's public API, plus generates content/lessons-index.json.
 */
import fs from "node:fs";
import path from "node:path";
import {
  alignTranslations,
  mergeCuesIntoSentences,
  parseAmaraSubtitles,
} from "./fetch-lesson.mjs";

const LESSONS_DIR = path.resolve("content/lessons");
const INDEX_PATH = path.resolve("content/lessons-index.json");
const TARGET_TOTAL = 115;

const CURATED_ORDER = [
  "optimistic-nihilism",
  "josh-kaufman-first-20-hours",
  "simon-sinek-leaders",
  "steve-jobs-stanford",
  "ed-sheeran-perfect",
  "brain-to-focus",
  "lara-boyd-neuroplasticity",
  "jacqueline-way-happy",
  "will-stephen-tedx",
  "mark-rober-super-mario",
  "ed-sheeran-thinking-out-loud",
];

function extractYoutubeId(allUrls) {
  for (const url of allUrls || []) {
    const match = String(url).match(
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    if (match?.[1]) return match[1];
  }
  return null;
}

function slugify(title, usedSlugs, fallbackId) {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 52)
    .replace(/-+$/g, "");

  let candidate = base || `lesson-${fallbackId.toLowerCase()}`;
  if (!usedSlugs.has(candidate)) {
    usedSlugs.add(candidate);
    return candidate;
  }

  let counter = 2;
  while (usedSlugs.has(`${candidate}-${counter}`)) {
    counter += 1;
  }
  const unique = `${candidate}-${counter}`;
  usedSlugs.add(unique);
  return unique;
}

function classifyCategory(title, team) {
  const t = title.toLowerCase();
  if (team === "ted") {
    if (/(brain|science|quantum|universe|biology|dna|physics)/.test(t)) {
      return "science";
    }
    if (/(leader|work|career|business|team|company)/.test(t)) {
      return "career";
    }
    if (/(story|life|journey|memoir|voice)/.test(t)) {
      return "stories";
    }
    return "ted-talks";
  }

  // codeorg & tech-education videos distributed thoughtfully across categories
  if (/(career|job|workplace|entrepreneur|ceo|company|industry|future of work)/.test(t)) {
    return "career";
  }
  if (/(story|inspired|journey|changed|meet|women in|celebrat|hour of code)/.test(t)) {
    return "stories";
  }
  if (/(everyday|life|school|learn|classroom|teacher|student|creative)/.test(t)) {
    return "daily-life";
  }
  if (/(science|physics|energy|circuit|electricity|binary|math|universe|light)/.test(t)) {
    return "science";
  }
  return "tech-coding";
}

function estimateCefrLevel(segments) {
  const totalWords = segments.reduce(
    (sum, s) => sum + s.text.split(/\s+/).length,
    0
  );
  const avgWords = totalWords / Math.max(1, segments.length);
  if (avgWords <= 10.5) return "A2";
  if (avgWords <= 16.5) return "B1";
  return "B2";
}

function buildTags(title, category, channel) {
  const tags = [category];
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !["with", "from", "that", "this", "what", "your", "about", "into"].includes(w));
  for (const w of words.slice(0, 3)) {
    if (!tags.includes(w)) tags.push(w);
  }
  const ch = channel.toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (ch && !tags.includes(ch)) tags.push(ch);
  return tags.slice(0, 4);
}

async function fetchJson(url) {
  const headers = { Accept: "application/json" };
  if (process.env.AMARA_API_KEY) {
    headers["X-api-key"] = process.env.AMARA_API_KEY;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function collectCandidates() {
  const sources = [
    { team: "codeorg", channel: "Code.org", offset: 0 },
    { team: "codeorg", channel: "Code.org", offset: 100 },
    { team: "codeorg", channel: "Code.org", offset: 200 },
    { team: "codeorg", channel: "Code.org", offset: 300 },
    { team: "ted", channel: "TED", offset: 0 },
    { team: "ted", channel: "TED", offset: 100 },
    { team: "ted", channel: "TED", offset: 200 },
  ];

  const candidates = [];
  const seenAmara = new Set();

  for (const src of sources) {
    try {
      const url = `https://amara.org/api/videos/?team=${src.team}&order_by=created&limit=100&offset=${src.offset}&format=json`;
      const data = await fetchJson(url);
      for (const v of data.objects || []) {
        if (seenAmara.has(v.id)) continue;
        const ytId = extractYoutubeId(v.all_urls);
        if (!ytId) continue;

        const langs = v.languages || [];
        const enLang = langs.find(
          (l) => (l.code === "en" || l.code === "en-gb") && l.published
        );
        const faLang = langs.find((l) => l.code === "fa" && l.published);
        if (!enLang || !faLang) continue;

        seenAmara.add(v.id);
        candidates.push({
          amaraId: v.id,
          youtubeId: ytId,
          title: String(v.title || "").trim(),
          duration: Number(v.duration || 0),
          enCode: enLang.code,
          team: src.team,
          channel: src.channel,
        });
      }
    } catch (err) {
      console.warn(`Source skipped (${src.team}@${src.offset}):`, err.message);
    }
  }

  return candidates;
}

async function processCandidate(cand, usedSlugs) {
  const [enJson, faJson] = await Promise.all([
    fetchJson(
      `https://amara.org/api/videos/${cand.amaraId}/languages/${cand.enCode}/subtitles/?format=json`
    ),
    fetchJson(
      `https://amara.org/api/videos/${cand.amaraId}/languages/fa/subtitles/?format=json`
    ),
  ]);

  const enCues = parseAmaraSubtitles(enJson.subtitles);
  const faCues = parseAmaraSubtitles(faJson.subtitles);
  if (enCues.length < 4 || faCues.length < 3) return null;

  const merged = mergeCuesIntoSentences(enCues);
  const aligned = alignTranslations(merged, faCues)
    .filter((s) => s.text.length >= 4 && s.fa.trim().length > 0)
    .slice(0, 12);

  if (aligned.length < 4) return null;

  // Ensure strictly valid monotonic timestamps
  const cleanSegments = [];
  let prevEnd = 0;
  for (const seg of aligned) {
    const start = Math.max(prevEnd, seg.start);
    const end = Math.max(start + 0.4, seg.end);
    cleanSegments.push({
      id: cleanSegments.length + 1,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text: seg.text,
      translations: { fa: seg.fa },
    });
    prevEnd = end;
  }

  const lastSeg = cleanSegments[cleanSegments.length - 1];
  const durationSec = Math.max(
    25,
    Math.round(cand.duration || lastSeg.end + 5)
  );
  const category = classifyCategory(cand.title, cand.team);
  const level = estimateCefrLevel(cleanSegments);
  const slug = slugify(cand.title, usedSlugs, cand.youtubeId);

  return {
    id: slug,
    youtubeId: cand.youtubeId,
    targetLang: "en",
    category,
    level,
    durationSec,
    title: cand.title || slug,
    channel: cand.channel,
    tags: buildTags(cand.title, category, cand.channel),
    segments: cleanSegments,
  };
}

function toSummary(lesson) {
  return {
    id: lesson.id,
    youtubeId: lesson.youtubeId,
    targetLang: lesson.targetLang,
    category: lesson.category,
    level: lesson.level,
    durationSec: lesson.durationSec,
    title: lesson.title,
    channel: lesson.channel,
    tags: lesson.tags,
    segmentCount: lesson.segments.length,
  };
}

async function main() {
  fs.mkdirSync(LESSONS_DIR, { recursive: true });

  const existingFiles = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => f.endsWith(".json"));

  const lessonsById = new Map();
  const usedSlugs = new Set();
  const usedYoutubeIds = new Set();

  for (const file of existingFiles) {
    const full = path.join(LESSONS_DIR, file);
    const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
    lessonsById.set(parsed.id, parsed);
    usedSlugs.add(parsed.id);
    usedYoutubeIds.add(parsed.youtubeId);
  }

  console.log(`Loaded ${lessonsById.size} existing lessons.`);

  const candidates = await collectCandidates();
  console.log(`Discovered ${candidates.length} Amara en+fa YouTube candidates.`);

  const filteredCandidates = candidates.filter(
    (c) => !usedYoutubeIds.has(c.youtubeId) && c.title.length >= 3
  );

  for (let i = 0; i < filteredCandidates.length; i += 4) {
    if (lessonsById.size >= TARGET_TOTAL) break;

    const batch = filteredCandidates.slice(i, i + 4);
    const settled = await Promise.all(
      batch.map((c) =>
        processCandidate(c, usedSlugs).catch(() => null)
      )
    );

    for (const lesson of settled) {
      if (!lesson) continue;
      if (usedYoutubeIds.has(lesson.youtubeId)) continue;
      usedYoutubeIds.add(lesson.youtubeId);
      lessonsById.set(lesson.id, lesson);

      const outPath = path.join(LESSONS_DIR, `${lesson.id}.json`);
      fs.writeFileSync(outPath, `${JSON.stringify(lesson, null, 2)}\n`, "utf8");
      if (lessonsById.size >= TARGET_TOTAL) break;
    }

    await new Promise((resolve) => setTimeout(resolve, 350));
  }

  // Build ordered index: curated lessons first, then generated lessons
  const orderedLessons = [];
  for (const curatedId of CURATED_ORDER) {
    const l = lessonsById.get(curatedId);
    if (l) orderedLessons.push(l);
  }
  for (const [id, lesson] of lessonsById.entries()) {
    if (!CURATED_ORDER.includes(id)) {
      orderedLessons.push(lesson);
    }
  }

  const index = orderedLessons.map(toSummary);
  fs.writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`, "utf8");

  const byCat = {};
  for (const s of index) {
    byCat[s.category] = (byCat[s.category] || 0) + 1;
  }
  console.log(`Catalog built! Total lessons: ${index.length}`);
  console.log("By category:", byCat);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
