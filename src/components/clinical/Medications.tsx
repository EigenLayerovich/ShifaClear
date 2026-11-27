"use client";

import { useSettings } from "@/components/Settings";
import type { EvaluatedMedication, TimeSlot } from "@/lib/clinical/types";
import { CalendarExport } from "./CalendarExport";

type RamadanSlot = "suhoor" | "iftar" | "night";
const SLOTS: { id: TimeSlot; icon: string }[] = [
  { id: "morning", icon: "☀️" },
  { id: "afternoon", icon: "🌤️" },
  { id: "evening", icon: "🌇" },
  { id: "bedtime", icon: "🌙" },
];
const RAMADAN_SLOTS: { id: RamadanSlot; icon: string }[] = [
  { id: "iftar", icon: "🌅" },
  { id: "night", icon: "🕌" },
  { id: "suhoor", icon: "🌙" },
];

function Pill({ m, fasting }: { m: EvaluatedMedication; fasting: boolean }) {
  const { t, lang } = useSettings();
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="font-semibold" dir="ltr">
        {m.rawName} <span className="font-normal text-muted">{m.strength}</span>
      </p>
      {m.weekly && <p className="mt-1 text-xs font-semibold text-warn">{t.weekly}</p>}
      {!fasting && m.food !== "any" && <p className="mt-1 text-xs text-muted">{t.food[m.food]}</p>}
      {fasting && m.ramadan?.doseReview && (
        <p className="mt-1 inline-block rounded-md bg-warn-soft px-1.5 py-0.5 text-xs font-semibold text-warn">{t.doseReview}</p>
      )}
      {fasting && m.ramadan?.note && <p className="mt-1 text-xs text-muted">{m.ramadan.note[lang]}</p>}
    </div>
  );
}

export function MedicationTimetable({ meds, fasting = false }: { meds: EvaluatedMedication[]; fasting?: boolean }) {
  const { t, lang, elder } = useSettings();
  if (!meds.length) return null;

  const columns = fasting
    ? RAMADAN_SLOTS.map((s) => ({
        key: s.id,
        icon: s.icon,
        label: t.ramadanSlot[s.id],
        list: meds.filter((m) => m.ramadan?.slots.includes(s.id)),
      }))
    : SLOTS.map((s) => ({
        key: s.id,
        icon: s.icon,
        label: t.slot[s.id],
        list: meds.filter((m) => !m.asNeeded && m.slots.includes(s.id)),
      }));
  const unscheduled = fasting ? meds.filter((m) => !m.ramadan?.slots.length) : meds.filter((m) => m.asNeeded || !m.slots.length);

  return (
    <section aria-labelledby="meds-h" className="flex flex-col gap-4">
      <h2 id="meds-h" className="text-lg font-semibold">
        {t.medicines}
      </h2>
      {fasting && <p className="rounded-xl bg-accent-soft px-4 py-2 text-sm text-accent">{t.ramadanIntro}</p>}

      <div className={`grid gap-3 ${elder ? "grid-cols-1" : fasting ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {columns.map((col) => (
          <div key={col.key} className="rounded-2xl bg-surface-2 p-3">
            <p className={`mb-2 flex items-center gap-2 font-semibold ${elder ? "text-xl" : ""}`}>
              <span aria-hidden className={elder ? "text-3xl" : "text-xl"}>
                {col.icon}
              </span>
              {col.label}
            </p>
            <div className="flex flex-col gap-2">
              {col.list.length ? (
                col.list.map((m) => <Pill key={m.rawName} m={m} fasting={fasting} />)
              ) : (
                <p className="text-sm text-muted">–</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {unscheduled.length > 0 && (
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="mb-2 font-semibold">{t.asNeeded}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {unscheduled.map((m) => (
              <Pill key={m.rawName} m={m} fasting={fasting} />
            ))}
          </div>
        </div>
      )}

      <CalendarExport meds={meds} fasting={fasting} />

      <div className="grid gap-3 sm:grid-cols-2">
        {meds.map((m) => (
          <article key={m.rawName} className="rounded-2xl border border-line bg-surface p-4">
            <p className="font-semibold" dir="ltr">
              {m.rawName} {m.strength && <span className="font-normal text-muted">· {m.strength}</span>}
            </p>
            <p className="text-sm text-muted" dir="ltr">
              {m.drug ? m.drug.generic : t.notChecked} {m.directions && `· "${m.directions}"`}
            </p>
            {m.drug && <p className="mt-2 text-sm">{m.drug.purpose[lang]}</p>}
            {m.tips.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 ps-5 text-sm">
                {m.tips.map((tip) => (
                  <li key={tip.en}>{tip[lang]}</li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
