"use client";

import { useMemo, useState } from "react";
import { Card } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { AlertList, RiskBanner } from "@/components/clinical/AlertList";
import { AuditDrawer } from "@/components/clinical/AuditDrawer";
import { ClinicianView } from "@/components/clinical/ClinicianView";
import { FamilyPanel, type Opened, SaveToFamily } from "@/components/clinical/Family";
import { BiomarkerDashboard } from "@/components/clinical/Biomarkers";
import { DoctorPrep } from "@/components/clinical/DoctorPrep";
import { MedicationTimetable } from "@/components/clinical/Medications";
import { ScanPanel, type ScanResult } from "@/components/clinical/ScanPanel";
import { SickDayCard } from "@/components/clinical/SickDayCard";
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
  const [pending, setPending] = useState<ScanResult | null>(null); // scanned, awaiting confirmation
  const [skipped, setSkipped] = useState<string[]>([]);
  const [view, setView] = useState<"patient" | "clinician">("patient");
  const [family, setFamily] = useState<{ profileId: string; reportId: string; comparedWith?: string } | null>(null);
  // The document as entered/scanned (without history added from family profiles): this is what gets saved.
  const [baseDoc, setBaseDoc] = useState<RawDocument>(DEMO_CASES[0].doc);

  // The whole clinical evaluation is synchronous, deterministic and runs in the browser.
  const report = useMemo(() => evaluateDocument(doc, ctx), [doc, ctx]);

  function loadCase(id: string) {
    const c = DEMO_CASES.find((x) => x.id === id)!;
    setCaseId(id);
    setCtx(c.context);
    setDoc(c.doc);
    setDocVersion((v) => v + 1);
    setPending(null);
    setSkipped([]);
    setFamily(null);
    setBaseDoc(c.doc);
  }

  function openFamily(o: Opened) {
    setCaseId("family");
    setCtx(o.context);
    setDoc(o.doc);
    setBaseDoc(o.doc.priorBiomarkers.length && o.comparedWith ? { ...o.doc, priorBiomarkers: [], priorDate: "" } : o.doc);
    setFamily({ profileId: o.profileId, reportId: o.reportId, comparedWith: o.comparedWith });
    setDocVersion((v) => v + 1);
    setPending(null);
    setSkipped([]);
  }

  function confirmScan(confirmed: RawDocument) {
    if (!pending) return;
    setCaseId("scan");
    setCtx((c) => ({ ...c, ...pending.context }));
    setDoc(confirmed);
    setBaseDoc(confirmed);
    setFamily(null);
    setSkipped(pending.skipped);
    setDocVersion((v) => v + 1);
    setPending(null);
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">{t.disclaimer}</p>

      {/* ---------- Intake ---------- */}
      <section className="no-print flex flex-col gap-3" aria-labelledby="cases-h">
        <h2 id="cases-h" className="text-lg font-semibold">
          {t.chooseCase}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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

        <FamilyPanel active={family} onOpen={openFamily} />

        <ScanPanel
          onResult={(r) => {
            setPending(r);
            setTimeout(() => document.getElementById("confirm-h")?.scrollIntoView({ behavior: "smooth" }), 50);
          }}
        />

        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <span className="font-medium">{t.patient}</span>
            <label className="flex items-center gap-2 text-sm">
              {t.age}
              <input
                type="number"
                min={0}
                max={110}
                value={ctx.age}
                onChange={(e) => {
                  const age = Number(e.target.value);
                  if (Number.isInteger(age) && age >= 0 && age <= 110) setCtx({ ...ctx, age });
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
            {(
              [
                ["sickDay", t.sickToggle],
                ["ramadan", t.ramadanToggle],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--primary)]"
                  checked={!!ctx[key]}
                  onChange={(e) => setCtx({ ...ctx, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
            <button
              onClick={() => setEditing(!editing)}
              className="ms-auto text-sm font-medium text-primary hover:underline"
              aria-expanded={editing}
            >
              {editing ? t.hideValues : t.editValues}
            </button>
          </div>
          {editing && (
            <ValuesEditor
              key={docVersion}
              doc={doc}
              onApply={(d) => {
                setDoc(d);
                setBaseDoc(family?.comparedWith ? { ...d, priorBiomarkers: [], priorDate: "" } : d);
              }}
            />
          )}
        </Card>
      </section>

      {/* ---------- Confirm scanned values (report stays hidden until confirmed) ---------- */}
      {pending && (
        <section aria-labelledby="confirm-h" className="rounded-2xl border-2 border-warn bg-surface p-5">
          <h2 id="confirm-h" className="text-lg font-semibold">
            {t.confirmTitle}
          </h2>
          <p className="mt-1 text-sm text-muted">{t.confirmBody}</p>
          <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="lg:sticky lg:top-24 lg:self-start">
              {pending.preview.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
                <img
                  src={pending.preview.url}
                  alt={t.yourReport}
                  className="max-h-[70vh] w-full rounded-xl border border-line object-contain"
                />
              ) : pending.preview.kind === "pdf" ? (
                <p className="rounded-xl bg-surface-2 p-4 text-sm" dir="ltr">
                  📄 {pending.preview.name}
                </p>
              ) : (
                <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl bg-surface-2 p-4 text-xs" dir="auto">
                  {pending.preview.text}
                </pre>
              )}
            </div>
            <ValuesEditor
              doc={pending.doc}
              labMeta={pending.labMeta}
              medMeta={pending.medMeta}
              applyLabel={t.confirmApply}
              onApply={confirmScan}
              onCancel={() => setPending(null)}
            />
          </div>
          {pending.skipped.length > 0 && (
            <div className="mt-4 text-sm">
              <p className="font-medium text-muted">{t.skippedTitle}</p>
              <ul className="mt-1 list-disc ps-5" dir="ltr">
                {pending.skipped.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ---------- Report ---------- */}
      {!pending && (
        <>
          <RiskBanner risk={report.risk} />
          {report.context.age < 18 && <p className="rounded-xl border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">{t.childNote}</p>}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span dir="ltr">
              {report.labName} {report.reportDate && `· ${report.reportDate}`}
              {family?.comparedWith && (
                <span className="ms-2 rounded-md bg-accent-soft px-2 py-0.5 text-accent">
                  {t.comparedWith(family.comparedWith)}
                </span>
              )}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="View" className="flex rounded-xl border border-line bg-surface p-0.5">
                {(
                  [
                    ["patient", t.patientView],
                    ["clinician", t.clinicianView],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={view === id}
                    onClick={() => setView(id)}
                    className={`rounded-lg px-3 py-1.5 font-medium ${view === id ? "bg-primary text-primary-fg" : "text-muted hover:text-text"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <SaveToFamily doc={baseDoc} context={ctx} onSaved={openFamily} activeProfileId={family?.profileId} />
              <AuditDrawer steps={report.audit} />
            </div>
          </div>

          {view === "clinician" ? (
            <ClinicianView report={report} />
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-8">
                {report.alerts.length > 0 && (
                  <div className="lg:hidden">
                    <AlertList alerts={report.alerts} />
                  </div>
                )}
                <BiomarkerDashboard items={report.biomarkers} unmatched={report.unmatched} />
                <MedicationTimetable meds={report.medications} fasting={!!report.context.ramadan} />
              </div>
              <aside className="flex min-w-0 flex-col gap-6">
                <div className={report.alerts.length > 0 ? "hidden lg:block" : ""}>
                  <AlertList alerts={report.alerts} />
                </div>
                <SickDayCard report={report} />
                <DoctorPrep report={report} />
              </aside>
            </div>
          )}
          {skipped.length > 0 && (
            <div className="rounded-2xl border border-dashed border-line p-4 text-sm">
              <p className="font-medium text-muted">{t.skippedTitle}</p>
              <ul className="mt-1 list-disc ps-5" dir="ltr">
                {skipped.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
