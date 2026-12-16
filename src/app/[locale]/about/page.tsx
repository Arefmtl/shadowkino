import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  Film,
  ExternalLink,
  Keyboard,
  Languages,
  Lightbulb,
  Layers,
  Mail,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { RestartTourButton } from "@/components/onboarding/RestartTourButton";
import { Link } from "@/i18n/navigation";
import { type AppLocale, routing } from "@/i18n/routing";
import { getLessonSummaries } from "@/lib/lessons";
import {
  buildPageMetadata,
  FEEDBACK_EMAIL,
  GITHUB_ISSUES_URL,
} from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }
  const appLocale = locale as AppLocale;
  const t = await getTranslations({ locale: appLocale, namespace: "about" });
  return buildPageMetadata({
    locale: appLocale,
    routePath: "/about",
    title: t("title"),
    description: t("lead"),
  });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "about" });
  const tTour = await getTranslations({ locale, namespace: "tour" });
  const isRtl = locale === "fa";
  const lessonCount = getLessonSummaries().length;

  const stats = [
    { label: t("stats.lessonsCount", { count: lessonCount }), icon: BookOpen },
    { label: t("stats.modesCount"), icon: Layers },
    { label: t("stats.customMedia"), icon: Upload },
    { label: t("stats.privacy"), icon: ShieldCheck },
  ];

  const steps = [
    { title: t("step1Title"), desc: t("step1Desc") },
    { title: t("step2Title"), desc: t("step2Desc") },
    { title: t("step3Title"), desc: t("step3Desc") },
  ];

  const features = [
    { title: t("feat1Title"), desc: t("feat1Desc"), icon: BookOpen },
    { title: t("feat2Title"), desc: t("feat2Desc"), icon: Film },
    { title: t("feat3Title"), desc: t("feat3Desc"), icon: Layers },
    { title: t("feat4Title"), desc: t("feat4Desc"), icon: Sparkles },
    { title: t("feat5Title"), desc: t("feat5Desc"), icon: ShieldCheck },
    { title: t("feat6Title"), desc: t("feat6Desc"), icon: Languages },
  ];

  const shortcuts = [
    { keycap: "Tab", desc: t("shortcutReplay") },
    { keycap: "Shift + Tab", desc: t("shortcutPrev") },
    { keycap: "Space", desc: t("shortcutCommit") },
    { keycap: "Ctrl + H", desc: t("shortcutHint") },
    { keycap: "Ctrl + Backspace", desc: t("shortcutClear") },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-10">
      {/* Hero Section */}
      <section className="space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t("badge")}</span>
          </span>
          <h1 className="text-2xl font-extrabold leading-snug text-primary sm:text-3xl">
            {t("title")}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-secondary sm:text-base">
            {t("lead")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            <PlayCircle className="h-4 w-4" />
            <span>{t("startPractice")}</span>
            {isRtl ? (
              <ArrowLeft className="h-4 w-4" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
          </Link>
          <Link
            href="/library"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-border-strong bg-page px-4 py-2.5 text-sm font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
          >
            <BookOpen className="h-4 w-4" />
            <span>{t("browseLibrary")}</span>
          </Link>
          <RestartTourButton label={tTour("restart")} />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(({ label, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-page px-3.5 py-3 text-xs font-semibold text-primary"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon className="h-4 w-4" />
              </span>
              <span className="leading-snug">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-primary sm:text-xl">
          {t("howItWorksTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {steps.map(({ title, desc }) => (
            <div
              key={title}
              className="space-y-2 rounded-2xl border border-border bg-surface p-5"
            >
              <h3 className="text-sm font-bold text-accent">{title}</h3>
              <p className="text-xs leading-relaxed text-secondary">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Features */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-primary sm:text-xl">
          {t("featuresTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ title, desc, icon: Icon }) => (
            <div
              key={title}
              className="space-y-2.5 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-primary">{title}</h3>
              <p className="text-xs leading-relaxed text-secondary">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Keyboard Shortcuts & Open Source Closing Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-7">
          <h2 className="inline-flex items-center gap-2 text-base font-bold text-primary sm:text-lg">
            <Keyboard className="h-5 w-5 text-accent" />
            <span>{t("shortcutsTitle")}</span>
          </h2>
          <div className="divide-y divide-border">
            {shortcuts.map(({ keycap, desc }) => (
              <div
                key={keycap}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <span className="text-secondary">{desc}</span>
                <kbd className="ltr-isolate rounded-lg border border-border-strong bg-page px-2.5 py-1 font-mono text-[11px] font-bold text-primary shadow-2xs">
                  {keycap}
                </kbd>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6 lg:col-span-5">
          <div className="space-y-2.5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-primary sm:text-lg">
              {t("openSourceTitle")}
            </h2>
            <p className="text-xs leading-relaxed text-secondary sm:text-sm">
              {t("openSourceDesc")}
            </p>
          </div>

          <div className="flex flex-col gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            <span>{t("backToPractice")}</span>
            {isRtl ? (
              <ArrowLeft className="h-4 w-4" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
          </Link>
          </div>
        </section>
      </div>

      {/* Feedback & feature requests */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Lightbulb className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary sm:text-lg">
              {t("feedbackTitle")}
            </h2>
            <p className="text-xs leading-relaxed text-secondary sm:text-sm">
              {t("feedbackDesc")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`mailto:${FEEDBACK_EMAIL}`}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            <Mail className="h-4 w-4" />
            <span className="ltr-isolate font-en">{FEEDBACK_EMAIL}</span>
          </a>
          <a
            href={GITHUB_ISSUES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-strong bg-page px-4 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
          >
            <span>{t("feedbackGithub")}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Developer card */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Code2 className="h-5 w-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary sm:text-lg">
              {t("developerTitle")}
            </h2>
            <p className="text-xs leading-relaxed text-secondary sm:text-sm">
              {t("developerDesc")}
            </p>
          </div>
        </div>
        <Link
          href="/developer"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border-strong bg-page px-4 py-2 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
        >
          <span>{t("developerCta")}</span>
          {isRtl ? (
            <ArrowLeft className="h-4 w-4" />
          ) : (
            <ArrowRight className="h-4 w-4" />
          )}
        </Link>
      </section>
    </div>
  );
}
