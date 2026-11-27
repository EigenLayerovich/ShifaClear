"use client";

// Editable table of the raw values. Two jobs:
// 1. Confirm step after AI extraction: the user checks every number against the paper.
// 2. Live "what if" on stage: change K+ from 6.3 to 5.4 and watch the alert disappear.
import { useState } from "react";
import { Button } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import type { RawBiomarker, RawDocument, RawMedication } from "@/lib/clinical/types";

const cell =
  "w-full min-w-0 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function ValuesEditor({ doc, onApply }: { doc: RawDocument; onApply: (d: RawDocument) => void }) {
  const { t } = useSettings();
  const [labs, setLabs] = useState<(Omit<RawBiomarker, "value"> & { value: string })[]>(
    doc.biomarkers.map((b) => ({ ...b, value: String(b.value) })),
  );
  const [meds, setMeds] = useState<RawMedication[]>(doc.medications);

  const setLab = (i: number, k: "name" | "value" | "unit", v: string) =>
    setLabs((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const setMed = (i: number, k: keyof RawMedication, v: string) =>
    setMeds((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  function apply() {
    onApply({
      ...doc,
      biomarkers: labs
        .filter((r) => r.name.trim() && r.value.trim() !== "" && Number.isFinite(Number(r.value)))
        .map((r) => ({ name: r.name.trim(), value: Number(r.value), unit: r.unit.trim() })),
      medications: meds.filter((m) => m.name.trim()),
    });
  }

  return (
    <div className="flex flex-col gap-5" dir="ltr">
      <div>
        <div className="mb-1 grid grid-cols-[1fr_5.5rem_6rem_2rem] gap-2 px-1 text-xs font-medium text-muted">
          <span>{t.testName}</span>
          <span>{t.value}</span>
          <span>{t.unit}</span>
          <span />
        </div>
        <div className="flex flex-col gap-1.5">
          {labs.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_5.5rem_6rem_2rem] gap-2">
              <input aria-label={t.testName} className={cell} value={r.name} onChange={(e) => setLab(i, "name", e.target.value)} />
              <input
                aria-label={t.value}
                className={`${cell} tabular-nums`}
                inputMode="decimal"
                value={r.value}
                onChange={(e) => setLab(i, "value", e.target.value)}
              />
              <input aria-label={t.unit} className={cell} value={r.unit} onChange={(e) => setLab(i, "unit", e.target.value)} />
              <button
                aria-label={t.remove}
                className="rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                onClick={() => setLabs((rows) => rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button className="mt-2 text-sm font-medium text-primary" onClick={() => setLabs((r) => [...r, { name: "", value: "", unit: "" }])}>
          + {t.addRow}
        </button>
      </div>

      <div>
        <div className="mb-1 grid grid-cols-[1fr_6rem_1fr_2rem] gap-2 px-1 text-xs font-medium text-muted">
          <span>{t.medicine}</span>
          <span>{t.strength}</span>
          <span>{t.directions}</span>
          <span />
        </div>
        <div className="flex flex-col gap-1.5">
          {meds.map((m, i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem_1fr_2rem] gap-2">
              <input aria-label={t.medicine} className={cell} value={m.name} onChange={(e) => setMed(i, "name", e.target.value)} />
              <input aria-label={t.strength} className={cell} value={m.strength} onChange={(e) => setMed(i, "strength", e.target.value)} />
              <input aria-label={t.directions} className={cell} value={m.directions} onChange={(e) => setMed(i, "directions", e.target.value)} />
              <button
                aria-label={t.remove}
                className="rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                onClick={() => setMeds((rows) => rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button
          className="mt-2 text-sm font-medium text-primary"
          onClick={() => setMeds((r) => [...r, { name: "", strength: "", directions: "" }])}
        >
          + {t.addRow}
        </button>
      </div>

      <Button onClick={apply} className="self-start">
        {t.analyse}
      </Button>
    </div>
  );
}
