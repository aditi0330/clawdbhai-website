import { useState, useCallback, useEffect } from "react";

const KEY = "clawdbhai_saved_agents";

function load(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function persist(set: Set<string>) {
  localStorage.setItem(KEY, JSON.stringify(Array.from(set)));
}

export function useSavedAgents() {
  const [saved, setSaved] = useState<Set<string>>(load);

  // Sync across tabs
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === KEY) setSaved(load());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback((slug: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      persist(next);
      return next;
    });
  }, []);

  const isSaved = useCallback((slug: string) => saved.has(slug), [saved]);

  return { saved, toggle, isSaved, count: saved.size };
}
