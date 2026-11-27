// Biomarker matching, unit normalisation, range lookup, eGFR and trends.
import { BIOMARKERS, BIOMARKER_BY_ID, CHILD_CRITICAL } from "./biomarkers";
import type {
  AuditStep,
  Band,
  BiomarkerDef,
  EvaluatedBiomarker,
  PatientContext,
  RawBiomarker,
  Status,
  UnitSystem,
} from "./types";

// ---------- text normalisation ----------

export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9+%]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normUnit(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKC") // ² -> 2, ³ -> 3, µ (micro sign) -> μ
    .replace(/[µμ]/g, "u")
    .replace(/×/g, "x")
    .replace(/\s+/g, "");
}

const STOPWORDS = new Set(["serum", "plasma", "level", "levels", "s", "test", "result", "value", "calculated", "calc", "direct", "measured"]);
const ALIAS_INDEX = new Map<string, BiomarkerDef>();
for (const def of BIOMARKERS) for (const a of def.aliases) ALIAS_INDEX.set(normName(a), def);

const stripStop = (n: string) =>
  n
    .split(" ")
    .filter((w) => !STOPWORDS.has(w))
    .join(" ");

/**
 * Finds the biomarker for a printed test name. Tries, in order: the whole name, the name
 * without filler words, the part outside brackets, and the part inside brackets
 * ("Potassium (K+)", "ALT (SGPT)", "LDL-C (calculated)").
 */
export function matchBiomarker(rawName: string): BiomarkerDef | null {
  const lower = rawName.toLowerCase();
  const outside = lower.replace(/\([^)]*\)/g, " ");
  const inside = [...lower.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const candidates = [lower, outside, ...inside].map(normName).flatMap((n) => [n, stripStop(n)]);
  for (const c of candidates) {
    const hit = c && ALIAS_INDEX.get(c);
    if (hit) {
      // "Glucose" with "fasting" anywhere in the printed name is the fasting test.
      if (hit.id === "glucose_random" && /fasting|fbs|fpg/.test(lower)) return BIOMARKER_BY_ID.get("glucose_fasting")!;
      return hit;
    }
  }
  return null;
}

/** Like matchBiomarker, but "Neutrophils" printed in % is the percentage test, not the count. */
export function matchBiomarkerWithUnit(rawName: string, rawUnit: string): BiomarkerDef | null {
  const def = matchBiomarker(rawName);
  if (def && normUnit(rawUnit) === "%" && def.siUnit !== "%") {
    const pct = BIOMARKER_BY_ID.get(`${def.id}_pct`);
    if (pct) return pct;
  }
  return def;
}

// ---------- units ----------

const conv = (f: number | ((v: number) => number), v: number) => (typeof f === "number" ? v * f : f(v));

export type Conversion = { si: number; label: string } | { si: null; label: string };

/** Converts a printed value to SI. Never guesses: an unknown unit returns si: null. */
export function toSI(def: BiomarkerDef, value: number, rawUnit: string, rawName = ""): Conversion {
  const u = normUnit(rawUnit);
  const custom = def.customToSI?.(value, u, normName(rawName));
  if (custom) return custom;
  const siSet = new Set([normUnit(def.siUnit), ...def.siAliases.map(normUnit)]);
  const usSet = new Set([normUnit(def.usUnit), ...def.usAliases.map(normUnit)]);
  if (siSet.has(u)) return { si: value, label: `already SI (${def.siUnit})` };
  if (usSet.has(u)) {
    const f = def.toSI;
    return {
      si: conv(f, value),
      label: `${def.usUnit} → ${def.siUnit} (${typeof f === "number" ? `×${round(f, 4)}` : "formula"})`,
    };
  }
  for (const extra of def.extraUnits ?? []) {
    if (extra.aliases.map(normUnit).includes(u)) return { si: extra.toSI(value), label: extra.label };
  }
  // Unitless value for a test whose SI and US units are identical (e.g. potassium, eGFR): accept.
  if (u === "" && conv(def.toUS, 1) === 1) return { si: value, label: "no unit printed; SI and US are identical" };
  return { si: null, label: `unit "${rawUnit || "(none)"}" not recognised for ${def.label.en}` };
}

export function fromSI(def: BiomarkerDef, si: number, system: UnitSystem): number {
  return system === "SI" ? si : conv(def.toUS, si);
}

export function unitOf(def: BiomarkerDef, system: UnitSystem): string {
  return system === "SI" ? def.siUnit : def.usUnit;
}

export function round(v: number, d: number): number {
  const p = 10 ** d;
  return Math.round(v * p) / p;
}

export function formatValue(def: BiomarkerDef, si: number, system: UnitSystem): string {
  return fromSI(def, si, system).toFixed(def.decimals[system]);
}

// ---------- ranges ----------

export function bandsFor(def: BiomarkerDef, ctx: PatientContext): Band[] {
  const v =
    def.variants.find(
      (x) =>
        (!x.sex || x.sex === ctx.sex) &&
        (x.ageMin === undefined || ctx.age >= x.ageMin) &&
        (x.ageMax === undefined || ctx.age <= x.ageMax),
    ) ?? def.variants[0];
  return v.bands;
}

export function statusFor(bands: Band[], si: number): Exclude<Status, "unverified"> {
  for (const b of bands) {
    if (b.max === undefined) return b.status;
    if (si < b.max || (b.incl && si === b.max)) return b.status;
  }
  return bands[bands.length - 1].status;
}

/** The [low, high] edges of the normal band (null = open-ended). */
export function normalRange(bands: Band[]): [number | null, number | null] {
  const i = bands.findIndex((b) => b.status === "normal");
  if (i < 0) return [null, null];
  return [i > 0 ? (bands[i - 1].max ?? null) : null, bands[i].max ?? null];
}

export function gaugePercent(def: BiomarkerDef, si: number): number {
  const [lo, hi] = def.display;
  return Math.max(0, Math.min(100, ((si - lo) / (hi - lo)) * 100));
}

export function describeBands(def: BiomarkerDef, bands: Band[]): string {
  return bands
    .map((b) => (b.max === undefined ? `${b.status}` : `${b.status} ${b.incl ? "≤" : "<"} ${b.max}`))
    .join(" | ") + ` (${def.siUnit})`;
}

// ---------- eGFR (CKD-EPI 2021, race-free) ----------

/** CKD-EPI 2021 creatinine equation. creatinine in µmol/L. Returns mL/min/1.73m². */
export function ckdEpi2021(creatinineUmol: number, age: number, sex: PatientContext["sex"]): number {
  const scr = creatinineUmol / 88.4; // mg/dL
  const kappa = sex === "female" ? 0.7 : 0.9;
  const alpha = sex === "female" ? -0.241 : -0.302;
  const ratio = scr / kappa;
  return 142 * Math.min(ratio, 1) ** alpha * Math.max(ratio, 1) ** -1.2 * 0.9938 ** age * (sex === "female" ? 1.012 : 1);
}

// ---------- trends ----------

function distanceFromNormal(bands: Band[], si: number): number {
  const [lo, hi] = normalRange(bands);
  if (lo !== null && si < lo) return lo - si;
  if (hi !== null && si > hi) return si - hi;
  return 0;
}

export function trendOf(def: BiomarkerDef, bands: Band[], prior: number, current: number): "improving" | "worsening" | "stable" {
  if (prior === 0 || Math.abs(current - prior) / Math.abs(prior) < 0.03) return "stable";
  if (def.lowerIsBetter === true) return current < prior ? "improving" : "worsening";
  if (def.lowerIsBetter === false) return current > prior ? "improving" : "worsening";
  const before = distanceFromNormal(bands, prior);
  const after = distanceFromNormal(bands, current);
  if (before === after) return "stable";
  return after < before ? "improving" : "worsening";
}

// ---------- evaluate one result ----------

export function evaluateBiomarker(
  def: BiomarkerDef,
  raw: RawBiomarker,
  ctx: PatientContext,
  audit: AuditStep[],
): EvaluatedBiomarker {
  const bands = bandsFor(def, ctx);
  const c = toSI(def, raw.value, raw.unit, raw.name);
  const base = { def, rawName: raw.name, rawValue: raw.value, rawUnit: raw.unit, bands };

  if (c.si === null) {
    audit.push({ stage: "normalize", text: `${def.label.en}: ${c.label} → NOT evaluated`, ok: false });
    return { ...base, si: null, us: null, status: "unverified", gaugePercent: null };
  }
  audit.push({ stage: "normalize", text: `${def.label.en}: ${raw.value} ${raw.unit} → ${round(c.si, 3)} ${def.siUnit} [${c.label}]` });

  const [pmin, pmax] = def.plausible;
  if (c.si < pmin || c.si > pmax) {
    audit.push({
      stage: "range",
      text: `${def.label.en}: ${round(c.si, 3)} ${def.siUnit} is outside the plausible range ${pmin}–${pmax} → flagged for review (possible reading or unit error)`,
      ok: false,
    });
    return { ...base, si: c.si, us: fromSI(def, c.si, "US"), status: "unverified", gaugePercent: null };
  }

  if (ctx.age < 18) return evaluateChild(def, raw, c.si, audit);

  const status = statusFor(bands, c.si);
  audit.push({
    stage: "range",
    text: `${def.label.en}: ${round(c.si, 3)} → ${status.toUpperCase()} using ${describeBands(def, bands)}${
      def.variants.length > 1 ? ` [${ctx.sex}, ${ctx.age} y]` : ""
    }. Source: ${def.source}`,
    ok: !status.startsWith("critical"),
  });
  return { ...base, si: c.si, us: fromSI(def, c.si, "US"), status, gaugePercent: gaugePercent(def, c.si) };
}

// ---------- the lab's own printed reference range ----------

const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const num = (x: string) => Number(x.replace(",", "."));

/** Parses "3.5 - 5.1", "3.5–5.1", "3.5 to 5.1", "< 5.2", "≤ 40", "up to 40", "> 1.0", "≥ 60". Values in the printed unit. */
export function parseRefRange(text: string): { lo: number | null; hi: number | null } | null {
  const s = text.trim().toLowerCase();
  let m = s.match(new RegExp(String.raw`^${NUM}\s*(?:-|–|—|to)\s*${NUM}`));
  if (m) return { lo: num(m[1]), hi: num(m[2]) };
  m = s.match(new RegExp(String.raw`^(?:<|<=|≤|up to|below|less than)\s*${NUM}`));
  if (m) return { lo: null, hi: num(m[1]) };
  m = s.match(new RegExp(String.raw`^(?:>|>=|≥|above|more than|greater than)\s*${NUM}`));
  if (m) return { lo: num(m[1]), hi: null };
  return null;
}

export function compareLabRange(
  b: EvaluatedBiomarker,
  refRange: string,
  rawName: string,
  audit: AuditStep[],
): EvaluatedBiomarker["labRange"] {
  if (b.si === null || b.status === "unverified") return undefined;
  const parsed = parseRefRange(refRange);
  if (!parsed) {
    audit.push({ stage: "range", text: `${b.def.label.en}: lab range "${refRange}" could not be parsed → shown as text only`, ok: false });
    return undefined;
  }
  const conv = (v: number | null) => (v === null ? null : toSI(b.def, v, b.rawUnit, rawName).si);
  const loSI = conv(parsed.lo);
  const hiSI = conv(parsed.hi);
  if ((parsed.lo !== null && loSI === null) || (parsed.hi !== null && hiSI === null)) return undefined;
  const labSays = loSI !== null && b.si < loSI ? "low" : hiSI !== null && b.si > hiSI ? "high" : "normal";
  const oursNormal = b.status === "normal";
  const agrees = oursNormal === (labSays === "normal");
  audit.push({
    stage: "range",
    text: `${b.def.label.en}: lab range "${refRange}" → ${loSI ?? "–"}…${hiSI ?? "–"} ${b.def.siUnit}; lab says ${labSays.toUpperCase()}, ShifaClear says ${b.status.toUpperCase()} → ${agrees ? "agree" : "DISAGREE (shown to user)"}`,
    ok: agrees,
  });
  return { text: refRange, loSI, hiSI, labSays, agrees };
}

// ---------- children ----------

/**
 * Children's normal values change with age, and ShifaClear's built-in ranges are for adults.
 * So for anyone under 18 the status comes from the lab's own printed (age-specific) range.
 * Without a printed range the result is shown but not judged. A few critical values still apply.
 */
function evaluateChild(def: BiomarkerDef, raw: RawBiomarker, si: number, audit: AuditStep[]): EvaluatedBiomarker {
  const base = { def, rawName: raw.name, rawValue: raw.value, rawUnit: raw.unit, si, us: fromSI(def, si, "US") };
  const crit = CHILD_CRITICAL[def.id];
  const parsed = raw.refRange ? parseRefRange(raw.refRange) : null;
  const lo = parsed?.lo != null ? toSI(def, parsed.lo, raw.unit, raw.name).si : null;
  const hi = parsed?.hi != null ? toSI(def, parsed.hi, raw.unit, raw.name).si : null;
  const usable = parsed && !(parsed.lo != null && lo === null) && !(parsed.hi != null && hi === null);

  const bands: Band[] = [];
  if (crit?.low !== undefined) bands.push({ status: "critical_low", max: crit.low });
  if (lo !== null) bands.push({ status: "low", max: lo });
  if (hi !== null) bands.push({ status: "normal", max: hi, incl: true }, { status: "high" });
  else bands.push({ status: "normal" });

  if (crit?.low !== undefined && si < crit.low) {
    audit.push({ stage: "range", text: `${def.label.en} (child): ${round(si, 3)} ${def.siUnit} < critical ${crit.low} → CRITICAL_LOW (child critical table)`, ok: false });
    return { ...base, status: "critical_low", bands, gaugePercent: gaugePercent(def, si), childRange: true };
  }
  if (!usable) {
    audit.push({
      stage: "range",
      text: `${def.label.en} (child): no usable lab range printed${raw.refRange ? ` ("${raw.refRange}")` : ""} → NOT judged (adult ranges are not applied to children)`,
      ok: false,
    });
    return { ...base, status: "unverified", bands, gaugePercent: null, childRange: true };
  }
  const status = lo !== null && si < lo ? "low" : hi !== null && si > hi ? "high" : "normal";
  audit.push({
    stage: "range",
    text: `${def.label.en} (child): ${round(si, 3)} ${def.siUnit} vs lab range "${raw.refRange}" (${lo ?? "–"}…${hi ?? "–"} ${def.siUnit}) → ${status.toUpperCase()}`,
    ok: true,
  });
  return {
    ...base,
    status,
    bands,
    gaugePercent: gaugePercent(def, si),
    childRange: true,
    labRange: { text: raw.refRange!, loSI: lo, hiSI: hi, labSays: status, agrees: true },
  };
}
