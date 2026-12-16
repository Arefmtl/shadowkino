import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PracticeWorkspace } from "@/components/workspace/PracticeWorkspace";
import { routing } from "@/i18n/routing";
import { getLessonById, getLessonSummaries } from "@/lib/lessons";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const summaries = getLessonSummaries();
  const defaultLesson =
    (summaries[0] ? getLessonById(summaries[0].id) : undefined) ?? null;

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted sm:px-6">
          ...
        </div>
      }
    >
      <PracticeWorkspace
        summaries={summaries}
        defaultLesson={defaultLesson}
      />
    </Suspense>
  );
}
