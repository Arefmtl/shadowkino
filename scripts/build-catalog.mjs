#!/usr/bin/env node
/**
 * KinoType Bulk Catalog Builder
 * Preserves curated lessons in content/lessons/ and expands the catalog to
 * 250+ real, verbatim, millisecond-synced YouTube lessons across CEFR A1-C2,
 * 9 categories (including movies-tv & interviews), and varied durations.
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
const TARGET_TOTAL = 260;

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
const CURATED_SET = new Set(CURATED_ORDER);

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

  const candidate = base || `lesson-${fallbackId.toLowerCase()}`;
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

function classifyCategory(title, team, description = "") {
  const t = `${title} ${description}`.toLowerCase();

  if (/(music|song|sing|piano|guitar|orchestra|symphony|jazz|choir|melody|lyric|soundtrack)/.test(t)) {
    return "music";
  }
  if (/(film|movie|cinema|animation|pixar|disney|star wars|frozen|minecraft|trailer|documentary|screenplay|director|actor|theater|sprite|character)/.test(t)) {
    return "movies-tv";
  }
  if (/(interview|conversation|q&a|podcast|dialogue|panel|discuss|ask me|talk show|debate|meet |explains|talks with|chris bosh|bill gates|mark zuckerberg|malala|steph curry|shakira|kobe)/.test(t)) {
    return "interviews";
  }
  if (/(career|job|workplace|entrepreneur|ceo|company|industry|future of work|leader|business|team|finance|econom)/.test(t)) {
    return "career";
  }
  if (/(story|inspired|journey|changed|memoir|biography|history|ancient|renaissance|myth)/.test(t)) {
    return "stories";
  }
  if (/(everyday|daily|life|school|learn|classroom|teacher|student|creative|sleep|habit|health|food|happiness|grammar|pronoun|verb|noun|sentence)/.test(t)) {
    return "daily-life";
  }
  if (/(science|physics|energy|circuit|electricity|binary|math|universe|light|brain|quantum|biology|dna|chemistry|climate|space)/.test(t)) {
    return "science";
  }
  if (/(code|coding|program|algorithm|software|computer|internet|data|ai |machine learning|pixel|javascript|python)/.test(t)) {
    return "tech-coding";
  }
  if (team === "ted") return "ted-talks";
  if (team === "khan-academy") return "science";
  return "tech-coding";
}

/**
 * Multi-factor CEFR estimator spanning A1..C2:
 * combines words/sentence, speech rate (WPM), and lexical complexity.
 */
function estimateCefrLevel(segments) {
  let words = 0;
  let longWords = 0;
  let charSum = 0;
  let spokenSec = 0;

  for (const s of segments) {
    const tokens = s.text.trim().split(/\s+/).filter(Boolean);
    words += tokens.length;
    for (const tok of tokens) {
      const clean = tok.replace(/[^a-z]/gi, "");
      charSum += clean.length;
      if (clean.length >= 7) longWords += 1;
    }
    spokenSec += Math.max(0.5, s.end - s.start);
  }

  const avgWords = words / Math.max(1, segments.length);
  const wpm = (words / Math.max(1, spokenSec)) * 60;
  const longRatio = longWords / Math.max(1, words);
  const avgWordLen = charSum / Math.max(1, words);

  const score =
    avgWords * 1.4 +
    (wpm / 22) +
    longRatio * 45 +
    Math.max(0, avgWordLen - 4) * 5;

  if (score < 27.5) return "A1";
  if (score < 31) return "A2";
  if (score < 34.5) return "B1";
  if (score < 37.5) return "B2";
  if (score < 40.5) return "C1";
  return "C2";
}

function sanitizeSegmentText(raw) {
  return String(raw || "")
    .replace(/\|/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[♪♫]/g, " ")
    .replace(
      /\((?:music|applause|laughter|screaming|cheering)[^)]*\)/gi,
      " "
    )
    .replace(/!{3,}/g, "!")
    .replace(/\s+/g, " ")
    .trim();
}

function buildTags(title, category, channel) {
  const tags = [category];
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 4 &&
        !["with", "from", "that", "this", "what", "your", "about", "into"].includes(w)
    );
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
    const err = new Error(`HTTP ${res.status} for ${url}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function collectCandidates() {
  const sources = [
    { team: "ted", channel: "TED", offset: 0 },
    { team: "ted", channel: "TED", offset: 100 },
    { team: "ted", channel: "TED", offset: 200 },
    { team: "ted", channel: "TED", offset: 300 },
    { team: "ted", channel: "TED", offset: 400 },
    { team: "khan-academy", channel: "Khan Academy", offset: 0 },
    { team: "khan-academy", channel: "Khan Academy", offset: 200 },
    { team: "khan-academy", channel: "Khan Academy", offset: 600 },
    { team: "khan-academy", channel: "Khan Academy", offset: 1200 },
    { team: "khan-academy", channel: "Khan Academy", offset: 2000 },
    { team: "khan-academy", channel: "Khan Academy", offset: 4000 },
    { team: "codeorg", channel: "Code.org", offset: 0 },
    { team: "codeorg", channel: "Code.org", offset: 100 },
    { team: "codeorg", channel: "Code.org", offset: 200 },
    { team: "codeorg", channel: "Code.org", offset: 300 },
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
        if (!enLang) continue;
        const faLang = langs.find((l) => l.code === "fa" && l.published);

        seenAmara.add(v.id);
        candidates.push({
          amaraId: v.id,
          youtubeId: ytId,
          title: String(v.title || "").trim(),
          description: String(v.description || "").slice(0, 240),
          duration: Number(v.duration || 0),
          enCode: enLang.code,
          hasFa: Boolean(faLang),
          team: src.team,
          channel: src.channel,
        });
      }
      await new Promise((r) => setTimeout(r, 250));
    } catch (err) {
      console.warn(`Source skipped (${src.team}@${src.offset}):`, err.message);
      if (err.status === 403 || err.status === 429) break;
    }
  }

  return candidates.sort((a, b) => Number(b.hasFa) - Number(a.hasFa));
}

async function processCandidate(cand, usedSlugs) {
  const enJson = await fetchJson(
    `https://amara.org/api/videos/${cand.amaraId}/languages/${cand.enCode}/subtitles/?format=json`
  );
  const enCues = parseAmaraSubtitles(enJson.subtitles);
  if (enCues.length < 4) return null;

  let faCues = [];
  if (cand.hasFa) {
    try {
      const faJson = await fetchJson(
        `https://amara.org/api/videos/${cand.amaraId}/languages/fa/subtitles/?format=json`
      );
      faCues = parseAmaraSubtitles(faJson.subtitles);
    } catch {
      faCues = [];
    }
  }

  const merged = mergeCuesIntoSentences(enCues);
  const rawSegments =
    faCues.length >= 3
      ? alignTranslations(merged, faCues)
      : merged.map((s) => ({ ...s, fa: "" }));

  const targetCount = cand.duration >= 600 ? 18 : cand.duration >= 300 ? 14 : 12;
  const usable = rawSegments
    .map((s) => ({ ...s, text: sanitizeSegmentText(s.text) }))
    .filter((s) => s.text.length >= 4 && /[a-z]/i.test(s.text))
    .slice(0, targetCount);

  if (usable.length < 4) return null;

  const cleanSegments = [];
  let prevEnd = 0;
  for (const seg of usable) {
    const start = Math.max(prevEnd, seg.start);
    const end = Math.max(start + 0.4, seg.end);
    cleanSegments.push({
      id: cleanSegments.length + 1,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text: seg.text,
      translations: { fa: String(seg.fa || "").trim() },
    });
    prevEnd = end;
  }

  const lastSeg = cleanSegments[cleanSegments.length - 1];
  const durationSec = Math.max(
    25,
    Math.round(cand.duration || lastSeg.end + 5)
  );
  const category = classifyCategory(cand.title, cand.team, cand.description);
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
  const reindexOnly = process.argv.includes("--reindex-only");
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
    if (!CURATED_SET.has(parsed.id)) {
      const nextLevel = estimateCefrLevel(parsed.segments);
      const nextCat = classifyCategory(parsed.title, "", parsed.tags?.join(" ") || "");
      if (nextLevel !== parsed.level || nextCat !== parsed.category) {
        parsed.level = nextLevel;
        parsed.category = nextCat;
        fs.writeFileSync(full, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      }
    }
    lessonsById.set(parsed.id, parsed);
    usedSlugs.add(parsed.id);
    usedYoutubeIds.add(parsed.youtubeId);
  }

  console.log(`Loaded ${lessonsById.size} existing lessons.`);

  if (!reindexOnly && lessonsById.size < TARGET_TOTAL) {
    const candidates = await collectCandidates();
    console.log(`Discovered ${candidates.length} Amara YouTube candidates.`);

    const filteredCandidates = candidates.filter(
      (c) => !usedYoutubeIds.has(c.youtubeId) && c.title.length >= 3
    );

    let rateLimited = false;
    for (let i = 0; i < filteredCandidates.length; i += 2) {
      if (lessonsById.size >= TARGET_TOTAL || rateLimited) break;

      const batch = filteredCandidates.slice(i, i + 2);
      const settled = await Promise.all(
        batch.map((c) =>
          processCandidate(c, usedSlugs).catch((err) => {
            if (err?.status === 403 || err?.status === 429) {
              rateLimited = true;
            }
            return null;
          })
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

      await new Promise((resolve) => setTimeout(resolve, 650));
    }
  }

  const orderedLessons = [];
  for (const curatedId of CURATED_ORDER) {
    const l = lessonsById.get(curatedId);
    if (l) orderedLessons.push(l);
  }
  for (const [id, lesson] of lessonsById.entries()) {
    if (!CURATED_SET.has(id)) {
      orderedLessons.push(lesson);
    }
  }

  const index = orderedLessons.map(toSummary);
  fs.writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`, "utf8");

  const byCat = {};
  const byLvl = {};
  for (const s of index) {
    byCat[s.category] = (byCat[s.category] || 0) + 1;
    byLvl[s.level] = (byLvl[s.level] || 0) + 1;
  }
  console.log(`Catalog built! Total lessons: ${index.length}`);
  console.log("By level:", byLvl);
  console.log("By category:", byCat);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
