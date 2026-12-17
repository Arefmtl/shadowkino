import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ShadowKino — Video Typing & English Listening",
    short_name: "ShadowKino",
    description:
      "Open-source, local-first web app for learning English through real audio-synced videos, bilingual Persian/English subtitles, and progressive typing drills.",
    start_url: "/fa",
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#4f46e5",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
