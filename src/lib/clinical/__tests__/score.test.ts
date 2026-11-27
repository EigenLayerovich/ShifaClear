import { describe, expect, it } from "vitest";
import type { Extraction } from "@/lib/clinical/extraction";
import { scoreExtraction, type Truth } from "@/lib/eval/score";

const truth: Truth = {
  reportDate: "2026-11-25",
  biomarkers: [
    ["Potassium", 6.3, "mmol/L"],
    ["Creatinine", 212, "µmol/L"],
    ["Ferritin", 8, "ng/mL"],
  ],
  priorBiomarkers: [["Potassium", 4.6, "mmol/L"]],
  medications: [["Lasix", "40", "OD"]],
  skipped: ["Urine protein"],
};
const r = (name: string, value: number, unit: string, uncertain = false) => ({ name, value, unit, refRange: "", sourceText: "", uncertain });
const base: Extraction = {
  readable: true,
  problem: "",
  documentType: "mixed",
  reportDate: "2026-11-25",
  labName: "",
  patientAge: 0,
  patientSex: "unknown",
  biomarkers: [r("Potassium (K+)", 6.3, "mmol/L"), r("Creatinine", 212, "umol/L"), r("Ferritin", 8, "ng/mL")],
  priorDate: "",
  priorBiomarkers: [r("K", 4.6, "mmol/L")],
  medications: [{ name: "Lasix", strength: "40 mg", directions: "1 tab OD mane", sourceText: "", uncertain: false }],
  skipped: ["Urine protein: Negative"],
};

describe("extraction scorer", () => {
  it("scores a perfect extraction (name and unit spelling variants allowed)", () => {
    const s = scoreExtraction(truth, base);
    expect(s.values).toMatchObject({ total: 4, correct: 4 });
    expect(s.meds.correct).toBe(1);
    expect(s.skippedOk).toBe(1);
    expect(s.silentErrors).toHaveLength(0);
    expect(s.extra).toHaveLength(0);
  });
  it("separates silent errors from flagged ones, and counts invented values", () => {
    const s = scoreExtraction(truth, {
      ...base,
      biomarkers: [r("Potassium", 3.6, "mmol/L"), r("Creatinine", 21.2, "umol/L", true), r("Sodium", 140, "mmol/L")],
    });
    expect(s.silentErrors).toEqual(["result Potassium: got 3.6 mmol/L, expected 6.3 mmol/L"]);
    expect(s.flaggedErrors).toBe(1);
    expect(s.values.missed).toBe(1);
    expect(s.extra).toEqual(["result Sodium 140 mmol/L"]);
  });
});
