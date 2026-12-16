export const TOUR_SEEN_KEY = "kinotype:tour-seen";
export const TOUR_RESTART_EVENT = "kinotype:tour-restart";

/** Clears the "seen" flag and asks the mounted OnboardingTour to run again. */
export function restartTour(): void {
  try {
    localStorage.removeItem(TOUR_SEEN_KEY);
  } catch {
    // Storage can be blocked (private mode); the tour still starts below.
  }
  window.dispatchEvent(new Event(TOUR_RESTART_EVENT));
}
