"use client";

// Editable table of the raw values. Two jobs:
// 1. Confirm step after AI extraction: the user checks every number against the paper.
//    Rows the AI marked as uncertain are highlighted, with the text it read.
// 2. Live "what if" on stage: change K+ from 6.3 to 5.4 and watch the alert disappear.
import { useState } from "react";
import { Button } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import type { RowMeta } from "@/lib/clinical/extraction";
import type { RawDocument, RawMedication } from "@/lib/clinical/types";

const cell =
  "w-full min-w-0 rounded-lg border border-line bg-surface px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const LAB_GRID = "grid grid-cols-[minmax(0,1fr)_4.5rem_5rem_1.75rem] sm:grid-cols-[minmax(0,1fr)_5rem_6rem_7rem_1.75rem] gap-2";
const MED_GRID = "grid grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)_1.75rem] gap-2";

type LabRow = { name: string; value: string; unit: string; refRange: string; meta?: RowMeta };
type MedRow = RawMedication & { meta?: RowMeta };

function Uncertain({ meta }: { meta?: RowMeta }) {
  const { t } = useSettings();
  if (!meta?.uncertain) return null;
  return (
    <p className="col-span-full -mt-1 rounded-md bg-warn-soft px-2 py-1 text-xs text-warn">
      ? {t.readAs}: “{meta.sourceText}”
    </p>
  );
}

export function ValuesEditor({
  doc,
  onApply,
  labMeta,
  medMeta,
  applyLabel,
  onCancel,
}: {
  doc: RawDocument;
  onApply: (d: RawDocument) => void;
  labMeta?: RowMeta[];
  medMeta?: RowMeta[];
  applyLabel?: string;
  onCancel?: () => void;
}) {
  const { t } = useSettings();
  const [labs, setLabs] = useState<LabRow[]>(
    doc.biomarkers.map((b, i) => ({ name: b.name, value: String(b.value), unit: b.unit, refRange: b.refRange ?? "", meta: labMeta?.[i] })),
  );
  const [meds, setMeds] = useState<MedRow[]>(doc.medications.map((m, i) => ({ ...m, meta: medMeta?.[i] })));

  const setLab = (i: number, k: "name" | "value" | "unit" | "refRange", v: string) =>
    setLabs((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const setMed = (i: number, k: keyof RawMedication, v: string) =>
    setMeds((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  function apply() {
    onApply({
      ...doc,
      biomarkers: labs
        .filter((r) => r.name.trim() && r.value.trim() !== "" && Number.isFinite(Number(r.value.replace(",", "."))))
        .map((r) => ({
          name: r.name.trim(),
          value: Number(r.value.replace(",", ".")),
          unit: r.unit.trim(),
          ...(r.refRange.trim() ? { refRange: r.refRange.trim() } : {}),
        })),
      medications: meds.filter((m) => m.name.trim()).map(({ name, strength, directions }) => ({ name, strength, directions })),
    });
  }

  return (
    <div className="flex flex-col gap-5" dir="ltr">
      <div>
        <div className={`${LAB_GRID} mb-1 px-1 text-xs font-medium text-muted`}>
          <span>{t.testName}</span>
          <span>{t.value}</span>
          <span>{t.unit}</span>
          <span className="hidden sm:block">{t.labRange}</span>
          <span />
        </div>
        <div className="flex flex-col gap-1.5">
          {labs.map((r, i) => (
            <div key={i} className={`${LAB_GRID} ${r.meta?.uncertain ? "rounded-lg bg-warn-soft/60 p-1" : ""}`}>
              <input aria-label={t.testName} className={cell} value={r.name} onChange={(e) => setLab(i, "name", e.target.value)} />
              <input
                aria-label={t.value}
                className={`${cell} tabular-nums ${r.meta?.uncertain ? "border-warn ring-1 ring-warn" : ""}`}
                inputMode="decimal"
                value={r.value}
                onChange={(e) => setLab(i, "value", e.target.value)}
              />
              <input aria-label={t.unit} className={cell} value={r.unit} onChange={(e) => setLab(i, "unit", e.target.value)} />
              <input
                aria-label={t.labRange}
                className={`${cell} hidden sm:block`}
                value={r.refRange}
                onChange={(e) => setLab(i, "refRange", e.target.value)}
              />
              <button
                aria-label={t.remove}
                className="rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                onClick={() => setLabs((rows) => rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
              <Uncertain meta={r.meta} />
            </div>
          ))}
        </div>
        <button
          className="mt-2 text-sm font-medium text-primary"
          onClick={() => setLabs((r) => [...r, { name: "", value: "", unit: "", refRange: "" }])}
        >
          + {t.addRow}
        </button>
      </div>

      <div>
        <div className={`${MED_GRID} mb-1 px-1 text-xs font-medium text-muted`}>
          <span>{t.medicine}</span>
          <span>{t.strength}</span>
          <span>{t.directions}</span>
          <span />
        </div>
        <div className="flex flex-col gap-1.5">
          {meds.map((m, i) => (
            <div key={i} className={`${MED_GRID} ${m.meta?.uncertain ? "rounded-lg bg-warn-soft/60 p-1" : ""}`}>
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
              <Uncertain meta={m.meta} />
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

      <div className="flex flex-wrap gap-2">
        <Button onClick={apply}>{applyLabel ?? t.analyse}</Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t.discard}
          </Button>
        )}
      </div>
    </div>
  );
}
