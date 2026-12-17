import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Vazirmatn } from "next/font/google";
import { notFound } from "next/navigation";
import Script from "next/script";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { ThemeSync } from "@/components/theme/ThemeSync";
import { type AppLocale, routing } from "@/i18n/routing";
import {
  buildPageMetadata,
  getMetadataBase,
  getSiteUrl,
  GITHUB_REPO_URL,
  OG_IMAGE_PATH,
  SITE_NAME,
} from "@/lib/site";
import "../globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
  ],
};

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-fa",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-en",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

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
  const t = await getTranslations({ locale: appLocale, namespace: "brand" });
  const defaultTitle = `${t("name")} — ${t("tagline")}`;
  const pageMeta = buildPageMetadata({
    locale: appLocale,
    routePath: "",
    title: defaultTitle,
    description: t("description"),
  });

  return {
    metadataBase: getMetadataBase(),
    ...pageMeta,
    title: {
      default: defaultTitle,
      template: `%s | ${SITE_NAME}`,
    },
    applicationName: SITE_NAME,
    category: "education",
    authors: [{ name: "KinoType Contributors", url: GITHUB_REPO_URL }],
    creator: SITE_NAME,
    keywords: [
      "ShadowKino",
      "English typing practice",
      "learn English with videos",
      "video dictation",
      "bilingual subtitles",
      "Persian subtitles",
      "SRT VTT typing",
      "آموزش زبان انگلیسی با ویدیو",
      "تایپ انگلیسی با فیلم",
      "تقویت لیسنینگ و دیکته انگلیسی",
      "زیرنویس دوزبانه",
    ],
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
    manifest: "/manifest.webmanifest",
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

const PRE_HYDRATION_THEME_SCRIPT = `
(function() {
  try {
    var root = document.documentElement;
    var theme = localStorage.getItem('kinotype:theme');
    var accent = localStorage.getItem('kinotype:accent');
    if (!theme || !accent) {
      var raw = localStorage.getItem('kinotype:preferences');
      if (raw) {
        var parsed = JSON.parse(raw);
        var state = parsed && parsed.state ? parsed.state : parsed;
        if (!theme && state && state.theme) theme = state.theme;
        if (!accent && state && state.accent) accent = state.accent;
      }
    }
    var resolvedTheme = theme || 'system';
    var isDark = resolvedTheme === 'dark' || (resolvedTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    root.dataset.accent = accent || 'indigo';
  } catch (e) {}
})();
`;

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const tBrand = await getTranslations({ locale, namespace: "brand" });
  const dir = locale === "fa" ? "rtl" : "ltr";
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    url: `${siteUrl}/${locale}`,
    description: tBrand("description"),
    image: `${siteUrl}${OG_IMAGE_PATH}`,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    inLanguage: ["fa", "en"],
    codeRepository: GITHUB_REPO_URL,
    license: `${GITHUB_REPO_URL}/blob/main/LICENSE`,
  };

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`${vazirmatn.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_THEME_SCRIPT }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="flex min-h-screen flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] antialiased md:pb-0">
        <NextIntlClientProvider messages={messages}>
          <ThemeSync />
          <Header />
          <OnboardingTour />
          <main className="flex-1">{children}</main>
          <Footer />
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
