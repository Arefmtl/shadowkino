"use client";

import { useEffect } from "react";
import { ensureGoogleFontLoaded } from "@/lib/googleFonts";
import { usePreferencesStore } from "@/store/preferences";

/**
 * Synchronizes Zustand theme, accent, and custom Google Fonts to the DOM.
 */
export function ThemeSync() {
  const theme = usePreferencesStore((s) => s.theme);
  const accent = usePreferencesStore((s) => s.accent);
  const practiceFont = usePreferencesStore((s) => s.practiceFont);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = accent;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const isDark =
        theme === "dark" || (theme === "system" && mediaQuery.matches);
      root.classList.toggle("dark", isDark);
    };

    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, [theme, accent]);

  useEffect(() => {
    ensureGoogleFontLoaded(practiceFont);
  }, [practiceFont]);

  return null;
}
