// Ramadan fasting: medicine timing and fasting-risk alerts. Based on IDF-DAR Diabetes and
// Ramadan Practical Guidelines 2021. Timing is a suggestion to discuss; dose changes are
// never made by the app. CLINICIAN REVIEW REQUIRED.
import type { ClinicalAlert, EvaluatedBiomarker, EvaluatedMedication, L10n } from "./types";

export type RamadanSlot = "suhoor" | "iftar" | "night";
export type RamadanPlan = { slots: RamadanSlot[]; note?: L10n; doseReview: boolean };

const SOURCE = "IDF-DAR Diabetes and Ramadan Practical Guidelines 2021";
const has = (m: EvaluatedMedication, c: string) => m.drug?.classes.some((x) => x === c) ?? false;

export function ramadanPlan(m: EvaluatedMedication): RamadanPlan {
  if (m.asNeeded)
    return {
      slots: [],
      doseReview: false,
      note: { en: "Only between iftar and suhoor, if needed.", ar: "فقط بين الإفطار والسحور عند الحاجة." },
    };
  if (m.weekly) return { slots: ["iftar"], doseReview: false };

  if (has(m, "levothyroxine"))
    return {
      slots: ["suhoor"],
      doseReview: false,
      note: {
        en: "Take with water 30–60 minutes before your suhoor meal. Some doctors prefer bedtime, 3+ hours after iftar: keep the same choice every day.",
        ar: "تناوله مع الماء قبل وجبة السحور بـ 30 إلى 60 دقيقة. بعض الأطباء يفضلون وقت النوم بعد 3 ساعات على الأقل من الإفطار؛ التزم بنفس الوقت يومياً.",
      },
    };
  if (has(m, "sulfonylurea"))
    return {
      slots: (m.timesPerDay ?? 1) >= 2 ? ["iftar", "suhoor"] : ["iftar"],
      doseReview: true,
      note: {
        en: "Can cause low sugar while fasting. Doctors often lower the dose, especially at suhoor.",
        ar: "قد يسبب انخفاض السكر أثناء الصيام. غالباً يخفض الأطباء الجرعة، خاصة جرعة السحور.",
      },
    };
  if (has(m, "sglt2"))
    return {
      slots: ["iftar"],
      doseReview: false,
      note: {
        en: "Take at iftar and drink plenty of water between iftar and suhoor.",
        ar: "تناوله عند الإفطار واشرب كمية كافية من الماء بين الإفطار والسحور.",
      },
    };
  if (has(m, "metformin")) {
    const t = m.timesPerDay ?? 1;
    return {
      slots: t >= 2 ? ["iftar", "suhoor"] : ["iftar"],
      doseReview: t >= 3,
      note:
        t >= 3
          ? {
              en: "Three doses a day don't fit a fast. Ask your doctor how to split the total dose between iftar and suhoor.",
              ar: "ثلاث جرعات يومياً لا تناسب الصيام. اسأل طبيبك كيف تقسم الجرعة الكلية بين الإفطار والسحور.",
            }
          : { en: "Take with the meal.", ar: "تناوله مع الوجبة." },
    };
  }
  if (has(m, "loop_diuretic") || has(m, "thiazide") || has(m, "k_sparing_diuretic"))
    return {
      slots: ["iftar"],
      doseReview: false,
      note: {
        en: "Take after iftar, not before suhoor, so you don't lose fluid during the fasting day.",
        ar: "تناوله بعد الإفطار وليس قبل السحور، حتى لا تفقد السوائل خلال ساعات الصيام.",
      },
    };

  const times = m.timesPerDay ?? 0;
  if (times >= 3)
    return {
      slots: ["iftar", "night", "suhoor"],
      doseReview: true,
      note: {
        en: "Several doses a day are hard to fit into the non-fasting hours. Ask whether a once- or twice-daily form exists.",
        ar: "يصعب تناول عدة جرعات يومياً في ساعات الإفطار. اسأل إن كان هناك شكل من الدواء يؤخذ مرة أو مرتين يومياً.",
      },
    };
  if (times === 2) return { slots: ["iftar", "suhoor"], doseReview: false };
  if (m.slots.includes("bedtime") || m.slots.includes("evening")) return { slots: ["night"], doseReview: false };
  if (m.slots.length) return { slots: ["iftar"], doseReview: false };
  return { slots: [], doseReview: false };
}

export function ramadanAlerts(meds: EvaluatedMedication[], labs: Map<string, EvaluatedBiomarker>): ClinicalAlert[] {
  const out: ClinicalAlert[] = [];
  const names = (list: EvaluatedMedication[]) => list.map((m) => m.rawName).join(", ");

  const su = meds.filter((m) => has(m, "sulfonylurea"));
  if (su.length)
    out.push({
      id: "fasting_sulfonylurea",
      severity: "major",
      category: "fasting",
      title: { en: "Fasting with this diabetes tablet: low sugar risk", ar: "الصيام مع دواء السكري هذا: خطر انخفاض السكر" },
      rationale: {
        en: `${names(su)} keeps lowering blood sugar even when you are not eating, so hypos are more likely during the fast.`,
        ar: `يستمر ${names(su)} في خفض السكر حتى عندما لا تأكل، لذلك يزيد احتمال هبوط السكر أثناء الصيام.`,
      },
      action: {
        en: "See your doctor before Ramadan to review the dose. Check your sugar more often while fasting.",
        ar: "راجع طبيبك قبل رمضان لمراجعة الجرعة، وافحص السكر بشكل أكثر أثناء الصيام.",
      },
      question: { en: `How should I take ${names(su)} during Ramadan?`, ar: `كيف أتناول ${names(su)} خلال رمضان؟` },
      source: SOURCE,
      involves: su.map((m) => m.rawName),
    });

  const drying = meds.filter((m) => has(m, "sglt2") || has(m, "loop_diuretic") || has(m, "thiazide"));
  if (drying.length)
    out.push({
      id: "fasting_dehydration",
      severity: "moderate",
      category: "fasting",
      title: { en: "Dehydration risk during long, hot fasting days", ar: "خطر الجفاف خلال أيام الصيام الطويلة والحارة" },
      rationale: {
        en: `${names(drying)} make you lose fluid. Combined with fasting and UAE heat, this can make you dizzy or affect the kidneys.`,
        ar: `${names(drying)} تُفقد الجسم السوائل، ومع الصيام وحرارة الإمارات قد يسبب ذلك الدوخة أو يؤثر على الكلى.`,
      },
      action: {
        en: "Drink plenty of water between iftar and suhoor. Break the fast if you feel very dizzy or faint.",
        ar: "اشرب كمية كافية من الماء بين الإفطار والسحور، وأفطر إذا شعرت بدوخة شديدة أو إغماء.",
      },
      question: {
        en: "Should the timing or dose of my water tablet change during Ramadan?",
        ar: "هل يجب تغيير توقيت أو جرعة مدر البول خلال رمضان؟",
      },
      source: SOURCE,
      involves: drying.map((m) => m.rawName),
    });

  const egfr = labs.get("egfr");
  if (egfr?.si != null && egfr.si < 30)
    out.push({
      id: "fasting_kidney",
      severity: "major",
      category: "fasting",
      title: { en: "Talk to your doctor before fasting: kidney result", ar: "استشر طبيبك قبل الصيام: نتيجة الكلى" },
      rationale: {
        en: `Your eGFR is ${Math.round(egfr.si)}. Guidelines count advanced kidney disease as a high risk for fasting.`,
        ar: `نتيجة eGFR لديك ${Math.round(egfr.si)}. تعتبر الإرشادات أمراض الكلى المتقدمة خطراً مرتفعاً عند الصيام.`,
      },
      action: {
        en: "Ask your doctor whether fasting is safe for you this year.",
        ar: "اسأل طبيبك إن كان الصيام آمناً لك هذا العام.",
      },
      question: { en: "Is it safe for me to fast with my kidney function?", ar: "هل الصيام آمن لي مع وظائف الكلى لدي؟" },
      source: SOURCE,
      involves: ["egfr"],
    });

  const diabetes = meds.filter((m) => m.drug?.classes.some((c) => ["metformin", "sulfonylurea", "sglt2", "dpp4"].includes(c)));
  if (diabetes.length)
    out.push({
      id: "fasting_break_rules",
      severity: "moderate",
      category: "fasting",
      title: { en: "When to break your fast", ar: "متى يجب أن تفطر" },
      rationale: {
        en: "With diabetes medicines, blood sugar can go too low or too high during the fast.",
        ar: "مع أدوية السكري قد ينخفض السكر أو يرتفع كثيراً أثناء الصيام.",
      },
      action: {
        en: "Break the fast immediately if your sugar is below 3.9 mmol/L (70 mg/dL) or above 16.6 mmol/L (300 mg/dL), or if you feel shaky, sweaty, confused or faint. Checking your sugar does not break the fast.",
        ar: "أفطر فوراً إذا كان السكر أقل من 3.9 ملليمول/لتر (70 ملغ/دل) أو أعلى من 16.6 ملليمول/لتر (300 ملغ/دل)، أو إذا شعرت بالرجفة أو التعرق أو التشوش أو الإغماء. فحص السكر لا يُفطر.",
      },
      question: {
        en: "How often should I check my sugar while fasting?",
        ar: "كم مرة يجب أن أفحص السكر أثناء الصيام؟",
      },
      source: SOURCE,
      involves: diabetes.map((m) => m.rawName),
    });

  const frequent = meds.filter((m) => !m.asNeeded && (m.timesPerDay ?? 0) >= 3 && !has(m, "metformin"));
  if (frequent.length)
    out.push({
      id: "fasting_frequent_doses",
      severity: "moderate",
      category: "timing_conflict",
      title: { en: "Medicines taken 3+ times a day", ar: "أدوية تؤخذ 3 مرات أو أكثر يومياً" },
      rationale: {
        en: `${names(frequent)} need several doses a day, which is hard to fit between iftar and suhoor.`,
        ar: `${names(frequent)} تحتاج عدة جرعات يومياً، ويصعب تناولها بين الإفطار والسحور.`,
      },
      action: {
        en: "Ask your doctor or pharmacist before Ramadan whether a longer-acting form exists, or whether you should fast at all while you need it.",
        ar: "اسأل طبيبك أو الصيدلي قبل رمضان عن وجود شكل طويل المفعول، أو إن كان عليك الصيام أصلاً أثناء حاجتك له.",
      },
      question: {
        en: `Can ${names(frequent)} be taken fewer times a day during Ramadan?`,
        ar: `هل يمكن تناول ${names(frequent)} مرات أقل يومياً خلال رمضان؟`,
      },
      source: SOURCE,
      involves: frequent.map((m) => m.rawName),
    });

  return out;
}

/**
 * Keeps calcium/iron away from levothyroxine in the fasting timetable: if the thyroid
 * tablet is at suhoor, calcium/iron move from suhoor to the night slot (≥4 h apart).
 */
export function separateFromLevothyroxine(meds: EvaluatedMedication[]): string[] {
  const levoAtSuhoor = meds.some((m) => has(m, "levothyroxine") && m.ramadan?.slots.includes("suhoor"));
  if (!levoAtSuhoor) return [];
  const moved: string[] = [];
  for (const m of meds) {
    if (!(has(m, "calcium") || has(m, "iron")) || !m.ramadan?.slots.includes("suhoor")) continue;
    const slots: RamadanSlot[] = m.ramadan.slots.filter((s) => s !== "suhoor");
    if (!slots.includes("night")) slots.push("night");
    m.ramadan = {
      ...m.ramadan,
      slots: (["iftar", "night", "suhoor"] as const).filter((s) => slots.includes(s)),
      note: {
        en: "Moved away from suhoor so it stays at least 4 hours from your thyroid tablet.",
        ar: "نُقل بعيداً عن السحور ليبقى على بُعد 4 ساعات على الأقل من دواء الغدة الدرقية.",
      },
    };
    moved.push(m.rawName);
  }
  return moved;
}
