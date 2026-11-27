// UAE brand -> generic registry and prescription shorthand parser.
// CLINICIAN / PHARMACIST REVIEW REQUIRED before real-world use.
import { normName } from "./evaluate";
import type { DrugDef, EvaluatedMedication, FoodRule, L10n, RawMedication, TimeSlot } from "./types";

const P = {
  diabetes: { en: "Lowers blood sugar (diabetes)", ar: "يخفض السكر في الدم (السكري)" },
  diabetesHeart: {
    en: "Lowers blood sugar and protects the heart and kidneys",
    ar: "يخفض السكر ويحمي القلب والكلى",
  },
  cholesterol: { en: "Lowers cholesterol and protects the heart", ar: "يخفض الكوليسترول ويحمي القلب" },
  bp: { en: "Lowers blood pressure and protects the kidneys and heart", ar: "يخفض ضغط الدم ويحمي الكلى والقلب" },
  bpHeart: { en: "Lowers blood pressure and slows the heart rate", ar: "يخفض ضغط الدم ويبطئ نبض القلب" },
  diuretic: { en: "Water tablet: removes extra fluid and lowers blood pressure", ar: "مدر للبول: يخرج السوائل الزائدة ويخفض الضغط" },
  pain: { en: "Painkiller and anti-inflammatory", ar: "مسكن للألم ومضاد للالتهاب" },
  paracetamol: { en: "Painkiller and fever reducer", ar: "مسكن للألم وخافض للحرارة" },
  antibiotic: { en: "Antibiotic for infection", ar: "مضاد حيوي لعلاج العدوى" },
  bloodThin: { en: "Thins the blood to prevent clots", ar: "يمنع تجلط الدم" },
  thyroid: { en: "Thyroid hormone replacement", ar: "هرمون بديل للغدة الدرقية" },
  stomach: { en: "Reduces stomach acid", ar: "يقلل حموضة المعدة" },
  calcium: { en: "Calcium and vitamin D for bones", ar: "كالسيوم وفيتامين د للعظام" },
  iron: { en: "Iron for anaemia", ar: "حديد لعلاج فقر الدم" },
  vitd: { en: "Vitamin D supplement", ar: "مكمل فيتامين د" },
} satisfies Record<string, L10n>;

export const DRUGS: DrugDef[] = [
  { generic: "metformin", ingredients: ["metformin"], classes: ["metformin"], brands: ["glucophage", "glucophage xr", "cidophage", "metformin"], purpose: P.diabetes, defaultFood: "with_food" },
  { generic: "sitagliptin + metformin", ingredients: ["sitagliptin", "metformin"], classes: ["dpp4", "metformin"], brands: ["janumet", "janumet xr"], purpose: P.diabetes, defaultFood: "with_food" },
  { generic: "sitagliptin", ingredients: ["sitagliptin"], classes: ["dpp4"], brands: ["januvia", "sitagliptin"], purpose: P.diabetes },
  { generic: "empagliflozin", ingredients: ["empagliflozin"], classes: ["sglt2"], brands: ["jardiance", "empagliflozin"], purpose: P.diabetesHeart, defaultSlots: ["morning"] },
  { generic: "dapagliflozin", ingredients: ["dapagliflozin"], classes: ["sglt2"], brands: ["forxiga", "dapagliflozin"], purpose: P.diabetesHeart, defaultSlots: ["morning"] },
  { generic: "empagliflozin + metformin", ingredients: ["empagliflozin", "metformin"], classes: ["sglt2", "metformin"], brands: ["synjardy"], purpose: P.diabetes, defaultFood: "with_food" },
  { generic: "dapagliflozin + metformin", ingredients: ["dapagliflozin", "metformin"], classes: ["sglt2", "metformin"], brands: ["xigduo", "xigduo xr"], purpose: P.diabetes, defaultFood: "with_food" },
  { generic: "glimepiride", ingredients: ["glimepiride"], classes: ["sulfonylurea"], brands: ["amaryl", "glimepiride"], purpose: P.diabetes, defaultSlots: ["morning"], defaultFood: "with_food" },
  { generic: "gliclazide", ingredients: ["gliclazide"], classes: ["sulfonylurea"], brands: ["diamicron", "diamicron mr", "gliclazide"], purpose: P.diabetes, defaultSlots: ["morning"], defaultFood: "with_food" },
  { generic: "atorvastatin", ingredients: ["atorvastatin"], classes: ["statin_cyp3a4"], brands: ["lipitor", "atorvastatin", "atorva"], purpose: P.cholesterol },
  { generic: "simvastatin", ingredients: ["simvastatin"], classes: ["statin_cyp3a4"], brands: ["zocor", "simvastatin"], purpose: P.cholesterol, defaultSlots: ["bedtime"] },
  { generic: "rosuvastatin", ingredients: ["rosuvastatin"], classes: ["statin_other"], brands: ["crestor", "rosuvastatin"], purpose: P.cholesterol },
  { generic: "losartan", ingredients: ["losartan"], classes: ["arb"], brands: ["cozaar", "losartan"], purpose: P.bp },
  { generic: "valsartan", ingredients: ["valsartan"], classes: ["arb"], brands: ["diovan", "valsartan"], purpose: P.bp },
  { generic: "telmisartan", ingredients: ["telmisartan"], classes: ["arb"], brands: ["micardis", "telmisartan"], purpose: P.bp },
  { generic: "ramipril", ingredients: ["ramipril"], classes: ["acei"], brands: ["tritace", "ramipril"], purpose: P.bp },
  { generic: "perindopril", ingredients: ["perindopril"], classes: ["acei"], brands: ["coversyl", "perindopril"], purpose: P.bp },
  { generic: "bisoprolol", ingredients: ["bisoprolol"], classes: ["beta_blocker"], brands: ["concor", "bisoprolol"], purpose: P.bpHeart },
  { generic: "amlodipine", ingredients: ["amlodipine"], classes: ["ccb"], brands: ["norvasc", "amlodipine"], purpose: P.bp },
  { generic: "furosemide", ingredients: ["furosemide"], classes: ["loop_diuretic"], brands: ["lasix", "furosemide", "frusemide"], purpose: P.diuretic, defaultSlots: ["morning"] },
  { generic: "hydrochlorothiazide", ingredients: ["hydrochlorothiazide"], classes: ["thiazide"], brands: ["esidrex", "hydrochlorothiazide", "hctz"], purpose: P.diuretic, defaultSlots: ["morning"] },
  { generic: "spironolactone", ingredients: ["spironolactone"], classes: ["k_sparing_diuretic"], brands: ["aldactone", "spironolactone"], purpose: P.diuretic, defaultSlots: ["morning"] },
  { generic: "diclofenac", ingredients: ["diclofenac"], classes: ["nsaid"], brands: ["voltaren", "cataflam", "diclofenac"], purpose: P.pain, defaultFood: "after_food" },
  { generic: "ibuprofen", ingredients: ["ibuprofen"], classes: ["nsaid"], brands: ["brufen", "advil", "nurofen", "ibuprofen"], purpose: P.pain, defaultFood: "after_food" },
  { generic: "naproxen", ingredients: ["naproxen"], classes: ["nsaid"], brands: ["naprosyn", "naproxen"], purpose: P.pain, defaultFood: "after_food" },
  { generic: "celecoxib", ingredients: ["celecoxib"], classes: ["nsaid"], brands: ["celebrex", "celecoxib"], purpose: P.pain },
  { generic: "paracetamol", ingredients: ["paracetamol"], classes: ["paracetamol"], brands: ["panadol", "adol", "fevadol", "tylenol", "paracetamol", "acetaminophen"], purpose: P.paracetamol },
  { generic: "amoxicillin + clavulanate", ingredients: ["amoxicillin", "clavulanate"], classes: ["penicillin"], brands: ["augmentin"], purpose: P.antibiotic, defaultFood: "with_food" },
  { generic: "clarithromycin", ingredients: ["clarithromycin"], classes: ["macrolide_strong_cyp3a4"], brands: ["klacid", "clarithromycin"], purpose: P.antibiotic },
  { generic: "azithromycin", ingredients: ["azithromycin"], classes: ["macrolide_other"], brands: ["zithromax", "azithromycin"], purpose: P.antibiotic },
  { generic: "clopidogrel", ingredients: ["clopidogrel"], classes: ["antiplatelet"], brands: ["plavix", "clopidogrel"], purpose: P.bloodThin },
  { generic: "aspirin (low dose)", ingredients: ["aspirin"], classes: ["antiplatelet"], brands: ["aspocid", "jusprin", "aspirin protect", "aspirin"], purpose: P.bloodThin, defaultFood: "after_food" },
  { generic: "apixaban", ingredients: ["apixaban"], classes: ["anticoagulant"], brands: ["eliquis", "apixaban"], purpose: P.bloodThin },
  { generic: "rivaroxaban", ingredients: ["rivaroxaban"], classes: ["anticoagulant"], brands: ["xarelto", "rivaroxaban"], purpose: P.bloodThin, defaultFood: "with_food" },
  { generic: "warfarin", ingredients: ["warfarin"], classes: ["anticoagulant"], brands: ["coumadin", "marevan", "warfarin"], purpose: P.bloodThin, defaultSlots: ["evening"] },
  { generic: "levothyroxine", ingredients: ["levothyroxine"], classes: ["levothyroxine"], brands: ["euthyrox", "eltroxin", "synthroid", "levothyroxine", "thyroxine"], purpose: P.thyroid, defaultSlots: ["morning"], defaultFood: "empty_stomach" },
  { generic: "esomeprazole", ingredients: ["esomeprazole"], classes: ["ppi"], brands: ["nexium", "esomeprazole"], purpose: P.stomach, defaultFood: "before_food" },
  { generic: "omeprazole", ingredients: ["omeprazole"], classes: ["ppi"], brands: ["losec", "omeprazole"], purpose: P.stomach, defaultFood: "before_food" },
  { generic: "pantoprazole", ingredients: ["pantoprazole"], classes: ["ppi"], brands: ["controloc", "pantoprazole"], purpose: P.stomach, defaultFood: "before_food" },
  { generic: "calcium carbonate + vitamin D3", ingredients: ["calcium", "cholecalciferol"], classes: ["calcium", "vitamin_d"], brands: ["calcium d3", "calcium d", "caltrate", "calcichew d3", "calcium carbonate", "calcium"], purpose: P.calcium, defaultFood: "with_food" },
  { generic: "ferrous salt (iron)", ingredients: ["iron"], classes: ["iron"], brands: ["feroglobin", "ferrograd", "ferrous sulphate", "ferrous sulfate", "ferrous fumarate", "iron"], purpose: P.iron },
  { generic: "cholecalciferol (vitamin D3)", ingredients: ["cholecalciferol"], classes: ["vitamin_d"], brands: ["vitamin d3", "vitamin d", "cholecalciferol", "d3 50000", "devarol"], purpose: P.vitd },
];

// Longest alias first so "glucophage xr" beats "glucophage" and "calcium d3" beats "calcium".
const ALIASES = DRUGS.flatMap((d) => d.brands.map((b) => ({ alias: normName(b), drug: d }))).sort(
  (a, b) => b.alias.length - a.alias.length,
);

export function matchDrug(rawName: string): DrugDef | null {
  const n = normName(rawName);
  for (const { alias, drug } of ALIASES) {
    if (n === alias || n.startsWith(alias + " ")) return drug;
  }
  return null;
}

// ---------- directions parser ----------

const has = (s: string, re: RegExp) => re.test(s);

export function parseDirections(directions: string, drug: DrugDef | null) {
  const d = ` ${directions.toLowerCase().replace(/[.,;()]/g, " ").replace(/\s+/g, " ")} `;
  const asNeeded = has(d, /\b(prn|as needed|when needed|when required|sos|if needed)\b/);
  const weekly = has(d, /\b(weekly|once a week|every week|per week|q1w)\b/);

  let times: number | null = null;
  if (weekly) times = 1;
  else if (has(d, /\b(qid|qds|four times|q6h|6 hourly|every 6 hours)\b/)) times = 4;
  else if (has(d, /\b(tds|tid|three times|thrice|q8h|8 hourly|every 8 hours)\b/)) times = 3;
  else if (has(d, /\b(bd|bid|twice|q12h|12 hourly|every 12 hours)\b/)) times = 2;
  else if (has(d, /\b(od|qd|once|daily|q24h|every day|mane|nocte|hs|at night|bedtime|in the morning|in the evening)\b/)) times = 1;

  let slots: TimeSlot[] = [];
  const bedtime = has(d, /\b(hs|nocte|at night|bedtime|before sleep)\b/);
  const evening = has(d, /\b(evening|with dinner|after dinner)\b/);
  const morning = has(d, /\b(morning|mane|before breakfast|with breakfast|after breakfast)\b/);
  const isDiuretic = drug?.classes.some((c) => c === "loop_diuretic" || c === "thiazide" || c === "k_sparing_diuretic");

  if (times === 1) {
    slots = bedtime ? ["bedtime"] : evening ? ["evening"] : morning ? ["morning"] : (drug?.defaultSlots ?? ["morning"]);
  } else if (times === 2) {
    slots = isDiuretic ? ["morning", "afternoon"] : ["morning", "evening"];
  } else if (times === 3) {
    slots = ["morning", "afternoon", "evening"];
  } else if (times === 4) {
    slots = ["morning", "afternoon", "evening", "bedtime"];
  } else if (!asNeeded && drug?.defaultSlots) {
    slots = drug.defaultSlots;
  }

  let food: FoodRule = "any";
  if (has(d, /\b(empty stomach|30 min before|60 min before|1 hour before)\b/)) food = "empty_stomach";
  else if (has(d, /\b(ac|before food|before meals|before breakfast|before meal)\b/)) food = "before_food";
  else if (has(d, /\b(pc|after food|after meals|after meal|after breakfast|after dinner)\b/)) food = "after_food";
  else if (has(d, /\b(with food|with meals|with meal|cc|with breakfast|with dinner)\b/)) food = "with_food";
  else if (drug?.defaultFood) food = drug.defaultFood;
  if (drug?.classes.includes("levothyroxine") && (food === "before_food" || food === "any")) food = "empty_stomach";

  return { asNeeded, weekly, times, slots, food };
}

export function evaluateMedication(raw: RawMedication): EvaluatedMedication {
  const drug = matchDrug(raw.name);
  const p = parseDirections(raw.directions, drug);
  const tips: L10n[] = [];
  const cls = new Set(drug?.classes ?? []);

  if (cls.has("levothyroxine"))
    tips.push({
      en: "Take alone with a glass of water, 30–60 minutes before breakfast.",
      ar: "تناوله وحده مع كوب ماء، قبل الإفطار بـ 30 إلى 60 دقيقة.",
    });
  if (cls.has("loop_diuretic") || cls.has("thiazide"))
    tips.push({
      en: "Take in the morning (last dose by mid-afternoon) to avoid getting up at night for the toilet.",
      ar: "تناوله صباحاً (وآخر جرعة قبل العصر) لتجنب الاستيقاظ ليلاً لدخول الحمام.",
    });
  if (cls.has("nsaid"))
    tips.push({
      en: "Take after food. Drink enough water, especially in hot weather.",
      ar: "تناوله بعد الأكل، واشرب كمية كافية من الماء خاصة في الطقس الحار.",
    });
  if (cls.has("metformin"))
    tips.push({ en: "Take with meals to avoid stomach upset.", ar: "تناوله مع الوجبات لتجنب اضطراب المعدة." });
  if (cls.has("ppi"))
    tips.push({ en: "Take 30 minutes before a meal.", ar: "تناوله قبل الوجبة بـ 30 دقيقة." });
  if (p.weekly)
    tips.push({
      en: "Once a WEEK only, not every day. Pick a fixed day, e.g. every Friday.",
      ar: "مرة واحدة في الأسبوع فقط، وليس يومياً. اختر يوماً ثابتاً، مثلاً كل جمعة.",
    });
  if (!drug)
    tips.push({
      en: "This medicine is not in our list, so it was not checked. Ask your pharmacist.",
      ar: "هذا الدواء غير موجود في قائمتنا، لذلك لم يتم فحصه. اسأل الصيدلي.",
    });
  else if (p.times === null && !p.asNeeded)
    tips.push({
      en: "The directions were unclear. Confirm how often to take it with your pharmacist.",
      ar: "تعليمات الجرعة غير واضحة. تأكد من عدد المرات مع الصيدلي.",
    });

  return {
    rawName: raw.name,
    strength: raw.strength,
    directions: raw.directions,
    drug,
    slots: p.slots,
    asNeeded: p.asNeeded,
    weekly: p.weekly,
    food: p.food,
    timesPerDay: p.times,
    tips,
  };
}
