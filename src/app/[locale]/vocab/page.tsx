import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { VocabVault } from "@/components/vocab/VocabVault";
import { type AppLocale, routing } from "@/i18n/routing";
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
  const t = await getTranslations({ locale: appLocale, namespace: "vocab" });
  return buildPageMetadata({
    locale: appLocale,
    routePath: "/vocab",
    title: t("title"),
    description: t("subtitle"),
  });
}

export default async function VocabPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  return <VocabVault />;
}
