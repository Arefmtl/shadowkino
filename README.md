# ShadowKino

> **Type the scene. Own the language.**  
> **با هر سکانس تایپ کن، زبان را مسلط شو.**

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](./LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8)
![Tests: Vitest](https://img.shields.io/badge/Tests-Vitest-6e9f18)
[![GitHub stars](https://img.shields.io/github/stars/Arefmtl/shadowkino)](https://github.com/Arefmtl/shadowkino/stargazers)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

![ShadowKino Social Preview](./public/og-image.png)

**ShadowKino** is an open-source, 100% local-first web application for learning English through real audio-synced videos, bilingual Persian (`fa`) & English (`en`) subtitles, progressive typing & dictation drills, custom video + `.srt`/`.vtt` support, and optional BYOK / local AI explanations.

> **Fork note:** ShadowKino is a fork of [KinoType](https://github.com/MrJs6781/kinotype) by Abolfazl Javadinia (MIT licence), adapted for learning German and English through Persian. The original project and its author are credited in [LICENSE](./LICENSE) and on the Developer page.

---

## Contents

- [How Shadowing Works](#how-shadowing-works)
- [Key Features](#key-features)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Adding or Expanding Curated Lessons](#adding-or-expanding-curated-lessons)
- [Content Notice](#content-notice)
- [Author](#author)
- [License](#license)

---

## How Shadowing Works

![The language shadowing learning loop — Watch, Listen, Type, Repeat, Review (illustration, not a screenshot)](./assets/shadowing-loop.webp)

*Illustration of the shadowing loop: watch a real video, listen to the audio, type what you hear, repeat it out loud, and review your mistakes — every lesson in ShadowKino follows this cycle.*

---

## Key Features

### 1. Real Audio-Synced Catalog + On-Demand Loading
- **146 curated bilingual lessons** across **9 categories** (`tech-coding`, `daily-life`, `movies-tv`, `career`, `music`, `science`, `interviews`, `ted-talks`, `stories`). The catalog is currently weighted toward `tech-coding` (52), `daily-life` (47), and `movies-tv` (22), and covers CEFR levels **A1–C2** — more categories and levels are welcome contributions.
- Color-coded CEFR difficulty badges (`A1`–`C2`) with localized difficulty labels across cards, pickers, workspaces, and progress dashboards.
- Lightweight summary index (`content/lessons-index.json`) paired with on-demand segment loading via `GET /api/lessons/[id]`.
- Smart YouTube player cueing that starts right at the first spoken line (skipping silent intros/title cards) and enforces segment boundaries cleanly.

### 2. Bring Your Own Videos & Subtitles ("My Videos")
Practice with any video or audio file you already own — zero server uploads:
- **Local Media Playback (`Html5VideoPlayerAdapter`):** Open `MP4`, `WebM`, `MOV`, `MP3`, `M4A`, `WAV`, or `OGG` directly inside the browser via `URL.createObjectURL`.
- **Custom YouTube Links:** Paste any YouTube URL (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`, `live/`, or 11-character video ID).
- **Client-Side `.srt` & `.vtt` Parser:** Automatically decodes `UTF-8` (with BOM removal) and legacy `Windows-1256` Persian subtitles, strips HTML/non-speech noise, merges natural sentence chunks, and aligns optional Persian translations line by line.
- **Persistent Browser Storage (`IndexedDB v2`):** Custom lessons stay saved locally; local media files up to **150 MB** can be cached in `IndexedDB` (`mediaBlobs`), while larger files (e.g. full-length movies) prompt a one-click re-attach on return visits.
- **Live Subtitle Sync Offset (`-0.25s` / `+0.25s` / Reset):** Fine-tune subtitle timing directly from the workspace toolbar anytime.

### 3. Five Progressive Practice Modes
- **Watch:** Continuous playback with auto-scrolling synchronized transcript and instant click-to-jump + `Explain` per line.
- **Type:** Guided shadowing with blurred upcoming words, instant 3-color per-character feedback (clean teal, error coral, backspace-corrected orange), configurable word density (`100%`, `55%`, `35%`, `First letters`), and `Skip punctuation`.
- **Fill:** Cloze-deletion blanks with progressive letter-by-letter `Hint` (`Ctrl+H`).
- **Arrange:** Shuffled 1–2 word chunks with home-row single-letter hotkeys (`a, s, d, f, j, k, l...`), drag-and-drop, and chunk hints.
- **Write:** Pure audio dictation masking all words while preserving punctuation.

### 4. Four Persistent Display Layouts
Switch layouts mid-lesson without reloading video playback:
- **Wide Player** (default full-width player stacked above the practice canvas)
- **Side-by-Side (Split)**
- **Text Focus** (minimizes video visually while keeping audio & sync active)
- **Cinema** (theater view with frosted-glass typing overlay)

### 5. Draggable `AI Explain` & Web Speech TTS
- Floating, draggable idiom, grammar, and nuance inspector (`AiExplainModal`, bottom sheet on mobile).
- Built-in English word/sentence pronunciation via browser Web Speech API (`speechSynthesis`) with selectable voice in Settings.
- Works out of the box with bundled explanations and optionally connects straight from your browser to free BYOK keys (**Google Gemini**, **Groq**, **OpenRouter**) or local **Ollama**.

### 6. Ergonomics, Customization & Responsive UX
- Automatic input focus whenever playback pauses or reaches a line boundary.
- Bilingual UI (**Persian RTL** at `/fa` and **English LTR** at `/en`) with strict `LTR` isolation on the English practice canvas.
- Light / Dark / System theme, **9 accent palettes**, built-in + custom **Google Fonts** loader, and synthesized Web Audio keyboard & error sound packs.
- Mobile-first navigation: an app-style **fixed bottom tab bar** (safe-area aware) on phones, a responsive multi-column footer, single-column lesson grids that never overflow, `16px` mobile inputs to avoid iOS auto-zoom, tappable `Space` button, horizontally scrollable touch toolbars, compact mobile player height, and paginated library/progress views.
- **First-visit guided tour** (`driver.js`, loaded lazily) that spotlights the player, practice modes, layouts, video picker, AI Explain, settings, and navigation in Persian or English. It runs once and can be replayed from Settings or the About page.
- 100% local privacy with `IndexedDB` (`Dexie.js`) and one-click JSON Backup Export/Import.
- Anonymous, cookie-free page-view stats via Vercel Web Analytics (no accounts, no personal data; your practice data never leaves the browser).

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Commit the active word & move to the next word |
| `Tab` | Replay the active sentence |
| `Shift + Tab` | Jump to the previous sentence |
| `Ctrl + H` | Reveal the next letter hint (`Fill`, `Write`, `Arrange`) |
| `Ctrl + Backspace` | Clear the active word for quick re-typing |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, Cache Components) |
| Language | TypeScript 5 + React 19 |
| Styling | Tailwind CSS v4 + `lucide-react` |
| Internationalization | `next-intl` v4 (`/fa` RTL & `/en` LTR) |
| Local Storage & State | `Dexie.js` v4 (IndexedDB) + `Zustand` v5 + `Zod` v4 |
| Onboarding | `driver.js` (MIT, lazy-loaded) |
| Testing & Quality | Vitest v5, `fake-indexeddb`, `tsc --noEmit`, ESLint 10 |

---

## Getting Started

Prerequisites: **Node.js 20+** and **pnpm 9+**.

```bash
pnpm install
pnpm dev
```

Open:
- Persian (RTL): [http://localhost:3000/fa](http://localhost:3000/fa)
- English (LTR): [http://localhost:3000/en](http://localhost:3000/en)

Copy `.env.example` to `.env.local` to configure optional variables. When self-hosting or deploying to production, set `NEXT_PUBLIC_SITE_URL` (e.g. `https://shadowkino.example.com`) so OpenGraph cards, canonical URLs, `robots.txt`, and `sitemap.xml` resolve to your domain automatically.

### Verification Commands

```bash
pnpm test       # Run Vitest unit & lesson integrity tests
pnpm typecheck  # Strict TypeScript check (tsc --noEmit)
pnpm lint       # ESLint & React Compiler rules
pnpm build      # Production Next.js build
```

---

## Project Structure

```text
shadowkino/
├── content/
│   ├── lessons/                 # Audio-synced lesson JSON payloads
│   └── lessons-index.json       # Lightweight lesson summary catalog
├── messages/
│   ├── en.json                  # English UI & labels
│   └── fa.json                  # Persian UI & translations
├── scripts/
│   ├── fetch-lesson.mjs         # Single YouTube/Amara caption extractor
│   └── build-catalog.mjs        # Bulk catalog builder & index generator
└── src/
    ├── app/[locale]/            # App Router pages (Practice, Library, Progress, About, Developer)
    ├── app/api/lessons/[id]/    # On-demand lesson API endpoint
    ├── components/
    │   ├── custom/              # ImportLessonModal (Local files + Custom YouTube + SRT/VTT)
    │   ├── layout/              # Header, Footer, KinoTypeLogo
    │   ├── onboarding/          # OnboardingTour (driver.js), RestartTourButton
    │   ├── library/             # LibraryBrowser (Categories, My Videos, Favorites, Search)
    │   ├── player/              # useYouTubeSegmentPlayer (YouTube + HTML5 + Sync Offset)
    │   ├── progress/            # ProgressDashboard (WPM, Accuracy, Mastery, History)
    │   ├── settings/            # SettingsDrawer (Themes, Fonts, Sounds, TTS, BYOK AI, Backup)
    │   ├── ui/                  # LessonThumbnail, LevelBadge
    │   └── workspace/           # PracticeWorkspace, TypingCanvas, ArrangeCanvas, AiExplainModal
    ├── core/
    │   ├── audio/               # Web Audio keyboard & error sound synthesizer
    │   ├── ai/                  # Client-side BYOK / Ollama explanation service
    │   ├── languages/           # Target language typing profiles
    │   ├── player/              # YouTubePlayerAdapter & Html5VideoPlayerAdapter
    │   ├── subtitles/           # Client-side SRT/VTT decoder, cleaner & YouTube ID parser
    │   ├── typing-engine/       # Pure state engine (Type, Fill, Arrange, Write, WPM)
    │   └── types/               # Zod schemas (Lesson, Segment, CEFR, DisplayMode)
    ├── i18n/                    # Locale routing & message loading (`next-intl`)
    ├── lib/                     # Shared helpers
    ├── proxy.ts                 # Locale-aware routing middleware
    └── store/                   # Dexie v2 schema, Zustand preferences, JSON backup
```

---

## Adding or Expanding Curated Lessons

Extract a single bilingual video from Amara or YouTube (`yt-dlp`):

```bash
node scripts/fetch-lesson.mjs --id <youtubeId> --slug <lesson-slug> --category <category> --level B1 --out content/lessons/<lesson-slug>.json
```

Expand the catalog (supports optional `AMARA_API_KEY` environment variable to avoid anonymous rate limits):

```bash
node scripts/build-catalog.mjs
```

Ideas, criticism, or feature requests? Email **kinotype.app@proton.me** or [open an issue](https://github.com/MrJs6781/kinotype/issues/new/choose).

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on contributing lessons, UI locales, or new target languages.

---

## Content Notice

Lesson JSON files contain verbatim timed captions from publicly available videos (credited to their channels) plus original Persian translations, bundled for educational, non-commercial practice. Videos are streamed from YouTube and are never re-hosted. If you are a rights holder and want a lesson removed, please open an issue and it will be taken down promptly.

---

## Author

Designed and built by **Abolfazl Javadinia** — frontend engineer focused on Next.js, TypeScript, and AI-powered interfaces. See the in-app Developer page (`/en/developer`, `/fa/developer`), [GitHub](https://github.com/MrJs6781), or [LinkedIn](https://www.linkedin.com/in/abolfazl-javadineya).

This fork, ShadowKino, is maintained by **Ali Kazemi** ([@Arefmtl](https://github.com/Arefmtl)).

---

## License

Released under the [MIT License](./LICENSE).
