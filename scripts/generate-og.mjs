import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og.js";
import React from "react";

const h = React.createElement;
const PUBLIC_DIR = path.resolve("public");

function renderBrandSvg(size) {
  return h(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 32 32",
      fill: "none",
    },
    h("rect", {
      x: 2,
      y: 3,
      width: 28,
      height: 27,
      rx: 8,
      fill: "#312E81",
    }),
    h("rect", {
      x: 2,
      y: 2,
      width: 28,
      height: 25,
      rx: 7.5,
      fill: "#4F46E5",
    }),
    h("rect", {
      x: 4.5,
      y: 4.5,
      width: 23,
      height: 20,
      rx: 5,
      fill: "#FFFFFF",
      fillOpacity: 0.16,
    }),
    h("path", {
      d: "M13 10.2C13 9.55 13.72 9.15 14.28 9.5L21.3 13.8C21.82 14.12 21.82 14.88 21.3 15.2L14.28 19.5C13.72 19.85 13 19.45 13 18.8V10.2Z",
      fill: "#FFFFFF",
    })
  );
}

function buildOgElement() {
  const pills = [
    "68+ Synced Videos",
    "5 Practice Modes",
    "Local MP4 & SRT/VTT",
    "100% Local-First",
  ];

  return h(
    "div",
    {
      style: {
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "48px 56px",
        background:
          "linear-gradient(135deg, #090d16 0%, #0f172a 55%, #111827 100%)",
        color: "#f8fafc",
        position: "relative",
        overflow: "hidden",
      },
    },
    // Ambient indigo glow (top-right)
    h("div", {
      style: {
        position: "absolute",
        top: "-140px",
        right: "-100px",
        width: "520px",
        height: "520px",
        borderRadius: "9999px",
        background:
          "radial-gradient(circle, rgba(99,102,241,0.34) 0%, rgba(99,102,241,0) 70%)",
        display: "flex",
      },
    }),
    // Ambient teal glow (bottom-left)
    h("div", {
      style: {
        position: "absolute",
        bottom: "-160px",
        left: "-120px",
        width: "460px",
        height: "460px",
        borderRadius: "9999px",
        background:
          "radial-gradient(circle, rgba(20,184,166,0.22) 0%, rgba(20,184,166,0) 70%)",
        display: "flex",
      },
    }),
    // Top Header Row
    h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        },
      },
      h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: "14px",
          },
        },
        renderBrandSvg(48),
        h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              fontSize: "34px",
              fontWeight: 800,
              letterSpacing: "-0.02em",
            },
          },
          h("span", { style: { color: "#ffffff" } }, "Kino"),
          h("span", { style: { color: "#818cf8" } }, "Type")
        )
      ),
      h(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: "10px",
            borderRadius: "9999px",
            border: "1px solid rgba(148, 163, 184, 0.28)",
            backgroundColor: "rgba(30, 41, 59, 0.72)",
            padding: "10px 20px",
            fontSize: "18px",
            fontWeight: 700,
            color: "#e2e8f0",
          },
        },
        "Open Source • MIT"
      )
    ),
    // Main Two-Column Body
    h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "44px",
          width: "100%",
        },
      },
      // Left Column
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            width: "610px",
          },
        },
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              fontSize: "54px",
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            },
          },
          h("span", null, "Type the scene."),
          h(
            "span",
            { style: { color: "#818cf8" } },
            "Own the language."
          )
        ),
        h(
          "div",
          {
            style: {
              display: "flex",
              fontSize: "21px",
              lineHeight: 1.48,
              color: "#cbd5e1",
            },
          },
          "Learn English through real audio-synced videos, bilingual Persian & English subtitles, progressive typing & dictation drills, and your own local MP4 / SRT files."
        ),
        h(
          "div",
          {
            style: {
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              marginTop: "6px",
            },
          },
          ...pills.map((label) =>
            h(
              "div",
              {
                key: label,
                style: {
                  display: "flex",
                  alignItems: "center",
                  borderRadius: "12px",
                  border: "1px solid rgba(99, 102, 241, 0.35)",
                  backgroundColor: "rgba(49, 46, 129, 0.38)",
                  padding: "8px 16px",
                  fontSize: "16px",
                  fontWeight: 700,
                  color: "#e0e7ff",
                },
              },
              label
            )
          )
        )
      ),
      // Right Column: Stylized UI Mockup Card
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "435px",
            height: "365px",
            borderRadius: "26px",
            border: "1px solid rgba(148, 163, 184, 0.24)",
            backgroundColor: "rgba(15, 23, 42, 0.88)",
            padding: "24px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
          },
        },
        // Mockup Top Video Frame
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "100%",
              height: "152px",
              borderRadius: "16px",
              background:
                "linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #0f172a 100%)",
              border: "1px solid rgba(129, 140, 248, 0.3)",
              padding: "14px",
            },
          },
          // Level Badges Row
          h(
            "div",
            {
              style: {
                display: "flex",
                alignItems: "center",
                gap: "8px",
              },
            },
            h(
              "div",
              {
                style: {
                  display: "flex",
                  borderRadius: "8px",
                  backgroundColor: "#7c3aed",
                  padding: "4px 10px",
                  fontSize: "13px",
                  fontWeight: 800,
                  color: "#ffffff",
                },
              },
              "B2 • Upper-Int"
            ),
            h(
              "div",
              {
                style: {
                  display: "flex",
                  borderRadius: "8px",
                  backgroundColor: "#059669",
                  padding: "4px 10px",
                  fontSize: "13px",
                  fontWeight: 800,
                  color: "#ffffff",
                },
              },
              "A2"
            ),
            h(
              "div",
              {
                style: {
                  display: "flex",
                  borderRadius: "8px",
                  backgroundColor: "#0284c7",
                  padding: "4px 10px",
                  fontSize: "13px",
                  fontWeight: 800,
                  color: "#ffffff",
                },
              },
              "B1"
            )
          ),
          // Play Center Button inside Frame
          h(
            "div",
            {
              style: {
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              },
            },
            h(
              "div",
              {
                style: {
                  display: "flex",
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "#e2e8f0",
                },
              },
              "Watch • Type • Fill • Arrange • Write"
            ),
            h(
              "div",
              {
                style: {
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "40px",
                  height: "40px",
                  borderRadius: "9999px",
                  backgroundColor: "#4f46e5",
                },
              },
              h(
                "svg",
                { width: 18, height: 18, viewBox: "0 0 24 24", fill: "#ffffff" },
                h("path", { d: "M8 5v14l11-7z" })
              )
            )
          )
        ),
        // 3-Color Live Typing Line Preview
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              borderRadius: "16px",
              border: "1px solid rgba(148, 163, 184, 0.16)",
              backgroundColor: "rgba(30, 41, 59, 0.65)",
              padding: "16px",
            },
          },
          h(
            "div",
            {
              style: {
                display: "flex",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "#94a3b8",
              },
            },
            "ACTIVE TYPING LINE"
          ),
          h(
            "div",
            {
              style: {
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                fontSize: "21px",
                fontWeight: 700,
              },
            },
            h(
              "span",
              { style: { color: "#2dd4bf", marginRight: "6px" } },
              "Human existence is"
            ),
            h(
              "span",
              {
                style: {
                  color: "#ffffff",
                  backgroundColor: "rgba(99,102,241,0.45)",
                  borderBottom: "3px solid #818cf8",
                  borderRadius: "6px",
                  padding: "2px 7px",
                  marginRight: "6px",
                },
              },
              "scary"
            ),
            h("span", { style: { color: "#64748b" } }, "and confusing.")
          )
        ),
        // Bottom Stats Pill
        h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderRadius: "14px",
              border: "1px solid rgba(45, 212, 191, 0.25)",
              backgroundColor: "rgba(17, 24, 39, 0.9)",
              padding: "12px 16px",
              fontSize: "15px",
              fontWeight: 700,
              color: "#e2e8f0",
            },
          },
          h("span", { style: { color: "#818cf8" } }, "64 WPM"),
          h("span", { style: { color: "#475569" } }, "•"),
          h("span", { style: { color: "#2dd4bf" } }, "98% Accuracy"),
          h("span", { style: { color: "#475569" } }, "•"),
          h("span", { style: { color: "#cbd5e1" } }, "Tab Replay")
        )
      )
    ),
    // Bottom Footer Strip
    h(
      "div",
      {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          borderTop: "1px solid rgba(148, 163, 184, 0.18)",
          paddingTop: "16px",
          fontSize: "17px",
          color: "#94a3b8",
        },
      },
      h("span", null, "Bilingual Persian (RTL) & English (LTR) Interface"),
      h(
        "span",
        { style: { color: "#cbd5e1", fontWeight: 700 } },
        "github.com/MrJs6781/kinotype"
      )
    )
  );
}

function buildSquareIcon(size) {
  return h(
    "div",
    {
      style: {
        width: `${size}px`,
        height: `${size}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #090d16 0%, #1e1b4b 100%)",
        borderRadius: `${Math.round(size * 0.22)}px`,
      },
    },
    renderBrandSvg(Math.round(size * 0.72))
  );
}

async function writeImage(element, width, height, outFile) {
  const response = new ImageResponse(element, { width, height });
  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(path.join(PUBLIC_DIR, outFile), buffer);
  console.log(`Generated public/${outFile} (${width}x${height}, ${buffer.length} bytes)`);
}

async function main() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  await writeImage(buildOgElement(), 1200, 630, "og-image.png");
  await writeImage(buildSquareIcon(180), 180, 180, "apple-touch-icon.png");
  await writeImage(buildSquareIcon(512), 512, 512, "icon-512.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
