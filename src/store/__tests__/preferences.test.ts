import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PREFERENCES,
  getPreferencesSnapshot,
  usePreferencesStore,
} from "../preferences";

afterEach(() => {
  usePreferencesStore.getState().resetPreferences();
});

describe("preferences store", () => {
  it("updates segmentRepeatCount and clamps/rounds dailyGoalSegments", () => {
    const store = usePreferencesStore.getState();

    store.setSegmentRepeatCount(3);
    expect(usePreferencesStore.getState().segmentRepeatCount).toBe(3);
    store.setSegmentRepeatCount(0);
    expect(usePreferencesStore.getState().segmentRepeatCount).toBe(0);

    store.setDailyGoalSegments(0);
    expect(usePreferencesStore.getState().dailyGoalSegments).toBe(1);

    store.setDailyGoalSegments(999);
    expect(usePreferencesStore.getState().dailyGoalSegments).toBe(500);

    store.setDailyGoalSegments(12.6);
    expect(usePreferencesStore.getState().dailyGoalSegments).toBe(13);
  });

  it("hydrates, snapshots, and resets preferences cleanly", () => {
    const store = usePreferencesStore.getState();
    store.hydratePreferences({
      theme: "dark",
      segmentRepeatCount: 2,
      dailyGoalSegments: 20,
    });

    const snap = getPreferencesSnapshot();
    expect(snap.theme).toBe("dark");
    expect(snap.segmentRepeatCount).toBe(2);
    expect(snap.dailyGoalSegments).toBe(20);

    usePreferencesStore.getState().resetPreferences();
    expect(getPreferencesSnapshot()).toEqual(DEFAULT_PREFERENCES);
  });
});
