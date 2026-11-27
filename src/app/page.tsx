"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { AlertList, RiskBanner } from "@/components/clinical/AlertList";
import { AuditDrawer } from "@/components/clinical/AuditDrawer";
import { BiomarkerDashboard } from "@/components/clinical/Biomarkers";
import { DoctorPrep } from "@/components/clinical/DoctorPrep";
import { MedicationTimetable } from "@/components/clinical/Medications";
import { ValuesEditor } from "@/components/clinical/ValuesEditor";
import { evaluateDocument } from "@/lib/clinical/engine";
import type { PatientContext, RawDocument } from "@/lib/clinical/types";
import { DEMO_CASES } from "@/lib/demo/cases";

export default function Home() {
  const { t, lang } = useSettings();
  const [caseId, setCaseId] = useState(DEMO_CASES[0].id);
  const [ctx, setCtx] = useState<PatientContext>(DEMO_CASES[0].context);
  const [doc, setDoc] = useState<RawDocument>(DEMO_CASES[0].doc);
  const [docVersion, setDocVersion] = useState(0); // resets the editor when a new case loads
  const [editing, setEditing] = useState(false);

  // The whole clinical evaluation is synchronous, deterministic and runs in the browser.
  const report = useMemo(() => evaluateDocument(doc, ctx), [doc, ctx]);

  function loadCase(id: string) {
    const c = DEMO_CASES.find((x) => x.id === id)!;
    setCaseId(id);
    setCtx(c.context);
    setDoc(c.doc);
    setDocVersion((v) => v + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">{t.disclaimer}</p>

      {/* ---------- Intake ---------- */}
      <section className="no-print flex flex-col gap-3" aria-labelledby="cases-h">
        <h2 id="cases-h" className="text-lg font-semibold">
          {t.chooseCase}
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          {DEMO_CASES.map((c) => (
            <button
              key={c.id}
              onClick={() => loadCase(c.id)}
              aria-pressed={caseId === c.id}
              className={`rounded-2xl border-2 bg-surface p-4 text-start transition hover:border-primary ${
                caseId === c.id ? "border-primary shadow-sm" : "border-line"
              }`}
            >
              <p className="font-semibold">{c.title[lang]}</p>
              <p className="mt-1 text-sm text-muted">{c.summary[lang]}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.tags.map((tag) => (
                  <span key={tag.en} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">
                    {tag[lang]}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>

        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <span className="font-medium">{t.patient}</span>
            <label className="flex items-center gap-2 text-sm">
              {t.age}
              <input
                type="number"
                min={18}
                max={110}
                value={ctx.age}
                onChange={(e) => {
                  const age = Number(e.target.value);
                  if (age >= 18 && age <= 110) setCtx({ ...ctx, age });
                }}
                className="h-10 w-20 rounded-lg border border-line bg-surface px-2 tabular-nums"
              />
            </label>
            <div role="radiogroup" aria-label={t.sex} className="flex rounded-xl border border-line p-0.5 text-sm">
              {(["male", "female"] as const).map((s) => (
                <button
                  key={s}
                  role="radio"
                  aria-checked={ctx.sex === s}
                  onClick={() => setCtx({ ...ctx, sex: s })}
                  className={`rounded-lg px-3 py-1.5 ${ctx.sex === s ? "bg-primary text-primary-fg" : "text-muted"}`}
                >
                  {t[s]}
                </button>
              ))}
            </div>
            <button onClick={() => setEditing(!editing)} className="ms-auto text-sm font-medium text-primary hover:underline" aria-expanded={editing}>
              {editing ? t.hideValues : t.editValues}
            </button>
          </div>
          {editing && <ValuesEditor key={docVersion} doc={doc} onApply={setDoc} />}
        </Card>
      </section>

      {/* ---------- Report ---------- */}
      <RiskBanner risk={report.risk} />
      <div className="no-print flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span dir="ltr">
          {report.labName} {report.reportDate && `· ${report.reportDate}`}
        </span>
        <AuditDrawer steps={report.audit} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          {report.alerts.length > 0 && (
            <div className="lg:hidden">
              <AlertList alerts={report.alerts} />
            </div>
          )}
          <BiomarkerDashboard items={report.biomarkers} unmatched={report.unmatched} />
          <MedicationTimetable meds={report.medications} />
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          <div className={report.alerts.length > 0 ? "hidden lg:block" : ""}>
            <AlertList alerts={report.alerts} />
          </div>
          <DoctorPrep report={report} />
        </aside>
      </div>
    </div>
  );
}
