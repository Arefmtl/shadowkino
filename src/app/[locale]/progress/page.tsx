import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ProgressDashboard } from "@/components/progress/ProgressDashboard";
import { type AppLocale, routing } from "@/i18n/routing";
import { getLessonSummaries } from "@/lib/lessons";
import { buildPageMetadata } from "@/lib/site";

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
  const t = await getTranslations({ locale: appLocale, namespace: "progress" });
  return buildPageMetadata({
    locale: appLocale,
    routePath: "/progress",
    title: t("title"),
    description: t("subtitle"),
  });
}

export default async function ProgressPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const lessons = getLessonSummaries();

  return <ProgressDashboard lessons={lessons} />;
}
