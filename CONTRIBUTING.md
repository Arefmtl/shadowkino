# Contributing to ShadowKino

Thank you for helping grow **ShadowKino**! Everything is designed to be modular and easy to extend without requiring paid servers.

## 1. Adding a Real Audio-Synced Lesson

To keep audio and text 100% synchronized, never write approximate timestamps manually. Use `scripts/fetch-lesson.mjs` to extract verbatim captions from Amara or `yt-dlp`:

```bash
node scripts/fetch-lesson.mjs \
  --id <YOUTUBE_VIDEO_ID> \
  --slug <kebab-case-slug> \
  --category <ted-talks|career|science|tech-coding|stories|daily-life|music> \
  --level <A1|A2|B1|B2|C1|C2> \
  --max 14 \
  --out content/lessons/<kebab-case-slug>.json
```

Then:
1. Review `content/lessons/<slug>.json` and ensure every segment has a natural Persian translation in `translations.fa`.
2. Optionally add `explain.fa` / `explain.en` lexical chunks on key lines.
3. Add a summary entry for it to `content/lessons-index.json` (or regenerate the index with `node scripts/build-catalog.mjs`). `src/lib/lessons.ts` loads lessons by ID from `content/lessons/` — no code registration is needed.
4. Run `pnpm test` — `src/lib/__tests__/lessons.test.ts` automatically validates every lesson against `LessonSchema`.

## 2. Adding a New UI Language

1. Copy `messages/en.json` to `messages/<locale>.json` and translate all strings.
2. Add the locale code to `locales` in `src/i18n/routing.ts` and `UiLocaleSchema` in `src/core/types/lesson.ts`.
3. Update `dir` handling in `src/app/[locale]/layout.tsx` if the new language is RTL (`ar`, `he`, `ur`, etc.).

## 3. Adding a New Target Learning Language

1. Create a `TargetLanguageProfile` in `src/core/languages/<lang>.ts` implementing `normalizeChar`, `tokenizeWords`, `defaultPracticeFont`, and `supportsFirstLetterMode`.
2. Register it in `src/core/languages/index.ts` and `TargetLanguageCodeSchema` in `src/core/types/lesson.ts`.

## 4. Pull Request Checklist

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```
