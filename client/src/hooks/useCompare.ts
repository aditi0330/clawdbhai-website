import { useState, useCallback } from "react";

const MAX = 3;
const KEY = "clawdbhai_compare";

function load(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function useCompare() {
  const [slugs, setSlugs] = useState<string[]>(load);

  const toggle = useCallback((slug: string) => {
    setSlugs((prev) => {
      let next: string[];
      if (prev.includes(slug)) {
        next = prev.filter((s) => s !== slug);
      } else if (prev.length < MAX) {
        next = [...prev, slug];
      } else {
        next = prev; // max reached — ignore
      }
      sessionStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setSlugs([]);
  }, []);

  const isSelected = useCallback((slug: string) => slugs.includes(slug), [slugs]);

  return { slugs, toggle, clear, isSelected, count: slugs.length, maxReached: slugs.length >= MAX };
}
