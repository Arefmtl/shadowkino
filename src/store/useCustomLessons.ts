"use client";

import { liveQuery } from "dexie";
import { useEffect, useMemo, useState } from "react";
import { toLessonSummary } from "./customLessons";
import { type CustomLessonRecord, getDb } from "./db";

export function useCustomLessons() {
  const [records, setRecords] = useState<CustomLessonRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const db = getDb();
    if (!db) return;

    const subscription = liveQuery(() =>
      db.customLessons.orderBy("createdAt").reverse().toArray()
    ).subscribe({
      next: (rows) => {
        setRecords(rows);
        setLoaded(true);
      },
    });

    return () => subscription.unsubscribe();
  }, []);

  const customSummaries = useMemo(
    () => records.map(toLessonSummary),
    [records]
  );

  return {
    customLessons: records,
    customSummaries,
    loaded,
  };
}
