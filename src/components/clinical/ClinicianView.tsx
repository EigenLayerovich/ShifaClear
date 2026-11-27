"use client";

// Compact clinician summary from the same deterministic report. English only,
// SI + US side by side, every rule that fired with its source.
import { useState } from "react";
import { Button } from "@/components/ui";
import { formatValue, normalRange } from "@/lib/clinical/evaluate";
import type { ClinicalReport, EvaluatedBiomarker } from "@/lib/clinical/types";
import { severityTone, statusTone, toneSoft, toneText } from "./tone";

const th = "border-b border-line px-2 py-1.5 text-start font-semibold text-muted";
const td = "border-b border-line px-2 py-1.5 align-top";

function refText(b: EvaluatedBiomarker): string {
  const [lo, hi] = normalRange(b.bands);
  const f = (v: number) => formatValue(b.def, v, "SI");
  return lo !== null && hi !== null ? `${f(lo)}–${f(hi)}` : hi !== null ? `<${f(hi)}` : lo !== null ? `≥${f(lo)}` : "";
}

function value(b: EvaluatedBiomarker, sys: "SI" | "US") {
  return b.si === null ? "—" : `${formatValue(b.def, b.si, sys)} ${sys === "SI" ? b.def.siUnit : b.def.usUnit}`;
}

export function notesText(r: ClinicalReport): string {
  const ctx = r.context;
  const lines = [
    `ShifaClear summary (deterministic engine; patient-facing tool, not a diagnosis)`,
    `Pt: ${ctx.age}${ctx.sex === "male" ? "M" : "F"}${ctx.sickDay ? ", currently unwell" : ""}${ctx.ramadan ? ", fasting (Ramadan)" : ""}. Report: ${r.reportDate ?? "n/a"}${r.labName ? `, ${r.labName}` : ""}. Overall: ${r.risk.toUpperCase()}.`,
    "",
    "FLAGS:",
    ...(r.alerts.length ? r.alerts.map((a) => `- [${a.severity.toUpperCase()}] ${a.title.en} (${a.source})`) : ["- none"]),
    "",
    "RESULTS (SI | US | ref SI | status):",
    ...r.biomarkers.map(
      (b) =>
        `- ${b.def.label.en}${b.derived ? " (calc. CKD-EPI 2021)" : ""}: ${value(b, "SI")} | ${value(b, "US")} | ${refText(b)} | ${b.status}${
          b.prior ? ` | prev ${formatValue(b.def, b.prior.si, "SI")} (${b.prior.trend})` : ""
        }${b.labRange && !b.labRange.agrees ? ` | lab range ${b.labRange.text} says ${b.labRange.labSays}` : ""}`,
    ),
    "",
    "MEDICATIONS:",
    ...(r.medications.length
      ? r.medications.map(
          (m) =>
            `- ${m.rawName} ${m.strength} "${m.directions}" → ${m.drug ? `${m.drug.generic} [${m.drug.classes.join(", ")}]` : "NOT IN REGISTRY"}; ${
              m.asNeeded ? "PRN" : m.slots.join("/") || "unscheduled"
            }${m.weekly ? ", weekly" : ""}`,
        )
      : ["- none"]),
  ];
  if (r.unmatched.length) lines.push("", `UNRECOGNISED: ${r.unmatched.map((u) => `${u.rawName} ${u.rawValue} ${u.rawUnit}`).join("; ")}`);
  return lines.join("\n");
}

export function ClinicianView({ report: r }: { report: ClinicalReport }) {
  const [copied, setCopied] = useState(false);
  const ctx = r.context;

  return (
    <section dir="ltr" lang="en" className="flex flex-col gap-6 rounded-2xl border border-line bg-surface p-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Clinician summary</h2>
          <p className="text-muted">
            {ctx.age} y · {ctx.sex}
            {ctx.sickDay && " · currently unwell"}
            {ctx.ramadan && " · fasting (Ramadan)"} · {r.reportDate ?? "date n/a"}
            {r.labName && ` · ${r.labName}`} · overall <b className={toneText[r.risk === "urgent" ? "crit" : r.risk === "attention" ? "warn" : "ok"]}>{r.risk}</b>
          </p>
        </div>
        <div className="no-print flex gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(notesText(r));
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                /* clipboard blocked */
              }
            }}
          >
            {copied ? "Copied" : "Copy for clinical notes"}
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-semibold">Flags ({r.alerts.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                <th className={th}>Severity</th>
                <th className={th}>Flag</th>
                <th className={th}>Involves</th>
                <th className={th}>Basis</th>
              </tr>
            </thead>
            <tbody>
              {r.alerts.map((a) => (
                <tr key={a.id}>
                  <td className={td}>
                    <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${toneSoft[severityTone(a.severity)]}`}>{a.severity}</span>
                  </td>
                  <td className={td}>
                    {a.title.en}
                    <span className="block font-mono text-xs text-muted">{a.id}</span>
                  </td>
                  <td className={td}>{a.involves.join(", ")}</td>
                  <td className={`${td} text-xs text-muted`}>{a.source}</td>
                </tr>
              ))}
              {!r.alerts.length && (
                <tr>
                  <td className={td} colSpan={4}>
                    None
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {r.biomarkers.length > 0 && (
        <div>
          <h3 className="mb-2 font-semibold">Results</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse tabular-nums">
              <thead>
                <tr>
                  <th className={th}>Test</th>
                  <th className={th}>SI</th>
                  <th className={th}>US</th>
                  <th className={th}>Ref (SI)</th>
                  <th className={th}>Status</th>
                  <th className={th}>Previous</th>
                  <th className={th}>Lab range</th>
                </tr>
              </thead>
              <tbody>
                {r.biomarkers.map((b) => (
                  <tr key={b.def.id}>
                    <td className={td}>
                      {b.def.label.en}
                      <span className="block text-xs text-muted">
                        LOINC {b.def.loinc}
                        {b.derived && " · calculated"}
                      </span>
                    </td>
                    <td className={td}>{value(b, "SI")}</td>
                    <td className={td}>{value(b, "US")}</td>
                    <td className={td}>{refText(b)}</td>
                    <td className={`${td} font-semibold ${toneText[statusTone(b.status)]}`}>{b.status.replace("_", " ")}</td>
                    <td className={td}>{b.prior ? `${formatValue(b.def, b.prior.si, "SI")} (${b.prior.trend})` : "—"}</td>
                    <td className={`${td} ${b.labRange && !b.labRange.agrees ? "text-warn" : ""}`}>
                      {b.labRange ? `${b.labRange.text} ${b.rawUnit} → ${b.labRange.labSays}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {r.medications.length > 0 && (
        <div>
          <h3 className="mb-2 font-semibold">Medications</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr>
                  <th className={th}>As written</th>
                  <th className={th}>Generic</th>
                  <th className={th}>Class</th>
                  <th className={th}>Parsed schedule</th>
                  {ctx.ramadan && <th className={th}>Ramadan</th>}
                </tr>
              </thead>
              <tbody>
                {r.medications.map((m) => (
                  <tr key={m.rawName}>
                    <td className={td}>
                      {m.rawName} {m.strength}
                      <span className="block text-xs text-muted">“{m.directions}”</span>
                    </td>
                    <td className={td}>{m.drug?.generic ?? <span className="text-warn">not in registry</span>}</td>
                    <td className={`${td} font-mono text-xs`}>{m.drug?.classes.join(", ") ?? "—"}</td>
                    <td className={td}>
                      {m.asNeeded ? "PRN" : m.slots.join(" / ") || "unscheduled"}
                      {m.weekly && " · weekly"} · {m.food.replace("_", " ")}
                    </td>
                    {ctx.ramadan && (
                      <td className={td}>
                        {m.ramadan?.slots.join(" / ") || "—"}
                        {m.ramadan?.doseReview && <span className="block text-xs text-warn">dose review</span>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {r.unmatched.length > 0 && (
        <p className="text-muted">
          Unrecognised (not evaluated): {r.unmatched.map((u) => `${u.rawName} ${u.rawValue} ${u.rawUnit}`).join("; ")}
        </p>
      )}
      <p className="text-xs text-muted">
        All values, statuses and flags are produced by fixed, tested rules. AI is used only to read documents (values confirmed by the
        user) and is never used to classify results.
      </p>
    </section>
  );
}
