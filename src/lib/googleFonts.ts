const VALID_FONT_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9\s-]{0,49}$/;
const BUILTIN_FONTS = new Set(["Inter", "JetBrains Mono"]);

export interface ParsedGoogleFont {
  fontName: string;
  cssUrl: string;
}

/**
 * Parses either a Google Fonts name (e.g. "Playpen Sans"),
 * a Google Fonts specimen URL, or a fonts.googleapis.com CSS2 URL.
 */
export function parseGoogleFontInput(raw: string): ParsedGoogleFont | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let fontName = trimmed;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.hostname === "fonts.google.com") {
        const match = url.pathname.match(/\/specimen\/([^/]+)/i);
        if (!match) return null;
        fontName = decodeURIComponent(match[1].replace(/\+/g, " "));
      } else if (url.hostname === "fonts.googleapis.com") {
        const familyParam = url.searchParams.get("family");
        if (!familyParam) return null;
        fontName = decodeURIComponent(
          familyParam.split(":")[0].replace(/\+/g, " ")
        );
      } else {
        return null;
      }
    } catch {
      return null;
    }
  }

  fontName = fontName.replace(/\s+/g, " ").trim();
  if (!VALID_FONT_NAME_RE.test(fontName)) {
    return null;
  }

  const encoded = encodeURIComponent(fontName).replace(/%20/g, "+");
  const cssUrl = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`;

  return { fontName, cssUrl };
}

/**
 * Injects a stylesheet link into document.head for a non-built-in Google Font.
 */
export function ensureGoogleFontLoaded(fontName: string): void {
  if (typeof document === "undefined") return;
  const trimmed = fontName.trim();
  if (!trimmed || BUILTIN_FONTS.has(trimmed)) return;

  const parsed = parseGoogleFontInput(trimmed);
  if (!parsed) return;

  const existing = document.head.querySelector<HTMLLinkElement>(
    `link[data-kinotype-font="${CSS.escape(parsed.fontName)}"]`
  );
  if (existing) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = parsed.cssUrl;
  link.dataset.kinotypeFont = parsed.fontName;
  document.head.appendChild(link);
}
