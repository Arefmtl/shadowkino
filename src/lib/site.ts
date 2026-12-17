import type { Metadata } from "next";
import type { AppLocale } from "@/i18n/routing";

export const SITE_NAME = "ShadowKino";
export const GITHUB_REPO_URL = "https://github.com/MrJs6781/kinotype";
export const OG_IMAGE_PATH = "/og-image.png";
export const FEEDBACK_EMAIL = "kinotype.app@proton.me";
export const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues/new/choose`;

export const DEVELOPER = {
  name: "Abolfazl Javadinia",
  github: "https://github.com/MrJs6781",
  linkedin: "https://www.linkedin.com/in/abolfazl-javadineya",
  x: "https://x.com/mrjs6781",
  medium: "https://medium.com/@mr.js.programmer",
  email: "mr.js.programmer@gmail.com",
} as const;

/**
 * Resolves the canonical public base URL for OpenGraph, sitemap, and robots
 * without failing when deployed on Vercel, custom domains, or local dev.
 */
export function getSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    return withProtocol.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

export function getMetadataBase(): URL {
  return new URL(getSiteUrl());
}

/**
 * Builds consistent localized metadata with canonical URLs, hreflang alternates,
 * OpenGraph 1200x630 image card, and Twitter summary_large_image tags.
 */
export function buildPageMetadata({
  locale,
  routePath,
  title,
  description,
}: {
  locale: AppLocale;
  routePath: "" | "/library" | "/progress" | "/vocab" | "/about" | "/developer";
  title: string;
  description: string;
}): Metadata {
  const canonicalPath = `/${locale}${routePath}`;
  const ogImageAlt =
    locale === "fa"
      ? "ShadowKino — یادگیری زبان انگلیسی با ویدیوهای واقعی، زیرنویس دوزبانه و تمرین تایپ"
      : "ShadowKino — Learn English through real captioned videos and interactive typing drills";

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: {
        fa: `/fa${routePath}`,
        en: `/en${routePath}`,
        "x-default": `/fa${routePath}`,
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: canonicalPath,
      locale: locale === "fa" ? "fa_IR" : "en_US",
      alternateLocale: locale === "fa" ? ["en_US"] : ["fa_IR"],
      images: [
        {
          url: OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: ogImageAlt,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}
