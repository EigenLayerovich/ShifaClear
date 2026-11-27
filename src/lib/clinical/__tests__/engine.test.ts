import { describe, expect, it } from "vitest";
import { BIOMARKER_BY_ID, BIOMARKERS } from "../biomarkers";
import { evaluateDocument } from "../engine";
import { ckdEpi2021, formatValue, matchBiomarker, matchBiomarkerWithUnit, normName, parseRefRange, toSI } from "../evaluate";
import { evaluateMedication, matchDrug, parseDirections } from "../medications";
import type { PatientContext, RawDocument } from "../types";
import { DEMO_CASES } from "@/lib/demo/cases";
import { buildIcs, DEFAULT_TIMES } from "@/lib/ics";
import { docFor, type Profile } from "@/lib/family";

const def = (id: string) => BIOMARKER_BY_ID.get(id)!;
const male: PatientContext = { age: 50, sex: "male" };
const female: PatientContext = { age: 50, sex: "female" };
const doc = (p: Partial<RawDocument>): RawDocument => ({
  documentType: "mixed",
  reportDate: "",
  labName: "",
  biomarkers: [],
  medications: [],
  priorBiomarkers: [],
  priorDate: "",
  ...p,
});
const ids = (d: RawDocument, ctx = male) => evaluateDocument(d, ctx).alerts.map((a) => a.id);

describe("unit conversion", () => {
  it.each([
    ["glucose_fasting", 100, "mg/dL", 5.55],
    ["ldl", 160, "mg/dL", 4.14],
    ["creatinine", 1.2, "mg/dL", 106.1],
    ["vitamin_d", 20, "ng/mL", 49.9],
    ["hemoglobin", 12.5, "g/dL", 125],
    ["triglycerides", 150, "mg/dL", 1.69],
    ["calcium", 10, "mg/dL", 2.5],
    ["bilirubin", 1, "mg/dL", 17.1],
  ])("%s %d %s → %d SI", (id, v, unit, si) => {
    const r = toSI(def(id), v, unit);
    expect(r.si).not.toBeNull();
    expect(r.si!).toBeCloseTo(si, 1);
  });

  it("accepts unit spelling variants", () => {
    expect(toSI(def("creatinine"), 90, "umol/l").si).toBe(90);
    expect(toSI(def("creatinine"), 90, "μmol/L").si).toBe(90);
    expect(toSI(def("platelets"), 250, "x10^9/L").si).toBe(250);
    expect(toSI(def("platelets"), 250, "K/uL").si).toBe(250);
  });

  it("converts HbA1c IFCC mmol/mol to NGSP %", () => {
    expect(toSI(def("hba1c"), 53, "mmol/mol").si!).toBeCloseTo(7.0, 1);
  });

  it("distinguishes BUN from urea in mg/dL by name", () => {
    expect(toSI(def("urea"), 28, "mg/dL", "BUN").si!).toBeCloseTo(10.0, 1);
    expect(toSI(def("urea"), 60, "mg/dL", "Urea").si!).toBeCloseTo(10.0, 1);
  });

  it("never guesses an unknown unit", () => {
    expect(toSI(def("glucose_fasting"), 5, "g/L").si).toBeNull();
  });

  it("formats in the selected system", () => {
    expect(formatValue(def("glucose_fasting"), 7.6, "US")).toBe("137");
    expect(formatValue(def("creatinine"), 106.08, "US")).toBe("1.20");
  });
});

describe("name matching", () => {
  it.each([
    ["FBS", "glucose_fasting"],
    ["Glucose (Fasting)", "glucose_fasting"],
    ["Glucose", "glucose_random"],
    ["Hgb", "hemoglobin"],
    ["25-OH Vit D", "vitamin_d"],
    ["LDL-C (calculated)", "ldl"],
    ["Potassium, Serum", "potassium"],
    ["K+", "potassium"],
    ["Potassium (K+)", "potassium"],
    ["Sodium (Na+)", "sodium"],
    ["ALT (SGPT)", "alt"],
  ])("%s → %s", (name, id) => expect(matchBiomarker(name)?.id).toBe(id));

  it("returns null for unknown tests", () => expect(matchBiomarker("Troponin I")).toBeNull());
});

describe("reference ranges", () => {
  it("hemoglobin 12.5 g/dL is normal for a woman, low for a man", () => {
    const d = doc({ biomarkers: [{ name: "Hb", value: 12.5, unit: "g/dL" }] });
    expect(evaluateDocument(d, female).biomarkers[0].status).toBe("normal");
    expect(evaluateDocument(d, male).biomarkers[0].status).toBe("low");
  });

  it("HbA1c bands follow ADA cut-offs", () => {
    const s = (v: number) => evaluateDocument(doc({ biomarkers: [{ name: "HbA1c", value: v, unit: "%" }] }), male).biomarkers[0].status;
    expect(s(5.6)).toBe("normal");
    expect(s(5.7)).toBe("borderline_high");
    expect(s(6.4)).toBe("borderline_high");
    expect(s(6.5)).toBe("high");
  });

  it("flags implausible values instead of interpreting them", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Potassium", value: 63, unit: "mmol/L" }] }), male);
    expect(r.biomarkers[0].status).toBe("unverified");
    expect(r.alerts.map((a) => a.id)).toContain("needs_review");
    expect(r.alerts.some((a) => a.category === "panic_value")).toBe(false);
  });
});

describe("panic values", () => {
  it("K+ 6.3 → critical alert with 998", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Potassium", value: 6.3, unit: "mmol/L" }] }), male);
    const a = r.alerts.find((x) => x.id === "panic_potassium");
    expect(a?.severity).toBe("critical");
    expect(a?.emergencyNumber).toBe("998");
    expect(r.risk).toBe("urgent");
  });

  it("glucose 2.6 mmol/L → critical", () => {
    expect(ids(doc({ biomarkers: [{ name: "FBS", value: 2.6, unit: "mmol/L" }] }))).toContain("panic_glucose_fasting");
  });

  it("glucose 47 mg/dL (2.6 mmol/L) → critical after conversion", () => {
    expect(ids(doc({ biomarkers: [{ name: "Glucose", value: 47, unit: "mg/dL" }] }))).toContain("panic_glucose_random");
  });

  it("K+ 5.9 is high but not critical", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "K", value: 5.9, unit: "mmol/L" }] }), male);
    expect(r.biomarkers[0].status).toBe("high");
    expect(r.risk).not.toBe("urgent");
  });
});

describe("eGFR (CKD-EPI 2021)", () => {
  it("matches published reference values", () => {
    // 50-year-old man, creatinine 1.0 mg/dL → ~92; 50-year-old woman, 0.7 mg/dL → ~105
    expect(ckdEpi2021(88.4, 50, "male")).toBeCloseTo(92, 0);
    expect(ckdEpi2021(61.88, 50, "female")).toBeCloseTo(105, 0);
  });

  it("is rounded like a lab report, so screen and rules agree (29.8 → 30 is not <30)", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Creatinine", value: 212, unit: "µmol/L" }], medications: [{ name: "Brufen", strength: "", directions: "TDS" }] }), { age: 62, sex: "male" });
    expect(r.biomarkers.find((b) => b.def.id === "egfr")!.si).toBe(30);
    expect(r.alerts.find((a) => a.id === "nsaid_low_egfr")?.severity).toBe("moderate");
  });

  it("is derived when not printed", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Creatinine", value: 115, unit: "µmol/L" }] }), { age: 71, sex: "female" });
    const e = r.biomarkers.find((b) => b.def.id === "egfr")!;
    expect(e.derived).toBe(true);
    expect(e.si!).toBeGreaterThan(40);
    expect(e.si!).toBeLessThan(46);
  });
});

describe("medications", () => {
  it.each([
    ["Glucophage XR 500mg", "metformin"],
    ["Janumet", "sitagliptin + metformin"],
    ["Calcium-D3", "calcium carbonate + vitamin D3"],
    ["ADOL 500", "paracetamol"],
    ["Voltaren", "diclofenac"],
  ])("%s → %s", (name, generic) => expect(matchDrug(name)?.generic).toBe(generic));

  it("parses shorthand into slots", () => {
    expect(parseDirections("1 tab BD PC", null)).toMatchObject({ times: 2, slots: ["morning", "evening"], food: "after_food" });
    expect(parseDirections("TDS", null).slots).toEqual(["morning", "afternoon", "evening"]);
    expect(parseDirections("QID", null).slots).toHaveLength(4);
    expect(parseDirections("1 tab HS", null).slots).toEqual(["bedtime"]);
    expect(parseDirections("q8h", null).times).toBe(3);
    expect(parseDirections("PRN for pain", null).asNeeded).toBe(true);
  });

  it("puts a twice-daily diuretic in morning and afternoon, not evening", () => {
    expect(evaluateMedication({ name: "Lasix", strength: "40 mg", directions: "BD" }).slots).toEqual(["morning", "afternoon"]);
  });

  it("forces levothyroxine onto an empty stomach", () => {
    expect(evaluateMedication({ name: "Euthyrox", strength: "", directions: "OD AC" }).food).toBe("empty_stomach");
  });

  it("does not show a weekly dose as daily", () => {
    const m = evaluateMedication({ name: "Vitamin D3 50000", strength: "", directions: "once weekly" });
    expect(m.weekly).toBe(true);
    expect(m.tips.some((t) => t.en.includes("WEEK"))).toBe(true);
  });
});

describe("interaction rules", () => {
  const rx = (...names: string[]) => names.map((name) => ({ name, strength: "", directions: "OD" }));

  it("triple whammy: ARB + loop diuretic + NSAID", () => {
    expect(ids(doc({ medications: rx("Cozaar", "Lasix", "Voltaren") }))).toContain("triple_whammy");
  });
  it("ARB + NSAID without diuretic is moderate, not triple whammy", () => {
    const a = ids(doc({ medications: rx("Cozaar", "Brufen") }));
    expect(a).toContain("raas_nsaid");
    expect(a).not.toContain("triple_whammy");
  });
  it("levothyroxine + calcium timing", () => {
    expect(ids(doc({ medications: rx("Euthyrox", "Calcium-D3") }))).toContain("levothyroxine_absorption");
  });
  it("simvastatin + clarithromycin is major, atorvastatin moderate", () => {
    const sev = (s: string) => evaluateDocument(doc({ medications: rx(s, "Klacid") }), male).alerts.find((a) => a.id === "statin_macrolide")?.severity;
    expect(sev("Zocor")).toBe("major");
    expect(sev("Lipitor")).toBe("moderate");
  });
  it("blood thinner + NSAID", () => {
    expect(ids(doc({ medications: rx("Eliquis", "Brufen") }))).toContain("antithrombotic_nsaid");
  });
  it("duplicate NSAIDs and duplicate ingredient", () => {
    expect(ids(doc({ medications: rx("Voltaren", "Brufen") }))).toContain("dup_class_nsaid");
    expect(ids(doc({ medications: rx("Panadol", "Adol") }))).toContain("dup_ingredient_paracetamol");
    expect(ids(doc({ medications: rx("Janumet", "Glucophage") }))).toContain("dup_ingredient_metformin");
  });
  it("dual RAAS blockade", () => {
    expect(ids(doc({ medications: rx("Tritace", "Cozaar") }))).toContain("dual_raas");
  });
  it("metformin + low eGFR (cross-domain)", () => {
    const d = (cr: number) => doc({ biomarkers: [{ name: "Creatinine", value: cr, unit: "µmol/L" }], medications: rx("Glucophage") });
    const female71 = { age: 71, sex: "female" } as const;
    expect(evaluateDocument(d(115), female71).alerts.find((a) => a.id === "metformin_egfr")?.severity).toBe("moderate");
    expect(evaluateDocument(d(200), female71).alerts.find((a) => a.id === "metformin_egfr")?.severity).toBe("major");
    expect(evaluateDocument(d(60), female71).alerts.find((a) => a.id === "metformin_egfr")).toBeUndefined();
  });
  it("unknown medicine is shown but not checked", () => {
    const r = evaluateDocument(doc({ medications: rx("Zyxoflam") }), male);
    expect(r.medications[0].drug).toBeNull();
    expect(r.audit.some((s) => s.text.includes("NOT checked"))).toBe(true);
  });
});

describe("demo cases", () => {
  const run = (id: string) => {
    const c = DEMO_CASES.find((x) => x.id === id)!;
    return evaluateDocument(c.doc, c.context);
  };

  it("case 1: improving HbA1c trend, vitamin D deficiency, converted glucose", () => {
    const r = run("cardiometabolic");
    const a1c = r.biomarkers.find((b) => b.def.id === "hba1c")!;
    expect(a1c.prior?.trend).toBe("improving");
    expect(r.biomarkers.find((b) => b.def.id === "vitamin_d")!.status).toBe("low");
    expect(r.biomarkers.find((b) => b.def.id === "glucose_fasting")!.si!).toBeCloseTo(7.6, 1);
    expect(r.biomarkers.find((b) => b.def.id === "ldl")!.note).toBeDefined();
    expect(r.risk).toBe("attention");
  });

  it("case 2: triple whammy + levothyroxine/calcium + metformin dose review", () => {
    const a = run("polypharmacy").alerts.map((x) => x.id);
    expect(a).toEqual(expect.arrayContaining(["triple_whammy", "levothyroxine_absorption", "metformin_egfr"]));
  });

  it("case 3: critical potassium, acute creatinine rise, urgent", () => {
    const r = run("critical");
    const a = r.alerts.map((x) => x.id);
    expect(a[0]).toBe("panic_potassium");
    expect(a).toEqual(expect.arrayContaining(["acute_creatinine_rise", "triple_whammy", "drug_hyperkalemia"]));
    expect(r.risk).toBe("urgent");
  });

  it("case 4 (child): judged with the lab's age ranges, not adult ones", () => {
    const c = DEMO_CASES.find((x) => x.id === "child")!;
    const kid = evaluateDocument(c.doc, c.context);
    const st = (r: typeof kid, id: string) => r.biomarkers.find((b) => b.def.id === id)!.status;
    expect(kid.unmatched).toEqual([]);
    expect(kid.biomarkers.every((b) => b.childRange)).toBe(true);
    for (const id of ["hemoglobin", "hematocrit", "mcv", "mch", "ferritin"]) expect(st(kid, id)).toBe("low");
    expect(st(kid, "rdw")).toBe("high");
    expect(kid.biomarkers.some((b) => b.def.id === "egfr")).toBe(false);
    expect(kid.risk).toBe("attention");
    // The same values on adult ranges would wrongly flag these as high:
    const adult = evaluateDocument(c.doc, { age: 30, sex: "female" });
    for (const id of ["platelets", "lymphocytes", "alp", "phosphate"]) {
      expect(st(kid, id)).toBe("normal");
      expect(st(adult, id)).toBe("high");
    }
  });

  it("is deterministic", () => {
    expect(JSON.stringify(run("critical"))).toBe(JSON.stringify(run("critical")));
  });
});

describe("sick-day medicines (SADMANS)", () => {
  const rx = (...names: string[]) => names.map((name) => ({ name, strength: "", directions: "OD" }));
  it("lists only SADMANS medicines, with their letter", () => {
    const r = evaluateDocument(doc({ medications: rx("Tritace", "Lasix", "Glucophage", "Lipitor", "Jardiance", "Amaryl", "Brufen") }), male);
    expect(r.sickDay.map((i) => `${i.med.rawName}:${i.letter}`)).toEqual([
      "Tritace:A", "Lasix:D", "Glucophage:M", "Jardiance:S", "Amaryl:S", "Brufen:N",
    ]);
  });
  it("raises an alert only when the patient is unwell", () => {
    const d = doc({ medications: rx("Cozaar") });
    expect(ids(d)).not.toContain("sick_day");
    expect(evaluateDocument(d, { ...male, sickDay: true }).alerts.map((a) => a.id)).toContain("sick_day");
  });
  it("no medicines → no alert even when unwell", () => {
    expect(evaluateDocument(doc({ medications: rx("Lipitor") }), { ...male, sickDay: true }).alerts).toHaveLength(0);
  });
});

describe("Ramadan mode (IDF-DAR 2021)", () => {
  const fast = { ...male, ramadan: true };
  const med = (name: string, directions: string) => ({ name, strength: "", directions });
  const plan = (name: string, directions: string) =>
    evaluateDocument(doc({ medications: [med(name, directions)] }), fast).medications[0].ramadan!;

  it("moves medicines to suhoor / iftar / night", () => {
    expect(plan("Glucophage", "BD with meals").slots).toEqual(["iftar", "suhoor"]);
    expect(plan("Euthyrox", "OD before breakfast").slots).toEqual(["suhoor"]);
    expect(plan("Lasix", "OD mane").slots).toEqual(["iftar"]);
    expect(plan("Lipitor", "OD at night").slots).toEqual(["night"]);
    expect(plan("Concor", "OD").slots).toEqual(["iftar"]);
  });
  it("flags sulfonylureas and 3x-daily metformin for dose review", () => {
    expect(plan("Amaryl", "OD").doseReview).toBe(true);
    expect(plan("Glucophage", "TDS").doseReview).toBe(true);
    expect(plan("Glucophage", "BD").doseReview).toBe(false);
  });
  it("adds fasting alerts", () => {
    const a = evaluateDocument(doc({ medications: [med("Amaryl", "OD"), med("Jardiance", "OD"), med("Augmentin", "TDS")] }), fast).alerts.map((x) => x.id);
    expect(a).toEqual(expect.arrayContaining(["fasting_sulfonylurea", "fasting_dehydration", "fasting_break_rules", "fasting_frequent_doses"]));
  });
  it("warns before fasting with eGFR < 30", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Creatinine", value: 300, unit: "µmol/L" }] }), fast);
    expect(r.alerts.map((x) => x.id)).toContain("fasting_kidney");
  });
  it("keeps calcium away from levothyroxine at suhoor", () => {
    const r = evaluateDocument(doc({ medications: [med("Euthyrox", "OD before breakfast"), med("Calcium-D3", "BD with meals")] }), fast);
    const ca = r.medications.find((m) => m.rawName === "Calcium-D3")!.ramadan!;
    expect(ca.slots).toEqual(["iftar", "night"]);
    expect(ca.slots).not.toContain("suhoor");
  });
  it("does nothing when not fasting", () => {
    const r = evaluateDocument(doc({ medications: [med("Amaryl", "OD")] }), male);
    expect(r.medications[0].ramadan).toBeUndefined();
    expect(r.alerts.some((x) => x.category === "fasting")).toBe(false);
  });
});

describe("lab's own reference range", () => {
  it.each([
    ["3.5 - 5.1", 3.5, 5.1],
    ["3,5–5,1", 3.5, 5.1],
    ["62 to 106", 62, 106],
    ["< 5.2", null, 5.2],
    ["≤ 40", null, 40],
    ["Up to 41", null, 41],
    ["> 1.0", 1.0, null],
    [">= 60", 60, null],
  ])("parses %s", (text, lo, hi) => expect(parseRefRange(text)).toEqual({ lo, hi }));

  it("returns null for text it can't read", () => expect(parseRefRange("see comment")).toBeNull());

  it("converts the lab range with the value's unit and reports disagreement", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "ALT", value: 52, unit: "U/L", refRange: "0 - 55" }] }), male);
    expect(r.biomarkers[0].status).toBe("high");
    expect(r.biomarkers[0].labRange).toMatchObject({ labSays: "normal", agrees: false });
  });

  it("agrees when both say abnormal, after unit conversion", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Vitamin D", value: 12.4, unit: "ng/mL", refRange: "30 - 100" }] }), male);
    expect(r.biomarkers[0].labRange).toMatchObject({ labSays: "low", agrees: true });
    expect(r.biomarkers[0].labRange!.loSI!).toBeCloseTo(74.9, 0);
  });
});

describe("calendar export (.ics)", () => {
  const labels = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", bedtime: "Bedtime", suhoor: "Suhoor", iftar: "Iftar", night: "Night" };
  const c = DEMO_CASES.find((x) => x.id === "cardiometabolic")!;
  const opts = (fasting: boolean) => ({ fasting, times: DEFAULT_TIMES, start: new Date(2026, 11, 1), labels, title: "Test", lang: "en" as const });

  it("creates one daily event per slot and a weekly event for weekly doses", () => {
    const r = evaluateDocument(c.doc, c.context);
    const { ics, events } = buildIcs(r.medications, opts(false));
    // morning (Glucophage), evening (Glucophage), bedtime (Lipitor), weekly morning (Vitamin D)
    expect(events).toBe(4);
    expect(ics).toContain("RRULE:FREQ=WEEKLY");
    expect(ics).toContain("DTSTART:20261201T080000");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });

  it("uses Ramadan slots and a 30-day series when fasting", () => {
    const r = evaluateDocument(c.doc, { ...c.context, ramadan: true });
    const { ics } = buildIcs(r.medications, opts(true));
    expect(ics).toContain("COUNT=30");
    expect(ics).toContain("Iftar");
    expect(ics).not.toContain("Morning");
  });
});

describe("family history", () => {
  const report = (id: string, date: string, k: number, prior: RawDocument["priorBiomarkers"] = []) => ({
    id,
    savedAt: 0,
    doc: doc({ reportDate: date, biomarkers: [{ name: "Potassium", value: k, unit: "mmol/L" }], priorBiomarkers: prior }),
  });
  const p: Profile = {
    id: "p1",
    name: "Mum",
    relation: "mother",
    context: { age: 70, sex: "female" },
    reports: [report("old", "2026-05-01", 4.2), report("new", "2026-11-01", 5.6)],
  };

  it("uses the previous saved report as the comparison", () => {
    const r = docFor(p, "new")!;
    expect(r.comparedWith).toBe("2026-05-01");
    const evaluated = evaluateDocument(r.doc, p.context);
    expect(evaluated.biomarkers[0].prior?.si).toBe(4.2);
    expect(evaluated.biomarkers[0].prior?.trend).toBe("worsening");
  });
  it("the oldest report has nothing to compare with", () => {
    expect(docFor(p, "old")!.comparedWith).toBeUndefined();
  });
  it("keeps a printed previous column instead of overriding it", () => {
    const q = { ...p, reports: [report("old", "2026-05-01", 4.2), report("new", "2026-11-01", 5.6, [{ name: "K", value: 5.0, unit: "mmol/L" }])] };
    expect(docFor(q, "new")!.comparedWith).toBeUndefined();
  });
});

describe("extended panel: full blood count, iron, chemistry", () => {
  it("every alias points to exactly one test", () => {
    const seen = new Map<string, string>();
    for (const b of BIOMARKERS)
      for (const a of b.aliases) {
        const k = normName(a);
        expect(seen.get(k) ?? b.id, `alias "${a}" used by ${seen.get(k)} and ${b.id}`).toBe(b.id);
        seen.set(k, b.id);
      }
  });

  it.each([
    ["RBC", "10^12/L", "rbc"],
    ["HEMATOCRIT", "%", "hematocrit"],
    ["MCV", "fL", "mcv"],
    ["MCH", "pg", "mch"],
    ["MCHC", "g/dL", "mchc"],
    ["RDW", "%", "rdw"],
    ["Neutrophils", "10^9/L", "neutrophils"],
    ["Neutrophils %", "%", "neutrophils_pct"],
    ["Neutrophils", "%", "neutrophils_pct"],
    ["Lymphocytes", "10^9/L", "lymphocytes"],
    ["Lymphocytes %", "%", "lymphocytes_pct"],
    ["Monocytes %", "%", "monocytes_pct"],
    ["Eosinophils", "10^9/L", "eosinophils"],
    ["Basophils %", "%", "basophils_pct"],
    ["Ferritin", "ng/mL", "ferritin"],
    ["Vitamin B12", "pg/mL", "vitamin_b12"],
    ["CRP", "mg/L", "crp"],
    ["Free T4", "pmol/L", "free_t4"],
  ])("%s (%s) → %s", (name, unit, id) => expect(matchBiomarkerWithUnit(name, unit)?.id).toBe(id));

  it.each([
    ["hematocrit", 35.1, "%", 0.351],
    ["mchc", 33.6, "g/dL", 336],
    ["rbc", 4.5, "10^12/L", 4.5],
    ["rbc", 4.5, "10^6/uL", 4.5],
    ["ferritin", 20, "ng/mL", 20],
    ["iron", 56, "µg/dL", 10.03],
    ["vitamin_b12", 271, "pg/mL", 200],
    ["uric_acid", 6, "mg/dL", 356.9],
    ["free_t4", 1.2, "ng/dL", 15.44],
  ])("%s %d %s → %d SI", (id, v, unit, si) => expect(toSI(def(id), v, unit).si!).toBeCloseTo(si, 1));

  it("a whole adult blood count is recognised (nothing left unmatched)", () => {
    const names: [string, number, string][] = [
      ["RBC", 4.6, "10^12/L"], ["Hemoglobin", 13.1, "g/dL"], ["Hematocrit", 39.5, "%"], ["MCV", 86, "fL"],
      ["MCH", 28.5, "pg"], ["MCHC", 33.2, "g/dL"], ["RDW", 13.1, "%"], ["WBC", 6.2, "10^9/L"], ["Platelets", 250, "10^9/L"],
      ["Neutrophils", 3.4, "10^9/L"], ["Lymphocytes", 2.1, "10^9/L"], ["Monocytes", 0.5, "10^9/L"], ["Eosinophils", 0.15, "10^9/L"],
      ["Basophils", 0.03, "10^9/L"], ["Neutrophils %", 55, "%"], ["Lymphocytes %", 34, "%"], ["Monocytes %", 8, "%"],
      ["Eosinophils %", 2.4, "%"], ["Basophils %", 0.5, "%"],
    ];
    const r = evaluateDocument(doc({ biomarkers: names.map(([name, value, unit]) => ({ name, value, unit })) }), female);
    expect(r.unmatched).toEqual([]);
    expect(r.biomarkers.filter((b) => b.status !== "normal").map((b) => b.def.id)).toEqual([]);
  });

  it("severe neutropenia is a critical value", () => {
    expect(ids(doc({ biomarkers: [{ name: "ANC", value: 0.3, unit: "10^9/L" }] }))).toContain("panic_neutrophils");
  });
});

describe("children (<18): lab's own range, never adult ranges", () => {
  const child = { age: 2, sex: "female" } as const;
  const hb = (value: number, refRange?: string) => doc({ biomarkers: [{ name: "Hemoglobin", value, unit: "g/dL", ...(refRange ? { refRange } : {}) }] });

  it("uses the printed child range (11.5 g/dL is normal for a toddler, low for an adult woman)", () => {
    const kid = evaluateDocument(hb(11.5, "10.5 - 13.5"), child).biomarkers[0];
    expect(kid.status).toBe("normal");
    expect(kid.childRange).toBe(true);
    expect(evaluateDocument(hb(11.5, "10.5 - 13.5"), female).biomarkers[0].status).toBe("low");
  });

  it("flags low and high against the printed range, after unit conversion", () => {
    expect(evaluateDocument(hb(9.8, "10.5 - 13.5"), child).biomarkers[0].status).toBe("low");
    expect(evaluateDocument(doc({ biomarkers: [{ name: "Hb", value: 98, unit: "g/L", refRange: "105 - 135" }] }), child).biomarkers[0].status).toBe("low");
  });

  it("without a printed range: shown, not judged, and no 'reading error' alert", () => {
    const r = evaluateDocument(hb(11.5), child);
    expect(r.biomarkers[0].status).toBe("unverified");
    expect(r.alerts).toHaveLength(0);
  });

  it("child critical values still apply", () => {
    const r = evaluateDocument(hb(6.2, "10.5 - 13.5"), child);
    expect(r.biomarkers[0].status).toBe("critical_low");
    expect(r.risk).toBe("urgent");
  });

  it("no adult eGFR for children", () => {
    const r = evaluateDocument(doc({ biomarkers: [{ name: "Creatinine", value: 30, unit: "µmol/L", refRange: "15 - 37" }] }), child);
    expect(r.biomarkers.some((b) => b.def.id === "egfr")).toBe(false);
  });
});
