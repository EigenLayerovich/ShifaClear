"use client";

import { useSettings } from "@/components/Settings";
import type { EvaluatedMedication, TimeSlot } from "@/lib/clinical/types";

const SLOTS: { id: TimeSlot; icon: string }[] = [
  { id: "morning", icon: "☀️" },
  { id: "afternoon", icon: "🌤️" },
  { id: "evening", icon: "🌇" },
  { id: "bedtime", icon: "🌙" },
];

function Pill({ m }: { m: EvaluatedMedication }) {
  const { t } = useSettings();
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="font-semibold" dir="ltr">
        {m.rawName} <span className="font-normal text-muted">{m.strength}</span>
      </p>
      {m.weekly && <p className="mt-1 text-xs font-semibold text-warn">{t.weekly}</p>}
      {m.food !== "any" && (
        <p className="mt-1 text-xs text-muted">
          {t.food[m.food]}
        </p>
      )}
    </div>
  );
}

export function MedicationTimetable({ meds }: { meds: EvaluatedMedication[] }) {
  const { t, lang, elder } = useSettings();
  if (!meds.length) return null;
  const scheduled = meds.filter((m) => !m.asNeeded && m.slots.length);
  const unscheduled = meds.filter((m) => m.asNeeded || !m.slots.length);

  return (
    <section aria-labelledby="meds-h" className="flex flex-col gap-4">
      <h2 id="meds-h" className="text-lg font-semibold">
        {t.medicines}
      </h2>

      <div className={`grid gap-3 ${elder ? "grid-cols-1" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {SLOTS.map((slot) => {
          const list = scheduled.filter((m) => m.slots.includes(slot.id));
          return (
            <div key={slot.id} className="rounded-2xl bg-surface-2 p-3">
              <p className={`mb-2 flex items-center gap-2 font-semibold ${elder ? "text-xl" : ""}`}>
                <span aria-hidden className={elder ? "text-3xl" : "text-xl"}>
                  {slot.icon}
                </span>
                {t.slot[slot.id]}
              </p>
              <div className="flex flex-col gap-2">
                {list.length ? list.map((m) => <Pill key={m.rawName} m={m} />) : <p className="text-sm text-muted">–</p>}
              </div>
            </div>
          );
        })}
      </div>

      {unscheduled.length > 0 && (
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="mb-2 font-semibold">{t.asNeeded}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {unscheduled.map((m) => (
              <Pill key={m.rawName} m={m} />
            ))}
          </div>
        </div>
      )}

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
