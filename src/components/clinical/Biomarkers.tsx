"use client";

import { useState } from "react";
import { useSettings } from "@/components/Settings";
import { formatValue, fromSI, normalRange, unitOf } from "@/lib/clinical/evaluate";
import type { EvaluatedBiomarker, OrganSystem, UnmatchedBiomarker } from "@/lib/clinical/types";
import { statusTone, toneBar, toneSoft, toneText } from "./tone";

function Gauge({ b }: { b: EvaluatedBiomarker }) {
  const [lo, hi] = b.def.display;
  const span = hi - lo;
  const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
  const segments = b.bands.map((band, i) => {
    const start = clamp(i === 0 ? lo : (b.bands[i - 1].max ?? hi));
    const end = clamp(band.max ?? hi);
    return { status: band.status, width: ((end - start) / span) * 100 };
  });
  return (
    // Number scales read left-to-right in Arabic too.
    <div dir="ltr" className="relative mt-3 h-2.5" aria-hidden>
      <div className="flex h-full overflow-hidden rounded-full">
        {segments
          .filter((s) => s.width > 0)
          .map((s, i) => (
            <div key={i} className={`${toneBar[statusTone(s.status)]} opacity-35`} style={{ width: `${s.width}%` }} />
          ))}
      </div>
      {b.gaugePercent !== null && (
        <div
          className={`absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow ${toneBar[statusTone(b.status)]}`}
          style={{ left: `${b.gaugePercent}%` }}
        />
      )}
    </div>
  );
}

function BiomarkerCard({ b }: { b: EvaluatedBiomarker }) {
  const { t, lang, units } = useSettings();
  const [open, setOpen] = useState(false);
  const tone = statusTone(b.status);
  const unit = unitOf(b.def, units);
  const [nLo, nHi] = normalRange(b.bands);
  const fmt = (si: number) => formatValue(b.def, si, units);
  const normal =
    nLo !== null && nHi !== null ? `${fmt(nLo)}–${fmt(nHi)}` : nHi !== null ? `${b.bands.find((x) => x.status === "normal")?.incl ? "≤" : "<"} ${fmt(nHi)}` : nLo !== null ? `≥ ${fmt(nLo)}` : "";
  // Show the printed value only when the number on screen differs from it (real conversion),
  // not when the same unit is merely spelled differently ("10^9/L" vs "×10⁹/L").
  const converted = !b.derived && b.si !== null && Math.abs(fromSI(b.def, b.si, units) - b.rawValue) > 1e-9;

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium">{b.def.label[lang]}</h3>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneSoft[tone]}`}>{t.status[b.status]}</span>
      </div>

      <p className="mt-2" dir="ltr">
        {b.si !== null ? (
          <>
            <span className={`text-3xl font-semibold tabular-nums ${toneText[tone]}`}>{fmt(b.si)}</span>
            <span className="ms-1.5 text-sm text-muted">{unit}</span>
          </>
        ) : (
          <span className="text-xl text-muted">
            {b.rawValue} {b.rawUnit}
          </span>
        )}
      </p>

      {b.status !== "unverified" && <Gauge b={b} />}

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {b.childRange && b.labRange && (
          <span className="rounded-md bg-surface-2 px-2 py-0.5 text-muted">
            {t.labRange}:{" "}
            <span dir="ltr">
              {b.labRange.text} {b.rawUnit}
            </span>
          </span>
        )}
        {normal && !b.childRange && (
          <span className="rounded-md bg-surface-2 px-2 py-0.5 text-muted">
            {t.normalRange}: <span dir="ltr">{normal}</span>
          </span>
        )}
        {converted && (
          <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">
            {t.printed}:{" "}
            <span dir="ltr">
              {b.rawValue} {b.rawUnit}
            </span>
          </span>
        )}
        {b.derived && <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">{t.calculated}</span>}
        {b.childRange && b.labRange && <span className="rounded-md bg-accent-soft px-2 py-0.5 text-accent">{t.childRange}</span>}
        {b.labRange && !b.childRange && (
          <span className={`rounded-md px-2 py-0.5 ${b.labRange.agrees ? "bg-surface-2 text-muted" : "bg-warn-soft text-warn"}`}>
            {t.labRange}:{" "}
            <span dir="ltr">
              {b.labRange.text} {b.rawUnit}
            </span>
          </span>
        )}
        {b.prior && b.si !== null && (
          <span
            className={`rounded-md px-2 py-0.5 ${
              b.prior.trend === "improving" ? toneSoft.ok : b.prior.trend === "worsening" ? toneSoft.bad : toneSoft.muted
            }`}
          >
            <span dir="ltr">
              {formatValue(b.def, b.prior.si, units)} → {fmt(b.si)} {b.si < b.prior.si ? "↓" : b.si > b.prior.si ? "↑" : "→"}
            </span>{" "}
            {t[b.prior.trend]}
          </span>
        )}
      </div>

      {b.labRange && !b.labRange.agrees && (
        <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
          {t.labDisagree(t.status[b.labRange.labSays], t.status[b.status])}
        </p>
      )}
      {b.note && <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">{b.note[lang]}</p>}

      <button onClick={() => setOpen(!open)} className="mt-3 self-start text-sm font-medium text-primary hover:underline" aria-expanded={open}>
        {t.about}
      </button>
      {open && (
        <div className="mt-1 text-sm text-muted">
          <p>{b.def.about[lang]}</p>
          <p className="mt-1 text-xs" dir="ltr">
            LOINC {b.def.loinc} · {b.def.source}
          </p>
        </div>
      )}
    </article>
  );
}

const SYSTEMS: OrganSystem[] = ["glycemic", "lipids", "renal", "hematology", "liver", "endocrine"];

export function BiomarkerDashboard({ items, unmatched }: { items: EvaluatedBiomarker[]; unmatched: UnmatchedBiomarker[] }) {
  const { t, units } = useSettings();
  const [filter, setFilter] = useState<"all" | "abnormal" | OrganSystem>("all");
  const present = SYSTEMS.filter((s) => items.some((b) => b.def.system === s));
  const shown = items.filter((b) =>
    filter === "all" ? true : filter === "abnormal" ? b.status !== "normal" : b.def.system === filter,
  );
  const chip = (id: typeof filter, label: string) => (
    <button
      key={id}
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={`rounded-full border px-3 py-1 text-sm ${
        filter === id ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:text-text"
      }`}
    >
      {label}
    </button>
  );
  if (!items.length && !unmatched.length) return null;

  return (
    <section aria-labelledby="results-h" className="flex flex-col gap-3">
      <h2 id="results-h" className="text-lg font-semibold">
        {t.results}
      </h2>
      <div className="no-print flex flex-wrap gap-2">
        {chip("all", `${t.all} (${items.length})`)}
        {chip("abnormal", `${t.abnormal} (${items.filter((b) => b.status !== "normal").length})`)}
        {present.map((s) => chip(s, t.system[s]))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((b) => (
          <BiomarkerCard key={b.def.id + units} b={b} />
        ))}
      </div>
      {unmatched.length > 0 && (
        <div className="rounded-2xl border border-dashed border-line p-4 text-sm">
          <p className="font-medium text-muted">{t.notRecognised}</p>
          <ul className="mt-2 space-y-1" dir="ltr">
            {unmatched.map((u) => (
              <li key={u.rawName}>
                {u.rawName}: {u.rawValue} {u.rawUnit}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Value in the user's unit system, for summaries and read-aloud. */
export function valueText(b: EvaluatedBiomarker, units: "SI" | "US"): string {
  if (b.si === null) return `${b.rawValue} ${b.rawUnit}`;
  return `${fromSI(b.def, b.si, units).toFixed(b.def.decimals[units])} ${unitOf(b.def, units)}`;
}
