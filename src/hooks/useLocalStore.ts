"use client";

// useState that survives page reloads, saved in the browser (localStorage).
// Good enough for a hackathon demo: no database, no login. Data stays on this
// device only. Swap for Supabase later if you need sharing between devices.
// Every component using the same key stays in sync, also across browser tabs.
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read<T>(key: string, initial: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    /* private mode: storage blocked */
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T; // same object while unchanged
  let value: T = initial;
  try {
    if (raw != null) value = JSON.parse(raw) as T;
  } catch {
    /* bad JSON: keep initial */
  }
  cache.set(key, { raw, value });
  return value;
}

export function useLocalStore<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, initial),
    () => initial,
  );

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, initial);
      const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        /* storage full or blocked */
      }
      listeners.forEach((l) => l());
    },
    // `initial` is only a fallback; ignoring its identity avoids needless re-creation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [value, update] as const;
}

/** Short random id for list items. */
export const newId = () => Math.random().toString(36).slice(2, 10);
