"use client";

import {
  BarChart3,
  BookMarked,
  BookOpen,
  Info,
  Languages,
  Moon,
  PlayCircle,
  Settings,
  Sun,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { KinoTypeLogo } from "@/components/brand/KinoTypeLogo";
import { SettingsDrawer } from "@/components/settings/SettingsDrawer";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { usePreferencesStore } from "@/store/preferences";

export function Header() {
  const t = useTranslations("nav");
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  const theme = usePreferencesStore((s) => s.theme);
  const setTheme = usePreferencesStore((s) => s.setTheme);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const nextLocale: AppLocale = locale === "fa" ? "en" : "fa";

  const handleQuickThemeToggle = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const navLinks = [
    { href: "/", label: t("practice"), icon: PlayCircle },
    { href: "/library", label: t("library"), icon: BookOpen },
    { href: "/vocab", label: t("vocab"), icon: BookMarked },
    { href: "/progress", label: t("progress"), icon: BarChart3 },
    { href: "/about", label: t("about"), icon: Info },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
          <div className="flex items-center gap-3 md:gap-6">
            <Link href="/" className="shrink-0">
              <KinoTypeLogo preload />
            </Link>

            <nav data-tour="nav-desktop" className="hidden items-center gap-1 md:flex">
              {navLinks.map(({ href, label, icon: Icon }) => {
                const active =
                  href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent-soft text-accent"
                        : "text-secondary hover:bg-subtle hover:text-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Language Switcher */}
            <button
              type="button"
              onClick={() => router.replace(pathname, { locale: nextLocale })}
              title={t("switchLanguage")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-page px-2.5 py-1.5 text-xs font-semibold text-secondary transition-colors hover:border-border-strong hover:text-primary"
            >
              <Languages className="h-4 w-4 text-accent" />
              <span>{nextLocale === "fa" ? "فارسی" : "EN"}</span>
            </button>

            {/* Quick Theme Switcher */}
            <button
              type="button"
              onClick={handleQuickThemeToggle}
              aria-label={t("toggleTheme")}
              title={t("toggleTheme")}
              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-border bg-page text-secondary transition-colors hover:border-border-strong hover:text-primary"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Settings Drawer Trigger */}
            <button
              type="button"
              data-tour="settings"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90 sm:px-3"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">{t("settings")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar (app-like navigation) */}
      <nav
        aria-label={t("mobileNav")}
        data-tour="nav-mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors sm:text-[11px]",
                    active ? "text-accent" : "text-muted hover:text-primary"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-7 w-10 items-center justify-center rounded-full transition-colors sm:w-12",
                      active && "bg-accent-soft"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="max-w-full truncate">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}
