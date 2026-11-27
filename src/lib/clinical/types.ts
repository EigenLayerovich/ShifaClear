// Shared types for the deterministic clinical engine.
// Nothing in src/lib/clinical calls an AI model: same input -> same output, always.
import { z } from "zod";

export type Lang = "en" | "ar";
/** Text in every supported UI language. */
export type L10n = Record<Lang, string>;

export type UnitSystem = "SI" | "US";
export type Sex = "male" | "female";

export type PatientContext = {
  age: number;
  sex: Sex;
  /** Unwell now: vomiting, diarrhoea, fever or not drinking enough. */
  sickDay?: boolean;
  /** Fasting during Ramadan. */
  ramadan?: boolean;
};

export type OrganSystem = "glycemic" | "lipids" | "renal" | "hematology" | "liver" | "endocrine";

export type Status =
  | "critical_low"
  | "low"
  | "borderline_low"
  | "normal"
  | "borderline_high"
  | "high"
  | "critical_high"
  | "unverified"; // unit not recognised or value implausible: never silently evaluated

// ---------- Raw input (from a demo case, pasted text or AI extraction) ----------

export const RawBiomarkerSchema = z.object({
  name: z.string().describe("Test name exactly as printed, e.g. 'FBS', 'Potassium', 'HbA1c'"),
  value: z.number().describe("Numeric result as printed"),
  unit: z.string().describe("Unit exactly as printed, e.g. 'mmol/L', 'mg/dL', '%'. Empty string if none"),
  refRange: z.string().optional().describe("Reference range as printed by the lab, e.g. '3.5 - 5.1'"),
});
export type RawBiomarker = z.infer<typeof RawBiomarkerSchema>;

export const RawMedicationSchema = z.object({
  name: z.string().describe("Brand or generic name as written, e.g. 'Glucophage'"),
  strength: z.string().describe("e.g. '500 mg'. Empty string if not written"),
  directions: z.string().describe("Dosing directions as written, e.g. '1 tab BD PC'. Empty string if none"),
});
export type RawMedication = z.infer<typeof RawMedicationSchema>;

export const RawDocumentSchema = z.object({
  documentType: z.enum(["lab_report", "prescription", "mixed"]),
  reportDate: z.string().describe("ISO date YYYY-MM-DD if printed, else empty string"),
  labName: z.string().describe("Lab, clinic or hospital name if printed, else empty string"),
  biomarkers: z.array(RawBiomarkerSchema),
  medications: z.array(RawMedicationSchema),
  priorBiomarkers: z
    .array(RawBiomarkerSchema)
    .describe("Previous results printed on the same report (e.g. a 'previous' column). Empty if none"),
  priorDate: z.string().describe("ISO date of the previous results if printed, else empty string"),
});
export type RawDocument = z.infer<typeof RawDocumentSchema>;

// ---------- Reference data ----------

/** A band covers values below `max` (or up to and including it when `incl`). The last band has no max. */
export type Band = { status: Exclude<Status, "unverified">; max?: number; incl?: boolean };

export type RangeVariant = { sex?: Sex; ageMin?: number; ageMax?: number; bands: Band[] };

export type BiomarkerDef = {
  id: string;
  loinc: string;
  system: OrganSystem;
  label: L10n;
  aliases: string[]; // lower-case names seen on UAE reports
  siUnit: string;
  usUnit: string;
  /** SI value -> US value. Either a factor or a function for non-linear conversions. */
  toUS: number | ((si: number) => number);
  toSI: number | ((us: number) => number);
  /** Extra unit spellings accepted as SI or US (normalised, lower-case, no spaces). */
  siAliases: string[];
  usAliases: string[];
  /** Other accepted units with their own conversion to SI, e.g. HbA1c in mmol/mol. */
  extraUnits?: { aliases: string[]; toSI: (v: number) => number; label: string }[];
  /** Name-dependent conversion (unit and name are normalised). Return null to fall through. */
  customToSI?: (value: number, unit: string, name: string) => { si: number; label: string } | null;
  decimals: { SI: number; US: number };
  variants: RangeVariant[]; // first matching variant wins
  /** Values outside this SI range are physiologically implausible: flag for human review. */
  plausible: [number, number];
  /** Scale used to draw the gauge, in SI. */
  display: [number, number];
  /** For trends: does a fall mean "improving"? null = closer to the normal band is better. */
  lowerIsBetter?: boolean;
  source: string;
  about: L10n; // what this test measures, grade-6 language
};

// ---------- Engine output ----------

export type EvaluatedBiomarker = {
  def: BiomarkerDef;
  rawName: string;
  rawValue: number;
  rawUnit: string;
  si: number | null;
  us: number | null;
  status: Status;
  bands: Band[]; // the bands actually used (sex/age specific)
  gaugePercent: number | null;
  derived?: boolean; // calculated by the engine (e.g. eGFR), not printed on the report
  /** Child: judged against the lab's own printed range, not ShifaClear's adult ranges. */
  childRange?: boolean;
  prior?: { si: number; trend: "improving" | "worsening" | "stable" };
  /** The reference range printed by the lab, converted to SI and compared with ours. */
  labRange?: { text: string; loSI: number | null; hiSI: number | null; labSays: "low" | "normal" | "high"; agrees: boolean };
  note?: L10n;
};

export type UnmatchedBiomarker = { rawName: string; rawValue: number; rawUnit: string };

export type TimeSlot = "morning" | "afternoon" | "evening" | "bedtime";
export type FoodRule = "before_food" | "with_food" | "after_food" | "empty_stomach" | "any";

export type DrugClass =
  | "acei"
  | "arb"
  | "loop_diuretic"
  | "thiazide"
  | "k_sparing_diuretic"
  | "nsaid"
  | "paracetamol"
  | "metformin"
  | "dpp4"
  | "sulfonylurea"
  | "levothyroxine"
  | "calcium"
  | "iron"
  | "statin_cyp3a4"
  | "statin_other"
  | "macrolide_strong_cyp3a4"
  | "macrolide_other"
  | "antiplatelet"
  | "anticoagulant"
  | "ppi"
  | "beta_blocker"
  | "ccb"
  | "penicillin"
  | "vitamin_d"
  | "sglt2";

export type DrugDef = {
  generic: string;
  ingredients: string[]; // for duplicate detection, e.g. Janumet = sitagliptin + metformin
  classes: DrugClass[];
  brands: string[];
  purpose: L10n;
  /** Timing advice the engine applies when directions don't say otherwise. */
  defaultSlots?: TimeSlot[];
  defaultFood?: FoodRule;
};

export type EvaluatedMedication = {
  rawName: string;
  strength: string;
  directions: string;
  drug: DrugDef | null; // null = not in registry, shown but not checked
  slots: TimeSlot[];
  asNeeded: boolean;
  weekly: boolean;
  food: FoodRule;
  timesPerDay: number | null;
  tips: L10n[];
  /** Present only when the patient is fasting. */
  ramadan?: { slots: ("suhoor" | "iftar" | "night")[]; note?: L10n; doseReview: boolean };
};

export type Severity = "critical" | "major" | "moderate";
export type AlertCategory =
  | "panic_value"
  | "drug_interaction"
  | "duplicate_therapy"
  | "timing_conflict"
  | "renal_caution"
  | "sick_day"
  | "fasting"
  | "needs_review";

export type ClinicalAlert = {
  id: string;
  severity: Severity;
  category: AlertCategory;
  title: L10n;
  rationale: L10n;
  action: L10n;
  question: L10n; // suggested question for the doctor
  emergencyNumber?: "998";
  source: string;
  involves: string[]; // biomarker ids or medication names
};

export type AuditStep = {
  stage: "input" | "match" | "normalize" | "derive" | "range" | "trend" | "medication" | "rule" | "summary";
  text: string; // English: the audit trail is for clinicians and judges
  ok?: boolean;
};

export type RiskLevel = "routine" | "attention" | "urgent";

export type ClinicalReport = {
  context: PatientContext;
  reportDate?: string;
  labName?: string;
  biomarkers: EvaluatedBiomarker[];
  unmatched: UnmatchedBiomarker[];
  medications: EvaluatedMedication[];
  alerts: ClinicalAlert[];
  /** Medicines that are commonly paused on sick days (SADMANS). */
  sickDay: { med: EvaluatedMedication; letter: string; reason: L10n }[];
  risk: RiskLevel;
  audit: AuditStep[];
};
