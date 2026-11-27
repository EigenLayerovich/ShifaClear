"use client";

// App-wide display settings: language, unit system, elder (large text) mode.
// Saved in the browser so a refresh keeps the user's choice.
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useLocalStore } from "@/hooks/useLocalStore";
import { LANGS, STRINGS, type UIStrings } from "@/lib/i18n/ui";
import type { Lang, UnitSystem } from "@/lib/clinical/types";

type Settings = {
  lang: Lang;
  units: UnitSystem;
  elder: boolean;
  t: UIStrings;
  dir: "ltr" | "rtl";
  speechLang: string;
  setLang: (l: Lang) => void;
  setUnits: (u: UnitSystem) => void;
  setElder: (e: boolean) => void;
};

const Ctx = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useLocalStore<Lang>("shifa.lang", "en");
  const [units, setUnits] = useLocalStore<UnitSystem>("shifa.units", "SI");
  const [elder, setElder] = useLocalStore<boolean>("shifa.elder", false);
  const meta = LANGS.find((l) => l.id === lang) ?? LANGS[0];

  // Mirror the choice onto <html> so CSS (RTL, elder sizing) and screen readers follow it.
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = meta.dir;
    html.dataset.elder = String(elder);
  }, [lang, meta.dir, elder]);

  return (
    <Ctx.Provider
      value={{ lang, units, elder, t: STRINGS[lang], dir: meta.dir, speechLang: meta.speech, setLang, setUnits, setElder }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useSettings(): Settings {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSettings must be used inside <SettingsProvider>");
  return s;
}
