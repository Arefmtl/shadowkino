"use client";

import { liveQuery } from "dexie";
import { useCallback, useEffect, useState } from "react";
import { getDb } from "./db";

/**
 * React hook subscribing to favorite lesson IDs stored in IndexedDB.
 */
export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const db = getDb();
    if (!db) return;

    const subscription = liveQuery(() => db.favorites.toArray()).subscribe({
      next: (records) => {
        setFavoriteIds(new Set(records.map((r) => r.lessonId)));
        setIsLoaded(true);
      },
      error: () => {
        setIsLoaded(true);
      },
    });

    return () => subscription.unsubscribe();
  }, []);

  const toggleFavorite = useCallback(async (lessonId: string) => {
    const db = getDb();
    if (!db) return;

    const existing = await db.favorites.get(lessonId);
    if (existing) {
      await db.favorites.delete(lessonId);
    } else {
      await db.favorites.put({ lessonId, addedAt: Date.now() });
    }
  }, []);

  return { favoriteIds, isLoaded, toggleFavorite };
}
