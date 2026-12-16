import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LibraryBrowser } from "@/components/library/LibraryBrowser";
import { routing } from "@/i18n/routing";
import { getLessonSummaries } from "@/lib/lessons";

export default async function LibraryPage({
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

  return <LibraryBrowser lessons={lessons} />;
}
