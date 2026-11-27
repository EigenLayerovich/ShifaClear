"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { buildIcs, DEFAULT_TIMES, type Slot } from "@/lib/ics";
import type { EvaluatedMedication } from "@/lib/clinical/types";

export function CalendarExport({ meds, fasting }: { meds: EvaluatedMedication[]; fasting: boolean }) {
  const { t, lang } = useSettings();
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState(DEFAULT_TIMES);
  const labels: Record<Slot, string> = { ...t.slot, ...t.ramadanSlot };
  const used = (fasting ? (["suhoor", "iftar", "night"] as Slot[]) : (["morning", "afternoon", "evening", "bedtime"] as Slot[])).filter(
    (s) => meds.some((m) => (fasting ? m.ramadan?.slots.includes(s as never) : !m.asNeeded && m.slots.includes(s as never))),
  );
  if (!used.length) return null;

  function download() {
    const start = new Date();
    start.setDate(start.getDate() + 1); // reminders start tomorrow
    const { ics } = buildIcs(meds, { fasting, times, start, labels, title: t.calendarTitle, lang });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fasting ? "shifaclear-ramadan-reminders.ics" : "shifaclear-medicine-reminders.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="no-print rounded-2xl border border-line bg-surface p-4">
      <button className="flex items-center gap-2 font-medium text-primary" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span aria-hidden>📅</span> {t.calendarButton}
      </button>
      {open && (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-muted">{fasting ? t.calendarIntroRamadan : t.calendarIntro}</p>
          <div className="flex flex-wrap gap-3">
            {used.map((s) => (
              <label key={s} className="flex flex-col gap-1 text-sm">
                {labels[s]}
                <input
                  type="time"
                  value={times[s]}
                  onChange={(e) => setTimes({ ...times, [s]: e.target.value || DEFAULT_TIMES[s] })}
                  className="h-10 rounded-lg border border-line bg-surface px-2"
                />
              </label>
            ))}
          </div>
          <Button className="self-start" onClick={download}>
            {t.calendarDownload}
          </Button>
        </div>
      )}
    </div>
  );
}
