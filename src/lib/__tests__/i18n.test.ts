import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  for (const [key, val] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === "object" && !Array.isArray(val)) {
      for (const [k, v] of flattenKeys(val as Record<string, unknown>, full)) {
        out.set(k, v);
      }
    } else {
      out.set(full, val);
    }
  }
  return out;
}

describe("i18n message parity", () => {
  it("keeps identical non-empty keys in en.json and fa.json", () => {
    const root = path.resolve(import.meta.dirname, "../../..");
    const en = JSON.parse(
      fs.readFileSync(path.join(root, "messages/en.json"), "utf8")
    ) as Record<string, unknown>;
    const fa = JSON.parse(
      fs.readFileSync(path.join(root, "messages/fa.json"), "utf8")
    ) as Record<string, unknown>;

    const enMap = flattenKeys(en);
    const faMap = flattenKeys(fa);

    const missingInFa = [...enMap.keys()].filter((k) => !faMap.has(k));
    const missingInEn = [...faMap.keys()].filter((k) => !enMap.has(k));

    expect(missingInFa).toEqual([]);
    expect(missingInEn).toEqual([]);

    for (const [key, val] of enMap) {
      if (Array.isArray(val)) {
        const faVal = faMap.get(key);
        expect(Array.isArray(faVal), `fa.${key}`).toBe(true);
        expect(val.length, `en.${key}`).toBeGreaterThan(0);
        expect((faVal as unknown[]).length, `fa.${key}`).toBe(val.length);
      } else {
        expect(typeof val, `en.${key}`).toBe("string");
        expect((val as string).trim().length, `en.${key}`).toBeGreaterThan(0);
      }
    }
    for (const [key, val] of faMap) {
      if (!Array.isArray(val)) {
        expect(typeof val, `fa.${key}`).toBe("string");
        expect((val as string).trim().length, `fa.${key}`).toBeGreaterThan(0);
      }
    }
  });
});
