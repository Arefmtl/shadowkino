import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

const ROUTE_CONFIG = [
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  { path: "/library", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/developer", priority: 0.5, changeFrequency: "monthly" as const },
  { path: "/progress", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/vocab", priority: 0.6, changeFrequency: "monthly" as const },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const route of ROUTE_CONFIG) {
    for (const locale of ["fa", "en"] as const) {
      entries.push({
        url: `${base}/${locale}${route.path}`,
        lastModified,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
        alternates: {
          languages: {
            fa: `${base}/fa${route.path}`,
            en: `${base}/en${route.path}`,
          },
        },
      });
    }
  }

  return entries;
}
