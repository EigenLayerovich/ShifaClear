"use client";

import { useSettings } from "@/components/Settings";
import type { ClinicalReport } from "@/lib/clinical/types";

export function SickDayCard({ report }: { report: ClinicalReport }) {
  const { t, lang } = useSettings();
  if (!report.sickDay.length) return null;
  const active = !!report.context.sickDay;
  return (
    <section
      aria-labelledby="sick-h"
      className={`rounded-2xl border-2 p-5 ${active ? "border-bad bg-bad-soft" : "border-line bg-surface"}`}
    >
      <h2 id="sick-h" className={`text-lg font-semibold ${active ? "text-bad" : ""}`}>
        <span aria-hidden>🤒 </span>
        {t.sickDayTitle}
      </h2>
      <p className="mt-1 text-sm">{active ? t.sickDayNow : t.sickDayIntro}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {report.sickDay.map((i) => (
          <li key={i.med.rawName} className="flex gap-3 rounded-xl bg-surface p-3">
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 font-mono text-sm font-bold text-muted"
            >
              {i.letter}
            </span>
            <span>
              <span className="font-semibold" dir="ltr">
                {i.med.rawName}
              </span>
              <span className="block text-sm text-muted">{i.reason[lang]}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">{t.sickDayRestart}</p>
    </section>
  );
}
