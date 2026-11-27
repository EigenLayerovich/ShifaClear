// Orchestrates the deterministic pipeline: raw document -> verified clinical report.
import { BIOMARKER_BY_ID } from "./biomarkers";
import { ckdEpi2021, compareLabRange, evaluateBiomarker, gaugePercent, matchBiomarkerWithUnit, round, statusFor, toSI, trendOf, bandsFor } from "./evaluate";
import { evaluateMedication } from "./medications";
import { panicAlerts, runRules } from "./rules";
import { SICK_DAY_SOURCE, sickDayAlert, sickDayMedicines } from "./sickday";
import { ramadanAlerts, ramadanPlan, separateFromLevothyroxine } from "./ramadan";
import type {
  AuditStep,
  ClinicalAlert,
  ClinicalReport,
  EvaluatedBiomarker,
  PatientContext,
  RawDocument,
  RiskLevel,
  UnmatchedBiomarker,
} from "./types";

const SEVERITY_ORDER = { critical: 0, major: 1, moderate: 2 } as const;

function daysBetween(a?: string, b?: string): number | null {
  if (!a || !b) return null;
  const d = (Date.parse(a) - Date.parse(b)) / 86_400_000;
  return Number.isFinite(d) ? Math.round(d) : null;
}

export function evaluateDocument(doc: RawDocument, ctx: PatientContext): ClinicalReport {
  const audit: AuditStep[] = [];
  audit.push({
    stage: "input",
    text: `Input: ${doc.biomarkers.length} results, ${doc.medications.length} medicines, ${doc.priorBiomarkers.length} prior results. Patient: ${ctx.sex}, ${ctx.age} y${ctx.sickDay ? ", unwell today" : ""}${ctx.ramadan ? ", fasting (Ramadan)" : ""}. No AI model is used in any step below.`,
  });

  // 1. Match and evaluate each printed result
  const biomarkers: EvaluatedBiomarker[] = [];
  const unmatched: UnmatchedBiomarker[] = [];
  if (ctx.age < 18)
    audit.push({
      stage: "input",
      text: "Child (<18 y): adult reference ranges are NOT used. Each result is judged against the lab's own printed range; results without one are shown but not judged.",
    });
  for (const raw of doc.biomarkers) {
    const def = matchBiomarkerWithUnit(raw.name, raw.unit);
    if (!def) {
      unmatched.push({ rawName: raw.name, rawValue: raw.value, rawUnit: raw.unit });
      audit.push({ stage: "match", text: `"${raw.name}" not recognised → shown to the user but not interpreted`, ok: false });
      continue;
    }
    if (biomarkers.some((b) => b.def.id === def.id)) {
      audit.push({ stage: "match", text: `"${raw.name}" duplicates ${def.label.en} → second value ignored`, ok: false });
      continue;
    }
    audit.push({ stage: "match", text: `"${raw.name}" → ${def.label.en} (LOINC ${def.loinc})` });
    const evaluated = evaluateBiomarker(def, raw, ctx, audit);
    if (raw.refRange?.trim() && !evaluated.childRange) evaluated.labRange = compareLabRange(evaluated, raw.refRange, raw.name, audit);
    biomarkers.push(evaluated);
  }

  // 2. Derive eGFR from creatinine when the report doesn't print it
  const cr = biomarkers.find((b) => b.def.id === "creatinine" && b.si !== null);
  const printedEgfr = biomarkers.find((b) => b.def.id === "egfr");
  if (cr && cr.si !== null && ctx.age < 18) {
    audit.push({ stage: "derive", text: "eGFR not calculated: CKD-EPI 2021 is only valid for adults (children need a height-based formula)." });
  } else if (cr && cr.si !== null) {
    // Labs report eGFR as a whole number; round before any rule uses it so the
    // number on screen and the threshold check always agree.
    const egfr = Math.round(ckdEpi2021(cr.si, ctx.age, ctx.sex));
    if (printedEgfr) {
      audit.push({
        stage: "derive",
        text: `eGFR printed on report (${printedEgfr.rawValue}); CKD-EPI 2021 cross-check gives ${Math.round(egfr)}. Printed value used.`,
      });
    } else {
      const def = BIOMARKER_BY_ID.get("egfr")!;
      const bands = bandsFor(def, ctx);
      const status = statusFor(bands, egfr);
      audit.push({
        stage: "derive",
        text: `eGFR not printed → calculated with CKD-EPI 2021 (race-free) from creatinine ${Math.round(cr.si)} µmol/L, age ${ctx.age}, ${ctx.sex}: ${egfr} mL/min/1.73m² (rounded) → ${status.toUpperCase()}`,
      });
      biomarkers.push({
        def,
        rawName: "eGFR (calculated)",
        rawValue: egfr,
        rawUnit: def.siUnit,
        si: egfr,
        us: egfr,
        status,
        bands,
        gaugePercent: gaugePercent(def, egfr),
        derived: true,
      });
    }
  }

  // 3. Trends against prior results
  let priorCreatinine: { si: number; daysBefore: number | null } | undefined;
  const gap = daysBetween(doc.reportDate, doc.priorDate);
  for (const raw of doc.priorBiomarkers) {
    const def = matchBiomarkerWithUnit(raw.name, raw.unit);
    const current = def && biomarkers.find((b) => b.def.id === def.id);
    if (!def || !current || current.si === null) continue;
    const c = toSI(def, raw.value, raw.unit, raw.name);
    if (c.si === null) continue;
    const trend = trendOf(def, current.bands, c.si, current.si);
    current.prior = { si: c.si, trend };
    if (def.id === "creatinine") priorCreatinine = { si: c.si, daysBefore: gap };
    audit.push({
      stage: "trend",
      text: `${def.label.en}: ${round(c.si, 2)} → ${round(current.si, 2)} ${def.siUnit}${gap !== null ? ` over ${gap} days` : ""} → ${trend}`,
    });
  }

  // 4. Context notes
  const hba1c = biomarkers.find((b) => b.def.id === "hba1c");
  const ldl = biomarkers.find((b) => b.def.id === "ldl");
  if (ldl && ldl.si !== null && hba1c?.si != null && hba1c.si >= 6.5 && ldl.si >= 2.6) {
    ldl.note = {
      en: "Because your HbA1c is in the diabetes range, doctors usually aim for a lower LDL (often below 2.6 mmol/L, or lower if you have heart disease). Ask what your personal target is.",
      ar: "لأن السكر التراكمي لديك ضمن نطاق السكري، يهدف الأطباء عادة إلى LDL أقل (غالباً أقل من 2.6 ملليمول/لتر، أو أقل من ذلك مع أمراض القلب). اسأل عن الهدف المناسب لك.",
    };
    audit.push({ stage: "range", text: "LDL: diabetes-range HbA1c → personal target note added (population cut-off unchanged)" });
  }
  const egfrB = biomarkers.find((b) => b.def.id === "egfr");
  if (egfrB?.status === "borderline_low") {
    egfrB.note = {
      en: "A result between 60 and 89 is common with age and is only a concern together with other kidney findings (such as protein in the urine).",
      ar: "النتيجة بين 60 و89 شائعة مع التقدم في العمر، ولا تثير القلق إلا مع علامات أخرى للكلى (مثل وجود بروتين في البول).",
    };
  }

  // 5. Medications
  const medications = doc.medications.map((raw) => {
    const m = evaluateMedication(raw);
    audit.push({
      stage: "medication",
      text: m.drug
        ? `"${raw.name}" → ${m.drug.generic} [${m.drug.classes.join(", ")}]; "${raw.directions || "no directions"}" → ${m.asNeeded ? "as needed" : m.slots.join(", ") || "unscheduled"}, ${m.food.replace("_", " ")}`
        : `"${raw.name}" not in registry → displayed, NOT checked for interactions`,
      ok: !!m.drug,
    });
    return m;
  });

  // 6. Safety rules
  const labs = new Map(biomarkers.map((b) => [b.def.id, b]));
  const alerts: ClinicalAlert[] = [...panicAlerts(biomarkers, audit), ...runRules({ meds: medications, labs, priorCreatinine, audit })];

  // Ramadan fasting: timing plan per medicine + fasting-risk alerts
  if (ctx.ramadan) {
    for (const m of medications) {
      m.ramadan = ramadanPlan(m);
      audit.push({
        stage: "medication",
        text: `Ramadan: ${m.rawName} → ${m.ramadan.slots.join(", ") || "only if needed"}${m.ramadan.doseReview ? " (dose review with doctor)" : ""}`,
        ok: !m.ramadan.doseReview,
      });
    }
    const moved = separateFromLevothyroxine(medications);
    if (moved.length)
      audit.push({ stage: "medication", text: `Ramadan: ${moved.join(", ")} moved from suhoor to night (≥4 h from levothyroxine)` });
    const fasting = ramadanAlerts(medications, labs);
    audit.push({
      stage: "rule",
      text: `Fasting rules (IDF-DAR 2021): ${fasting.length ? fasting.map((a) => a.id).join(", ") : "none fired"}`,
      ok: !fasting.some((a) => a.severity !== "moderate"),
    });
    alerts.push(...fasting);
  }

  // Sick-day medicines (always listed; an alert only when the user says they are unwell)
  const sickDay = sickDayMedicines(medications);
  if (sickDay.length) {
    audit.push({
      stage: "rule",
      text: `Sick-day list (${SICK_DAY_SOURCE}): ${sickDay.map((i) => `${i.med.rawName} [${i.letter}]`).join(", ")}${
        ctx.sickDay ? " → patient unwell → major alert" : " → shown as guidance"
      }`,
      ok: !ctx.sickDay,
    });
    if (ctx.sickDay) alerts.push(sickDayAlert(sickDay));
  }

  // Unknown unit or implausible value (not: a child's result that simply has no printed range)
  const unverified = biomarkers.filter((b) => b.status === "unverified" && !b.childRange);
  if (unverified.length) {
    alerts.push({
      id: "needs_review",
      severity: "moderate",
      category: "needs_review",
      title: {
        en: `${unverified.length} result(s) could not be checked`,
        ar: `تعذّر التحقق من ${unverified.length} نتيجة`,
      },
      rationale: {
        en: `${unverified.map((b) => b.def.label.en).join(", ")}: the unit was not recognised or the value looks impossible. This may be a reading error.`,
        ar: `${unverified.map((b) => b.def.label.ar).join("، ")}: لم يتم التعرف على الوحدة أو أن القيمة تبدو غير ممكنة، وقد يكون ذلك خطأ في القراءة.`,
      },
      action: {
        en: "Check these values against the paper report, or ask the lab.",
        ar: "قارن هذه القيم بالتقرير الورقي أو اسأل المختبر.",
      },
      question: { en: "Can you confirm these results for me?", ar: "هل يمكنك تأكيد هذه النتائج لي؟" },
      source: "Engine safety: never interpret a value with an unknown unit or an implausible magnitude",
      involves: unverified.map((b) => b.def.id),
    });
  }

  alerts.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  // 7. Overall risk
  const abnormal = biomarkers.some((b) => b.status !== "normal");
  const risk: RiskLevel = alerts.some((a) => a.severity === "critical")
    ? "urgent"
    : alerts.some((a) => a.severity === "major") || abnormal || alerts.length
      ? "attention"
      : "routine";
  audit.push({
    stage: "summary",
    text: `Overall: ${risk.toUpperCase()} · ${alerts.length} alert(s): ${alerts.map((a) => `${a.severity}:${a.id}`).join(", ") || "none"}`,
    ok: risk !== "urgent",
  });

  return {
    context: ctx,
    reportDate: doc.reportDate || undefined,
    labName: doc.labName || undefined,
    biomarkers,
    unmatched,
    medications,
    alerts,
    sickDay,
    risk,
    audit,
  };
}
