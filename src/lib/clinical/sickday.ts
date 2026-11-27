// Sick-day medicines (UK "SADMANS" guidance). Deterministic list, worded as
// "ask your doctor", never as an instruction to stop. CLINICIAN REVIEW REQUIRED.
import type { ClinicalAlert, DrugClass, EvaluatedMedication, L10n } from "./types";

export const SICK_DAY_SOURCE =
  "UK sick-day guidance (SADMANS: Sulfonylureas, ACE inhibitors, Diuretics, Metformin, ARBs, NSAIDs, SGLT2 inhibitors)";

const GROUPS: { letter: string; classes: DrugClass[]; reason: L10n }[] = [
  {
    letter: "S",
    classes: ["sulfonylurea"],
    reason: {
      en: "Can cause low blood sugar when you're not eating normally.",
      ar: "قد يسبب انخفاض السكر عندما لا تأكل بشكل طبيعي.",
    },
  },
  {
    letter: "A",
    classes: ["acei", "arb"],
    reason: {
      en: "Can harm the kidneys when your body is short of fluid.",
      ar: "قد يضر الكلى عندما يكون الجسم بحاجة إلى السوائل.",
    },
  },
  {
    letter: "D",
    classes: ["loop_diuretic", "thiazide", "k_sparing_diuretic"],
    reason: {
      en: "Removes more fluid when you are already losing fluid.",
      ar: "يُخرج المزيد من السوائل بينما يفقد جسمك السوائل أصلاً.",
    },
  },
  {
    letter: "M",
    classes: ["metformin"],
    reason: {
      en: "Can build up if dehydration affects the kidneys (rarely causing acid build-up).",
      ar: "قد يتراكم إذا أثّر الجفاف على الكلى (ونادراً قد يسبب تراكم الحمض).",
    },
  },
  {
    letter: "N",
    classes: ["nsaid"],
    reason: {
      en: "Can harm the kidneys when your body is short of fluid.",
      ar: "قد يضر الكلى عندما يكون الجسم بحاجة إلى السوائل.",
    },
  },
  {
    letter: "S",
    classes: ["sglt2"],
    reason: {
      en: "Can cause dehydration and a rare but serious acid build-up (ketoacidosis).",
      ar: "قد يسبب الجفاف وتراكماً نادراً لكنه خطير للحمض (الحماض الكيتوني).",
    },
  },
];

export function sickDayMedicines(meds: EvaluatedMedication[]) {
  const out: { med: EvaluatedMedication; letter: string; reason: L10n }[] = [];
  for (const med of meds) {
    const group = GROUPS.find((g) => med.drug?.classes.some((c) => g.classes.includes(c)));
    if (group) out.push({ med, letter: group.letter, reason: group.reason });
  }
  return out;
}

export function sickDayAlert(items: ReturnType<typeof sickDayMedicines>): ClinicalAlert {
  const list = items.map((i) => i.med.rawName).join(", ");
  return {
    id: "sick_day",
    severity: "major",
    category: "sick_day",
    title: {
      en: "You are unwell: some medicines may need a short pause",
      ar: "أنت مريض الآن: بعض الأدوية قد تحتاج إلى إيقاف مؤقت",
    },
    rationale: {
      en: `With vomiting, diarrhoea, fever or not drinking enough, ${list} can harm the kidneys or upset blood sugar.`,
      ar: `مع القيء أو الإسهال أو الحمى أو قلة شرب السوائل، قد تضر ${list} الكلى أو تخل بمستوى السكر.`,
    },
    action: {
      en: "Call your doctor or pharmacist today and ask for your sick-day plan. Keep sipping fluids. Don't stop a medicine unless your doctor has told you to.",
      ar: "اتصل بطبيبك أو الصيدلي اليوم واسأل عن خطة أيام المرض الخاصة بك. استمر في شرب السوائل، ولا توقف أي دواء إلا إذا أخبرك طبيبك بذلك.",
    },
    question: {
      en: `What is my sick-day plan for ${list}, and when should I restart them?`,
      ar: `ما خطة أيام المرض الخاصة بي بالنسبة لـ ${list}، ومتى أعيد تناولها؟`,
    },
    source: SICK_DAY_SOURCE,
    involves: items.map((i) => i.med.rawName),
  };
}
