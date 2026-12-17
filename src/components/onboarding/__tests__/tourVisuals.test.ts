import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildStepDescHtml,
  buildStepTitleHtml,
  escapeHtml,
  TOUR_STEP_DEFS,
} from "../tourVisuals";

describe("tourVisuals", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<script>"a" & 'b'</script>`)).toBe(
      "&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;"
    );
  });

  it("renders title with SVG icon and escaped text", () => {
    const html = buildStepTitleHtml("zen", "Zen <Mode>");
    expect(html).toContain("kt-tour-icon");
    expect(html).toContain("<svg");
    expect(html).toContain("Zen &lt;Mode&gt;");
  });

  it("renders branded hero image on welcome step and optional chips", () => {
    const welcome = buildStepDescHtml("welcome", "Hello!");
    expect(welcome).toContain('src="/logo-mark.png"');
    expect(welcome).toContain("kt-tour-hero");
    expect(welcome).toContain("Hello!");

    const controls = buildStepDescHtml("controls", "Speed", ["Alt+[", "Alt+]"]);
    expect(controls).not.toContain("kt-tour-hero");
    expect(controls).toContain("kt-tour-chips");
    expect(controls).toContain("Alt+[");
  });

  it("matches all step keys in en.json and fa.json with skip label", () => {
    const root = path.resolve(import.meta.dirname, "../../../..");
    const en = JSON.parse(
      fs.readFileSync(path.join(root, "messages/en.json"), "utf8")
    ) as { tour: { skip: string; steps: Record<string, { title: string; desc: string }> } };
    const fa = JSON.parse(
      fs.readFileSync(path.join(root, "messages/fa.json"), "utf8")
    ) as { tour: { skip: string; steps: Record<string, { title: string; desc: string }> } };

    expect(en.tour.skip.trim().length).toBeGreaterThan(0);
    expect(fa.tour.skip.trim().length).toBeGreaterThan(0);

    for (const step of TOUR_STEP_DEFS) {
      expect(en.tour.steps[step.key]?.title.trim().length, `en.${step.key}.title`).toBeGreaterThan(0);
      expect(en.tour.steps[step.key]?.desc.trim().length, `en.${step.key}.desc`).toBeGreaterThan(0);
      expect(fa.tour.steps[step.key]?.title.trim().length, `fa.${step.key}.title`).toBeGreaterThan(0);
      expect(fa.tour.steps[step.key]?.desc.trim().length, `fa.${step.key}.desc`).toBeGreaterThan(0);
    }
  });
});
