// What the AI is allowed to return when reading a report: a COPY of what is printed.
// No interpretation, no conversion, no status. The engine does all of that afterwards,
// and only after the user has confirmed the values.
import { z } from "zod";
import type { PatientContext, RawDocument } from "./types";

const ExtractedResult = z.object({
  name: z.string().describe("Test name exactly as printed"),
  value: z.number().describe("The RESULT number exactly as printed (decimal comma -> dot). Never the reference range"),
  unit: z.string().describe("Unit exactly as printed; empty string if none. Do not convert"),
  refRange: z.string().describe("Reference range exactly as printed for this test, e.g. '3.5 - 5.1' or '< 5.2'; empty if none"),
  sourceText: z.string().describe("The exact line of text the value was read from"),
  uncertain: z.boolean().describe("true if blurry, handwritten, partly hidden, or the unit/column is unclear"),
});

const ExtractedMedication = z.object({
  name: z.string().describe("Brand or generic name exactly as written"),
  strength: z.string().describe("Strength as written, e.g. '500 mg'; empty if none"),
  directions: z.string().describe("Directions as written, keep abbreviations like OD, BD, TDS, PC, AC, HS, PRN"),
  sourceText: z.string().describe("The exact line of text this was read from"),
  uncertain: z.boolean().describe("true if hard to read or handwritten"),
});

export const ExtractionSchema = z.object({
  readable: z.boolean().describe("false if this is not a lab report or prescription, or is too blurry/cropped to read"),
  problem: z.string().describe("If readable is false: a short, kind explanation for the user. Otherwise empty"),
  documentType: z.enum(["lab_report", "prescription", "mixed"]),
  reportDate: z.string().describe("Report/collection date as YYYY-MM-DD if printed, else empty"),
  labName: z.string().describe("Lab, clinic or hospital name if printed, else empty"),
  patientAge: z
    .number()
    .describe("Patient age in whole years if printed (or from date of birth and report date); 0 for babies under 1 year; -1 if not printed"),
  patientSex: z.enum(["male", "female", "unknown"]),
  biomarkers: z.array(ExtractedResult).describe("Current results"),
  priorDate: z.string().describe("Date of previous results as YYYY-MM-DD if printed, else empty"),
  priorBiomarkers: z.array(ExtractedResult).describe("Previous results if the report prints a previous/prior column; else empty"),
  medications: z.array(ExtractedMedication),
  skipped: z
    .array(z.string())
    .describe("Results that are not a single plain number, copied as text, e.g. 'Urine protein: Negative', 'eGFR: >90'"),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

export const EXTRACTION_SYSTEM = `You copy values from UAE lab reports and prescriptions into a form. Accuracy matters more than anything: a misread number could hurt a patient.

Rules:
- Copy each result's name, number and unit EXACTLY as printed. Do not convert units, round, correct, calculate or interpret anything.
- Take the number from the RESULT column only. Never use the reference-range column as a result; copy the printed range into refRange instead.
- Decimal commas become dots (5,4 -> 5.4). Ignore H / L / * / arrows next to results.
- If the report has a previous or prior result column, put those values in priorBiomarkers (same rules) and the date in priorDate.
- If a result is not one plain number (Negative, Positive, Trace, "<0.1", ">90", ranges, text), do NOT put it in biomarkers; copy it into skipped.
- Medicines: copy name, strength and directions exactly as written, keeping abbreviations (OD, BD, TDS, QID, HS, AC, PC, PRN). Do not expand or translate them.
- Set uncertain=true whenever a value is blurry, handwritten, partly hidden, or you are unsure which unit or column it belongs to.
- sourceText is the exact line you read, so a person can check it.
- Never add tests or medicines that are not printed. An empty list is better than a guess.
- Patient age and sex only if printed (age -1 if not printed). If only the date of birth is printed, give the age in whole years on the report date (0 for babies under 1 year).
- Reports may be in English, Arabic or both. Copy names in English when both are printed.
- If the image is not a lab report or prescription, or is unreadable, set readable=false and explain in problem.`;

/** Per-row info the confirm screen uses to highlight what needs a careful look. */
export type RowMeta = { uncertain: boolean; sourceText: string };

export function extractionToDocument(x: Extraction): {
  doc: RawDocument;
  labMeta: RowMeta[];
  medMeta: RowMeta[];
  context: Partial<PatientContext>;
} {
  const strip = ({ name, value, unit, refRange }: Extraction["biomarkers"][number]) => ({ name, value, unit, refRange });
  return {
    doc: {
      documentType: x.documentType,
      reportDate: x.reportDate,
      labName: x.labName,
      biomarkers: x.biomarkers.map(strip),
      priorBiomarkers: x.priorBiomarkers.map(strip),
      priorDate: x.priorDate,
      medications: x.medications.map(({ name, strength, directions }) => ({ name, strength, directions })),
    },
    labMeta: x.biomarkers.map(({ uncertain, sourceText }) => ({ uncertain, sourceText })),
    medMeta: x.medications.map(({ uncertain, sourceText }) => ({ uncertain, sourceText })),
    context: {
      ...(x.patientAge >= 0 && x.patientAge <= 110 ? { age: Math.floor(x.patientAge) } : {}),
      ...(x.patientSex !== "unknown" ? { sex: x.patientSex } : {}),
    },
  };
}
