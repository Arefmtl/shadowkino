export interface TourStepDef {
  key: string;
  /** CSS selectors tried in order; first visible one is used. Omit for centered modal. */
  selectors?: string[];
  chips?: string[];
}

export const TOUR_STEP_DEFS: TourStepDef[] = [
  { key: "welcome" },
  { key: "player", selectors: ['[data-tour="player"]'] },
  { key: "modes", selectors: ['[data-tour="modes"]'] },
  {
    key: "practice",
    selectors: ['[data-tour="practice"]'],
    chips: ["Space", "Tab", "Ctrl+H"],
  },
  {
    key: "controls",
    selectors: ['[data-tour="controls"]'],
    chips: ["Alt+[", "Alt+]", "1× · 2× · ∞"],
  },
  {
    key: "zen",
    selectors: ['[data-tour="zen"]'],
    chips: ["Alt+Z", "Esc"],
  },
  { key: "layouts", selectors: ['[data-tour="layouts"]'] },
  {
    key: "dailyGoal",
    selectors: ['[data-tour="daily-goal"]'],
    chips: ["12w Heatmap", "Streak"],
  },
  { key: "switchVideo", selectors: ['[data-tour="switch-video"]'] },
  { key: "addVideo", selectors: ['[data-tour="add-video"]'] },
  { key: "aiExplain", selectors: ['[data-tour="ai-explain"]'] },
  { key: "settings", selectors: ['[data-tour="settings"]'] },
  {
    key: "nav",
    selectors: ['[data-tour="nav-mobile"]', '[data-tour="nav-desktop"]'],
    chips: ["SM-2 Vocab", "Progress"],
  },
];

const SVG_ATTRS =
  'width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

const STEP_ICON_PATHS: Record<string, string> = {
  welcome:
    '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9Z"/><path d="M5 19l1-2.5L8.5 15.5 6 14.5 5 12l-1 2.5L1.5 15.5 4 16.5Z"/>',
  player:
    '<polygon points="6 3 20 12 6 21 6 3"/>',
  modes:
    '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  practice:
    '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  controls:
    '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
  zen:
    '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>',
  layouts:
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
  dailyGoal:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  switchVideo:
    '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
  addVideo:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  aiExplain:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  settings:
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  nav:
    '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
};

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildStepTitleHtml(stepKey: string, title: string): string {
  const paths = STEP_ICON_PATHS[stepKey] ?? STEP_ICON_PATHS.welcome;
  return `<span class="kt-tour-title-row"><span class="kt-tour-icon"><svg ${SVG_ATTRS}>${paths}</svg></span><span>${escapeHtml(title)}</span></span>`;
}

export function buildStepDescHtml(
  stepKey: string,
  desc: string,
  chips?: string[]
): string {
  const hero =
    stepKey === "welcome"
      ? '<div class="kt-tour-hero"><img src="/logo-mark.png" alt="ShadowKino" width="44" height="44" class="kt-tour-logo" /><div class="kt-tour-hero-copy"><span class="kt-tour-hero-name">Shadow<span class="kt-tour-hero-accent">Kino</span></span><span class="kt-tour-hero-tag">Open-Source · Bilingual · Local-First</span></div></div>'
      : "";

  const chipHtml =
    chips && chips.length > 0
      ? `<div class="kt-tour-chips">${chips
          .map((c) => `<span class="kt-tour-chip">${escapeHtml(c)}</span>`)
          .join("")}</div>`
      : "";

  return `${hero}<p class="kt-tour-desc-text">${escapeHtml(desc)}</p>${chipHtml}`;
}
