// Deterministic safety rules. Each rule is a plain function: inputs -> alerts.
// CLINICIAN REVIEW REQUIRED before real-world use.
import { formatValue } from "./evaluate";
import type { AuditStep, ClinicalAlert, DrugClass, EvaluatedBiomarker, EvaluatedMedication, L10n } from "./types";

type Ctx = {
  meds: EvaluatedMedication[];
  labs: Map<string, EvaluatedBiomarker>;
  priorCreatinine?: { si: number; daysBefore: number | null };
  audit: AuditStep[];
};

const names = (meds: EvaluatedMedication[]) => meds.map((m) => m.rawName).join(" + ");
const withClass = (meds: EvaluatedMedication[], ...cls: DrugClass[]) =>
  meds.filter((m) => m.drug?.classes.some((c) => cls.includes(c)));

function fill(t: L10n, vars: Record<string, string>): L10n {
  const f = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
  return { en: f(t.en), ar: f(t.ar) };
}

// ---------------- Panic values ----------------

const PANIC_WHY: Record<string, L10n> = {
  potassium: {
    en: "Potassium at this level can cause dangerous heart rhythm problems without warning.",
    ar: "البوتاسيوم عند هذا المستوى قد يسبب اضطرابات خطيرة في نظم القلب دون سابق إنذار.",
  },
  sodium: {
    en: "Sodium at this level can cause confusion, seizures or collapse.",
    ar: "الصوديوم عند هذا المستوى قد يسبب التشوش أو التشنجات أو الإغماء.",
  },
  glucose_fasting: {
    en: "Blood sugar at this level can cause fainting, confusion or loss of consciousness.",
    ar: "السكر عند هذا المستوى قد يسبب الإغماء أو التشوش أو فقدان الوعي.",
  },
  glucose_random: {
    en: "Blood sugar at this level can cause fainting, confusion or loss of consciousness.",
    ar: "السكر عند هذا المستوى قد يسبب الإغماء أو التشوش أو فقدان الوعي.",
  },
  hemoglobin: {
    en: "Hemoglobin this low means the body may not be getting enough oxygen.",
    ar: "انخفاض الهيموغلوبين لهذه الدرجة يعني أن الجسم قد لا يحصل على ما يكفي من الأكسجين.",
  },
  platelets: {
    en: "Platelets this low increase the risk of serious bleeding.",
    ar: "انخفاض الصفائح لهذه الدرجة يزيد خطر النزيف الشديد.",
  },
};

export function panicAlerts(labs: EvaluatedBiomarker[], audit: AuditStep[]): ClinicalAlert[] {
  return labs
    .filter((b) => b.status === "critical_low" || b.status === "critical_high")
    .map((b) => {
      const v = `${formatValue(b.def, b.si!, "SI")} ${b.def.siUnit}`;
      audit.push({ stage: "rule", text: `PANIC VALUE: ${b.def.label.en} ${v} (${b.status}) → critical alert, call 998`, ok: false });
      return {
        id: `panic_${b.def.id}`,
        severity: "critical",
        category: "panic_value",
        emergencyNumber: "998",
        title: {
          en: `Critical result: ${b.def.label.en} ${v}`,
          ar: `نتيجة حرجة: ${b.def.label.ar} ${v}`,
        },
        rationale: PANIC_WHY[b.def.id] ?? {
          en: "This result is in the range doctors treat as an emergency.",
          ar: "هذه النتيجة ضمن المستوى الذي يعتبره الأطباء حالة طارئة.",
        },
        action: {
          en: "Get medical help now: call 998 or go to the nearest emergency department. If the lab or your doctor has already called you about this result, follow their instructions.",
          ar: "اطلب المساعدة الطبية فوراً: اتصل بـ 998 أو توجه إلى أقرب قسم طوارئ. إذا اتصل بك المختبر أو طبيبك بخصوص هذه النتيجة، فاتبع تعليماتهم.",
        },
        question: {
          en: `My ${b.def.label.en} was ${v}. What caused it and how do we prevent it happening again?`,
          ar: `كانت نتيجة ${b.def.label.ar} لدي ${v}. ما السبب وكيف نمنع تكرار ذلك؟`,
        },
        source: b.def.source,
        involves: [b.def.id],
      } satisfies ClinicalAlert;
    });
}

// ---------------- Medication + lab rules ----------------

type Rule = { id: string; describe: string; run: (c: Ctx) => ClinicalAlert[] };

export const RULES: Rule[] = [
  {
    id: "triple_whammy",
    describe: "ACE inhibitor/ARB + diuretic + NSAID → acute kidney injury risk",
    run: ({ meds }) => {
      const raas = withClass(meds, "acei", "arb");
      const diu = withClass(meds, "loop_diuretic", "thiazide", "k_sparing_diuretic");
      const nsaid = withClass(meds, "nsaid");
      if (!raas.length || !diu.length || !nsaid.length) return [];
      const all = [...raas, ...diu, ...nsaid];
      return [
        {
          id: "triple_whammy",
          severity: "major",
          category: "drug_interaction",
          title: { en: "Kidney risk: “triple whammy” combination", ar: "خطر على الكلى: مزيج «الضربة الثلاثية»" },
          rationale: fill(
            {
              en: "{list}: a blood-pressure medicine, a water tablet and an anti-inflammatory painkiller together can suddenly reduce blood flow to the kidneys, especially with heat, fever, vomiting or diarrhoea.",
              ar: "{list}: دواء الضغط مع مدر البول ومسكن الالتهاب معاً قد يقلل تدفق الدم إلى الكلى فجأة، خاصة مع الحر أو الحمى أو القيء أو الإسهال.",
            },
            { list: names(all) },
          ),
          action: {
            en: "Don't stop any medicine on your own. Ask your doctor or pharmacist soon whether the painkiller can be changed, for example to paracetamol.",
            ar: "لا توقف أي دواء من تلقاء نفسك. اسأل طبيبك أو الصيدلي قريباً عن إمكانية تغيير المسكن، مثلاً إلى الباراسيتامول.",
          },
          question: fill(
            {
              en: "Is it safe for me to take {nsaid} with my blood-pressure and water tablets, or can I use something else for pain?",
              ar: "هل من الآمن أن أتناول {nsaid} مع أدوية الضغط ومدر البول، أم يمكنني استخدام مسكن آخر؟",
            },
            { nsaid: names(nsaid) },
          ),
          source: "Lapi et al., BMJ 2013: triple therapy associated with ~31% higher AKI risk, highest in the first 30 days",
          involves: all.map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "raas_nsaid",
    describe: "ACE inhibitor/ARB + NSAID (no diuretic) → kidney function and potassium",
    run: ({ meds }) => {
      const raas = withClass(meds, "acei", "arb");
      const nsaid = withClass(meds, "nsaid");
      const diu = withClass(meds, "loop_diuretic", "thiazide", "k_sparing_diuretic");
      if (!raas.length || !nsaid.length || diu.length) return [];
      return [
        {
          id: "raas_nsaid",
          severity: "moderate",
          category: "drug_interaction",
          title: { en: "Blood-pressure tablet + anti-inflammatory painkiller", ar: "دواء الضغط مع مسكن الالتهاب" },
          rationale: fill(
            {
              en: "{list}: together they can reduce kidney function and raise potassium, and the painkiller can weaken the blood-pressure medicine.",
              ar: "{list}: معاً قد يضعفان وظائف الكلى ويرفعان البوتاسيوم، وقد يقلل المسكن من فعالية دواء الضغط.",
            },
            { list: names([...raas, ...nsaid]) },
          ),
          action: {
            en: "Use the painkiller for the shortest time possible and drink enough water. Ask whether paracetamol would be safer for you.",
            ar: "استخدم المسكن لأقصر مدة ممكنة واشرب كمية كافية من الماء، واسأل إن كان الباراسيتامول أكثر أماناً لك.",
          },
          question: {
            en: "Should my kidney function and potassium be checked while I take a painkiller with my blood-pressure medicine?",
            ar: "هل يجب فحص وظائف الكلى والبوتاسيوم أثناء تناولي المسكن مع دواء الضغط؟",
          },
          source: "NSAIDs reduce renal prostaglandins; combination with RAAS blockers raises AKI and hyperkalaemia risk (BNF interaction)",
          involves: [...raas, ...nsaid].map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "dual_raas",
    describe: "ACE inhibitor + ARB together (dual RAAS blockade)",
    run: ({ meds }) => {
      const acei = withClass(meds, "acei");
      const arb = withClass(meds, "arb");
      if (!acei.length || !arb.length) return [];
      return [
        {
          id: "dual_raas",
          severity: "major",
          category: "duplicate_therapy",
          title: { en: "Two medicines that act on the same blood-pressure system", ar: "دواءان يعملان على نفس جهاز ضغط الدم" },
          rationale: fill(
            {
              en: "{list}: taking an ACE inhibitor and an ARB together raises the risk of kidney injury and high potassium without extra benefit for most people.",
              ar: "{list}: تناول مثبط ACE مع حاصر ARB معاً يزيد خطر إصابة الكلى وارتفاع البوتاسيوم دون فائدة إضافية لمعظم المرضى.",
            },
            { list: names([...acei, ...arb]) },
          ),
          action: {
            en: "Check with your doctor that you are meant to take both. Don't stop either on your own.",
            ar: "تأكد مع طبيبك أنه يقصد أن تتناول الدواءين معاً، ولا توقف أياً منهما من تلقاء نفسك.",
          },
          question: { en: "Am I supposed to take both of these blood-pressure medicines?", ar: "هل يُفترض أن أتناول دواءي الضغط هذين معاً؟" },
          source: "ONTARGET (2008), VA NEPHRON-D (2013): dual RAAS blockade increased hyperkalaemia and AKI",
          involves: [...acei, ...arb].map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "levothyroxine_absorption",
    describe: "Levothyroxine + calcium or iron → separate by 4 hours",
    run: ({ meds }) => {
      const levo = withClass(meds, "levothyroxine");
      const binders = withClass(meds, "calcium", "iron");
      if (!levo.length || !binders.length) return [];
      return [
        {
          id: "levothyroxine_absorption",
          severity: "moderate",
          category: "timing_conflict",
          title: { en: "Keep your thyroid tablet away from calcium/iron", ar: "افصل دواء الغدة الدرقية عن الكالسيوم والحديد" },
          rationale: fill(
            {
              en: "{binders} can stop {levo} being absorbed if taken close together, so the thyroid dose stops working properly.",
              ar: "قد يمنع {binders} امتصاص {levo} إذا أُخذا في وقت متقارب، فلا تعمل جرعة الغدة بشكل صحيح.",
            },
            { binders: names(binders), levo: names(levo) },
          ),
          action: {
            en: "Take the thyroid tablet alone first thing in the morning, and take calcium or iron at least 4 hours later (for example with lunch or dinner).",
            ar: "تناول دواء الغدة وحده أول الصباح، وتناول الكالسيوم أو الحديد بعده بـ 4 ساعات على الأقل (مثلاً مع الغداء أو العشاء).",
          },
          question: {
            en: "Is my thyroid dose right, given I was taking calcium/iron at the same time?",
            ar: "هل جرعة الغدة مناسبة لي، علماً أنني كنت أتناول الكالسيوم أو الحديد في نفس الوقت؟",
          },
          source: "Levothyroxine prescribing information: separate from calcium carbonate and iron by at least 4 hours",
          involves: [...levo, ...binders].map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "statin_macrolide",
    describe: "Simvastatin/atorvastatin + clarithromycin → muscle damage risk",
    run: ({ meds }) => {
      const statins = withClass(meds, "statin_cyp3a4");
      const macro = withClass(meds, "macrolide_strong_cyp3a4");
      if (!statins.length || !macro.length) return [];
      const simva = statins.some((s) => s.drug?.generic === "simvastatin");
      return [
        {
          id: "statin_macrolide",
          severity: simva ? "major" : "moderate",
          category: "drug_interaction",
          title: { en: "Cholesterol tablet + antibiotic: muscle risk", ar: "دواء الكوليسترول مع المضاد الحيوي: خطر على العضلات" },
          rationale: fill(
            {
              en: "{macro} raises the level of {statin} in the blood, which can cause muscle pain and, rarely, serious muscle damage.",
              ar: "يرفع {macro} مستوى {statin} في الدم، مما قد يسبب آلام العضلات ونادراً تلفاً شديداً فيها.",
            },
            { macro: names(macro), statin: names(statins) },
          ),
          action: simva
            ? {
                en: "These two should not be taken together. Contact your doctor or pharmacist before the next dose; often the statin is paused during the antibiotic course.",
                ar: "لا يجب تناول هذين الدواءين معاً. تواصل مع طبيبك أو الصيدلي قبل الجرعة التالية؛ غالباً يتم إيقاف دواء الكوليسترول مؤقتاً خلال فترة المضاد الحيوي.",
              }
            : {
                en: "Ask your doctor or pharmacist whether to pause or lower the statin while you take the antibiotic. Report unexplained muscle pain.",
                ar: "اسأل طبيبك أو الصيدلي إن كان يجب إيقاف دواء الكوليسترول مؤقتاً أو تخفيضه أثناء المضاد الحيوي، وأبلغ عن أي ألم عضلي غير مبرر.",
              },
          question: {
            en: "Should I pause my cholesterol medicine while I'm on this antibiotic?",
            ar: "هل يجب أن أوقف دواء الكوليسترول مؤقتاً أثناء تناول هذا المضاد الحيوي؟",
          },
          source: "FDA statin labelling: simvastatin contraindicated with strong CYP3A4 inhibitors; atorvastatin dose limit with clarithromycin",
          involves: [...statins, ...macro].map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "antithrombotic_nsaid",
    describe: "Antiplatelet/anticoagulant + NSAID → bleeding risk",
    run: ({ meds }) => {
      const thin = withClass(meds, "antiplatelet", "anticoagulant");
      const nsaid = withClass(meds, "nsaid");
      if (!thin.length || !nsaid.length) return [];
      return [
        {
          id: "antithrombotic_nsaid",
          severity: "major",
          category: "drug_interaction",
          title: { en: "Blood thinner + anti-inflammatory painkiller: bleeding risk", ar: "مميع الدم مع مسكن الالتهاب: خطر النزيف" },
          rationale: fill(
            {
              en: "{list}: together they raise the risk of stomach bleeding.",
              ar: "{list}: معاً يزيدان خطر نزيف المعدة.",
            },
            { list: names([...thin, ...nsaid]) },
          ),
          action: {
            en: "Ask your doctor or pharmacist for a safer painkiller. Seek help urgently for black stools or vomiting blood.",
            ar: "اسأل طبيبك أو الصيدلي عن مسكن أكثر أماناً، واطلب المساعدة فوراً عند ظهور براز أسود أو تقيؤ دم.",
          },
          question: {
            en: "Which painkiller is safe with my blood thinner? Do I need stomach protection?",
            ar: "ما المسكن الآمن مع مميع الدم؟ وهل أحتاج دواء لحماية المعدة؟",
          },
          source: "AGS Beers Criteria 2023; NICE: NSAIDs with antiplatelets/anticoagulants increase GI bleeding",
          involves: [...thin, ...nsaid].map((m) => m.rawName),
        },
      ];
    },
  },
  {
    id: "duplicates",
    describe: "Same ingredient twice, or two drugs from the same class",
    run: ({ meds }) => {
      const out: ClinicalAlert[] = [];
      const byIngredient = new Map<string, EvaluatedMedication[]>();
      for (const m of meds) for (const ing of m.drug?.ingredients ?? []) byIngredient.set(ing, [...(byIngredient.get(ing) ?? []), m]);
      const flagged = new Set<string>();
      for (const [ing, list] of byIngredient) {
        if (list.length < 2) continue;
        list.forEach((m) => flagged.add(m.rawName));
        out.push({
          id: `dup_ingredient_${ing}`,
          severity: "major",
          category: "duplicate_therapy",
          title: { en: `Same medicine twice: ${ing}`, ar: `نفس الدواء مرتين: ${ing}` },
          rationale: fill(
            {
              en: "{list} all contain {ing}. Taking them together can mean a double dose.",
              ar: "{list} تحتوي كلها على {ing}، وتناولها معاً قد يعني جرعة مضاعفة.",
            },
            { list: names(list), ing },
          ),
          action: {
            en: "Don't take these together until your doctor or pharmacist confirms which one to keep.",
            ar: "لا تتناولها معاً حتى يؤكد لك الطبيب أو الصيدلي أيها تستمر عليه.",
          },
          question: { en: `Should I be taking ${names(list)} at the same time?`, ar: `هل يجب أن أتناول ${names(list)} في نفس الوقت؟` },
          source: "Duplicate ingredient check (registry ingredient match)",
          involves: list.map((m) => m.rawName),
        });
      }
      const CLASSES: [DrugClass[], L10n][] = [
        [["nsaid"], { en: "two anti-inflammatory painkillers", ar: "مسكنان مضادان للالتهاب" }],
        [["statin_cyp3a4", "statin_other"], { en: "two cholesterol tablets (statins)", ar: "دواءان للكوليسترول (ستاتين)" }],
        [["ppi"], { en: "two stomach-acid tablets", ar: "دواءان لحموضة المعدة" }],
        [["anticoagulant"], { en: "two blood thinners", ar: "دواءان مميعان للدم" }],
        [["acei"], { en: "two ACE inhibitors", ar: "دواءان من مثبطات ACE" }],
        [["arb"], { en: "two ARB blood-pressure tablets", ar: "دواءان من حاصرات ARB" }],
      ];
      for (const [cls, label] of CLASSES) {
        const list = withClass(meds, ...cls);
        const distinct = new Set(list.map((m) => m.drug!.generic));
        if (distinct.size < 2 || list.every((m) => flagged.has(m.rawName))) continue;
        out.push({
          id: `dup_class_${cls[0]}`,
          severity: cls[0] === "nsaid" || cls[0] === "anticoagulant" ? "major" : "moderate",
          category: "duplicate_therapy",
          title: { en: `Duplicate therapy: ${label.en}`, ar: `علاج مكرر: ${label.ar}` },
          rationale: fill(
            {
              en: "{list} do the same job. Together they add side effects without more benefit.",
              ar: "{list} تقوم بنفس الوظيفة، وتناولها معاً يزيد الآثار الجانبية دون فائدة إضافية.",
            },
            { list: names(list) },
          ),
          action: {
            en: "Ask your doctor or pharmacist which one you should keep taking.",
            ar: "اسأل طبيبك أو الصيدلي أيهما يجب أن تستمر عليه.",
          },
          question: { en: `Do I need both ${names(list)}?`, ar: `هل أحتاج إلى ${names(list)} معاً؟` },
          source: "Same-class duplicate check (registry drug class)",
          involves: list.map((m) => m.rawName),
        });
      }
      return out;
    },
  },
  {
    id: "metformin_egfr",
    describe: "Metformin + eGFR <45 (dose review) or <30 (contraindicated)",
    run: ({ meds, labs }) => {
      const met = withClass(meds, "metformin");
      const egfr = labs.get("egfr");
      if (!met.length || !egfr || egfr.si === null || egfr.si >= 45) return [];
      const severe = egfr.si < 30;
      const v = `${Math.round(egfr.si)}`;
      return [
        {
          id: "metformin_egfr",
          severity: severe ? "major" : "moderate",
          category: "renal_caution",
          title: severe
            ? { en: `Metformin with low kidney function (eGFR ${v})`, ar: `ميتفورمين مع ضعف وظائف الكلى (eGFR ${v})` }
            : { en: `Metformin dose check needed (eGFR ${v})`, ar: `يلزم مراجعة جرعة الميتفورمين (eGFR ${v})` },
          rationale: severe
            ? {
                en: "Metformin is not recommended when eGFR is below 30 because it can build up in the body.",
                ar: "لا يُنصح بالميتفورمين عندما يكون eGFR أقل من 30 لأنه قد يتراكم في الجسم.",
              }
            : {
                en: "With eGFR between 30 and 44, the metformin dose usually needs to be reviewed and often lowered.",
                ar: "عندما يكون eGFR بين 30 و44، تحتاج جرعة الميتفورمين عادة إلى مراجعة وغالباً إلى تخفيض.",
              },
          action: severe
            ? {
                en: "Contact your doctor soon to review this medicine. Don't stop it on your own.",
                ar: "تواصل مع طبيبك قريباً لمراجعة هذا الدواء، ولا توقفه من تلقاء نفسك.",
              }
            : {
                en: "Mention this result at your next visit so the dose can be checked.",
                ar: "اذكر هذه النتيجة في زيارتك القادمة ليتم التحقق من الجرعة.",
              },
          question: {
            en: `My eGFR is ${v}. Is my metformin dose still right for my kidneys?`,
            ar: `نتيجة eGFR لدي ${v}. هل ما زالت جرعة الميتفورمين مناسبة لكليتي؟`,
          },
          source: "FDA metformin labelling (2016): contraindicated eGFR <30; initiation not recommended 30–45; reassess below 45",
          involves: [...met.map((m) => m.rawName), "egfr"],
        },
      ];
    },
  },
  {
    id: "nsaid_low_egfr",
    describe: "NSAID with eGFR <60",
    run: ({ meds, labs }) => {
      const nsaid = withClass(meds, "nsaid");
      const egfr = labs.get("egfr");
      if (!nsaid.length || !egfr || egfr.si === null || egfr.si >= 60) return [];
      const v = `${Math.round(egfr.si)}`;
      return [
        {
          id: "nsaid_low_egfr",
          severity: egfr.si < 30 ? "major" : "moderate",
          category: "renal_caution",
          title: { en: `Anti-inflammatory painkiller with reduced kidney function (eGFR ${v})`, ar: `مسكن الالتهاب مع انخفاض وظائف الكلى (eGFR ${v})` },
          rationale: fill(
            {
              en: "{list} can further reduce kidney function when the kidneys are already working less well.",
              ar: "قد يُضعف {list} وظائف الكلى أكثر عندما تكون الكلى تعمل بكفاءة أقل أصلاً.",
            },
            { list: names(nsaid) },
          ),
          action: {
            en: "Ask your doctor whether you should avoid this painkiller and what to use instead.",
            ar: "اسأل طبيبك إن كان يجب تجنب هذا المسكن وما البديل المناسب.",
          },
          question: { en: "With my kidney result, which painkillers are safe for me?", ar: "مع نتيجة الكلى لدي، ما المسكنات الآمنة لي؟" },
          source: "KDIGO 2012 CKD guideline: avoid prolonged NSAIDs with GFR <60; avoid with GFR <30",
          involves: [...nsaid.map((m) => m.rawName), "egfr"],
        },
      ];
    },
  },
  {
    id: "drug_hyperkalemia",
    describe: "Potassium-raising medicine + high potassium result",
    run: ({ meds, labs }) => {
      const k = labs.get("potassium");
      const raisers = withClass(meds, "acei", "arb", "k_sparing_diuretic");
      if (!k || !raisers.length || (k.status !== "high" && k.status !== "critical_high")) return [];
      return [
        {
          id: "drug_hyperkalemia",
          severity: "major",
          category: "drug_interaction",
          title: { en: "Some of your medicines can raise potassium", ar: "بعض أدويتك قد ترفع البوتاسيوم" },
          rationale: fill(
            {
              en: "Your potassium is high, and {list} can push it higher.",
              ar: "البوتاسيوم لديك مرتفع، و{list} قد ترفعه أكثر.",
            },
            { list: names(raisers) },
          ),
          action: {
            en: "Tell your doctor about this result today. Don't take potassium supplements or salt substitutes.",
            ar: "أخبر طبيبك بهذه النتيجة اليوم، ولا تتناول مكملات البوتاسيوم أو بدائل الملح.",
          },
          question: {
            en: "Should my blood-pressure or water tablets be changed because of my potassium level?",
            ar: "هل يجب تغيير أدوية الضغط أو مدر البول بسبب مستوى البوتاسيوم لدي؟",
          },
          source: "ACE inhibitors, ARBs and potassium-sparing diuretics reduce renal potassium excretion (prescribing information)",
          involves: [...raisers.map((m) => m.rawName), "potassium"],
        },
      ];
    },
  },
  {
    id: "acute_creatinine_rise",
    describe: "Creatinine ≥1.5× previous result (KDIGO AKI criterion)",
    run: ({ labs, priorCreatinine }) => {
      const cr = labs.get("creatinine");
      if (!cr || cr.si === null || !priorCreatinine) return [];
      const ratio = cr.si / priorCreatinine.si;
      const rise = cr.si - priorCreatinine.si;
      const within48h = priorCreatinine.daysBefore !== null && priorCreatinine.daysBefore <= 2;
      if (ratio < 1.5 && !(within48h && rise >= 26.5)) return [];
      return [
        {
          id: "acute_creatinine_rise",
          severity: "major",
          category: "renal_caution",
          title: {
            en: `Kidney result rose quickly (creatinine ×${ratio.toFixed(1)})`,
            ar: `ارتفاع سريع في نتيجة الكلى (الكرياتينين ×${ratio.toFixed(1)})`,
          },
          rationale: {
            en: `Creatinine went from ${Math.round(priorCreatinine.si)} to ${Math.round(cr.si)} µmol/L. A rise of 1.5 times or more can be a sign of sudden kidney injury, for example from dehydration or medicines.`,
            ar: `ارتفع الكرياتينين من ${Math.round(priorCreatinine.si)} إلى ${Math.round(cr.si)} ميكرومول/لتر. الارتفاع بمقدار 1.5 مرة أو أكثر قد يدل على إصابة مفاجئة في الكلى، مثلاً بسبب الجفاف أو الأدوية.`,
          },
          action: {
            en: "Contact your doctor today. Drink fluids unless you were told to limit them.",
            ar: "تواصل مع طبيبك اليوم، واشرب السوائل ما لم يُطلب منك تقليلها.",
          },
          question: {
            en: "My creatinine rose quickly. Do any of my medicines need to be paused until my kidneys recover?",
            ar: "ارتفع الكرياتينين لدي بسرعة. هل يجب إيقاف بعض أدويتي مؤقتاً حتى تتعافى الكلى؟",
          },
          source: "KDIGO 2012 AKI definition: creatinine ≥1.5× baseline within 7 days, or rise ≥26.5 µmol/L within 48 h",
          involves: ["creatinine"],
        },
      ];
    },
  },
];

export function runRules(c: Ctx): ClinicalAlert[] {
  const out: ClinicalAlert[] = [];
  for (const rule of RULES) {
    const fired = rule.run(c);
    c.audit.push({
      stage: "rule",
      text: `${fired.length ? "FIRED" : "checked"}: ${rule.describe}${fired.length ? ` → ${fired.map((a) => a.severity).join(", ")}` : ""}`,
      ok: fired.length === 0,
    });
    out.push(...fired);
  }
  return out;
}
