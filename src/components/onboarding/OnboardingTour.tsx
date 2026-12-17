"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";
import {
  TOUR_RESTART_EVENT,
  TOUR_SEEN_KEY,
} from "@/components/onboarding/tour";
import {
  buildStepDescHtml,
  buildStepTitleHtml,
  TOUR_STEP_DEFS,
} from "@/components/onboarding/tourVisuals";
import { usePathname, useRouter } from "@/i18n/navigation";

type Driver = ReturnType<typeof import("driver.js").driver>;

function findVisible(selectors: string[]): Element | null {
  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (el && el.getClientRects().length > 0) return el;
  }
  return null;
}

/** Resolves true once the practice stage has rendered (it hydrates after the header). */
async function waitForStage(timeoutMs = 8000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (findVisible(['[data-tour="player"]', '[data-tour="modes"]'])) return true;
    await new Promise((resolve) => window.setTimeout(resolve, 200));
  }
  return false;
}

function hasSeenTour(): boolean {
  try {
    return localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return true; // storage blocked: never nag
  }
}

function markTourSeen(): void {
  try {
    localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    // ignore
  }
}

/**
 * First-visit guided tour (driver.js). Runs once on the practice page, can be
 * replayed via `restartTour()`. driver.js is loaded lazily so it never weighs
 * on returning visitors.
 */
export function OnboardingTour() {
  const t = useTranslations("tour");
  const pathname = usePathname();
  const router = useRouter();
  const driverRef = useRef<Driver | null>(null);
  const runningRef = useRef(false);

  const start = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;

    const [{ driver }, , stageReady] = await Promise.all([
      import("driver.js"),
      import("driver.js/dist/driver.css"),
      waitForStage(),
    ]);
    if (!stageReady) {
      runningRef.current = false;
      return;
    }

    const steps = TOUR_STEP_DEFS.flatMap(({ key, selectors, chips }) => {
      const popover = {
        title: buildStepTitleHtml(key, t(`steps.${key}.title`)),
        description: buildStepDescHtml(key, t(`steps.${key}.desc`), chips),
      };
      if (!selectors) return [{ popover }];
      const element = findVisible(selectors);
      return element ? [{ element, popover }] : [];
    });

    // The practice stage is missing (e.g. still loading): try again next visit.
    if (steps.length < 3) {
      runningRef.current = false;
      return;
    }

    markTourSeen();
    const skipLabel = t("skip");
    const instance = driver({
      steps,
      animate: true,
      smoothScroll: true,
      allowClose: true,
      showProgress: true,
      progressText: t.raw("progress") as string,
      nextBtnText: t("next"),
      prevBtnText: t("prev"),
      doneBtnText: t("done"),
      popoverClass: "kt-tour",
      overlayOpacity: 0.65,
      stagePadding: 8,
      stageRadius: 14,
      disableActiveInteraction: true,
      onPopoverRender: (popover, { driver: activeDriver }) => {
        if (!popover.footer.querySelector(".kt-tour-skip-btn")) {
          const skipBtn = document.createElement("button");
          skipBtn.type = "button";
          skipBtn.className = "kt-tour-skip-btn";
          skipBtn.textContent = skipLabel;
          skipBtn.addEventListener("click", () => {
            activeDriver.destroy();
          });
          popover.footer.prepend(skipBtn);
        }
      },
      onDestroyed: () => {
        runningRef.current = false;
        driverRef.current = null;
      },
    });
    driverRef.current = instance;
    instance.drive();
  }, [t]);

  // Auto-start for first-time visitors on the practice page.
  useEffect(() => {
    if (pathname !== "/" || hasSeenTour()) return;
    const timer = window.setTimeout(() => void start(), 1200);
    return () => window.clearTimeout(timer);
  }, [pathname, start]);

  // Manual replay (Settings / About).
  useEffect(() => {
    const onRestart = () => {
      if (pathname === "/") {
        driverRef.current?.destroy();
        window.setTimeout(() => void start(), 250);
      } else {
        // The auto-start effect fires once "/" is mounted (seen flag is cleared).
        router.push("/");
      }
    };
    window.addEventListener(TOUR_RESTART_EVENT, onRestart);
    return () => window.removeEventListener(TOUR_RESTART_EVENT, onRestart);
  }, [pathname, router, start]);

  useEffect(() => () => driverRef.current?.destroy(), []);

  return null;
}
