"use client";

import Link from "next/link";
import { useSettings } from "@/components/Settings";
import { LANGS } from "@/lib/i18n/ui";

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-line bg-surface p-0.5 text-sm">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
            value === o.id ? "bg-primary text-primary-fg" : "text-muted hover:text-text"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const { lang, setLang, units, setUnits, elder, setElder, t } = useSettings();
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-fg">
            ش
          </span>
          <span className="leading-tight">
            <span className="block font-semibold">ShifaClear</span>
            <span className="block text-xs text-muted">{t.appTagline}</span>
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Toggle label={t.language} value={lang} options={LANGS.map((l) => ({ id: l.id, label: l.label }))} onChange={setLang} />
          <Toggle
            label={t.units}
            value={units}
            options={[
              { id: "SI", label: "SI" },
              { id: "US", label: "US" },
            ]}
            onChange={setUnits}
          />
          <button
            role="switch"
            aria-checked={elder}
            onClick={() => setElder(!elder)}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium ${
              elder ? "border-primary bg-accent-soft text-accent" : "border-line bg-surface text-muted"
            }`}
          >
            <span aria-hidden className="text-base font-bold">Aa</span>
            {t.elderMode}
          </button>
        </div>
      </div>
    </header>
  );
}
