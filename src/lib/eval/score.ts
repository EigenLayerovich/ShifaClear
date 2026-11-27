// Scores one AI extraction against hand-written ground truth.
// The headline safety number is "silent errors": a wrong value the AI did NOT mark as
// uncertain. Those are the ones the confirm step must catch.
import { matchBiomarker, normName, normUnit } from "@/lib/clinical/evaluate";
import type { Extraction } from "@/lib/clinical/extraction";

export type Truth = {
  reportDate: string;
  biomarkers: [string, number, string][];
  priorBiomarkers: [string, number, string][];
  medications: [string, string, string][]; // name, strength token, frequency token
  skipped?: string[];
};

export type Score = {
  values: { total: number; correct: number; wrongValue: number; wrongUnit: number; missed: number };
  extra: string[]; // extracted but not on the report (hallucinations)
  silentErrors: string[]; // wrong and not flagged as uncertain
  flaggedErrors: number; // wrong but flagged as uncertain (the confirm step highlights them)
  meds: { total: number; correct: number; missed: number };
  skippedOk: number;
  skippedTotal: number;
  dateOk: boolean;
  details: string[];
};

const key = (name: string) => matchBiomarker(name)?.id ?? normName(name);
const sameUnit = (a: string, b: string) => normUnit(a) === normUnit(b);

function scoreResults(
  truth: Truth["biomarkers"],
  got: Extraction["biomarkers"],
  label: string,
  s: Score,
): void {
  const used = new Set<number>();
  for (const [name, value, unit] of truth) {
    s.values.total++;
    const i = got.findIndex((g, j) => !used.has(j) && key(g.name) === key(name));
    if (i < 0) {
      s.values.missed++;
      s.details.push(`${label} MISSED ${name}`);
      continue;
    }
    used.add(i);
    const g = got[i];
    const valueOk = Math.abs(g.value - value) < 1e-9;
    const unitOk = sameUnit(g.unit, unit);
    if (valueOk && unitOk) {
      s.values.correct++;
      continue;
    }
    if (!valueOk) s.values.wrongValue++;
    else s.values.wrongUnit++;
    const what = `${label} ${name}: got ${g.value} ${g.unit}, expected ${value} ${unit}`;
    if (g.uncertain) {
      s.flaggedErrors++;
      s.details.push(`${what} (flagged uncertain)`);
    } else {
      s.silentErrors.push(what);
      s.details.push(`${what} (SILENT)`);
    }
  }
  got.forEach((g, j) => {
    if (!used.has(j)) {
      s.extra.push(`${label} ${g.name} ${g.value} ${g.unit}`);
      s.details.push(`${label} EXTRA ${g.name} ${g.value} ${g.unit}`);
    }
  });
}

export function scoreExtraction(truth: Truth, x: Extraction): Score {
  const s: Score = {
    values: { total: 0, correct: 0, wrongValue: 0, wrongUnit: 0, missed: 0 },
    extra: [],
    silentErrors: [],
    flaggedErrors: 0,
    meds: { total: 0, correct: 0, missed: 0 },
    skippedOk: 0,
    skippedTotal: truth.skipped?.length ?? 0,
    dateOk: x.reportDate === truth.reportDate,
    details: [],
  };
  scoreResults(truth.biomarkers, x.biomarkers, "result", s);
  scoreResults(truth.priorBiomarkers, x.priorBiomarkers, "prior", s);

  for (const [name, strength, freq] of truth.medications) {
    s.meds.total++;
    const m = x.medications.find((g) => normName(g.name).startsWith(normName(name)));
    if (!m) {
      s.meds.missed++;
      s.details.push(`med MISSED ${name}`);
      continue;
    }
    const ok =
      normName(`${m.name} ${m.strength}`).includes(normName(strength)) &&
      normName(m.directions).split(" ").includes(normName(freq));
    if (ok) s.meds.correct++;
    else s.details.push(`med WRONG ${name}: got "${m.strength}" "${m.directions}"`);
  }
  for (const sk of truth.skipped ?? []) {
    if (x.skipped.some((t) => normName(t).includes(normName(sk)))) s.skippedOk++;
    else s.details.push(`skipped NOT reported: ${sk}`);
  }
  return s;
}
