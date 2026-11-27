// Biomarker reference data. CLINICIAN REVIEW REQUIRED before any real-world use.
// All ranges are stored in SI units. Bands are read low -> high: a value falls in the
// first band whose `max` it is below (or equal to, when `incl` is true).
// Critical ("panic") values marked "plan default" come from the ShifaClear plan and
// should be checked against the local lab's critical value list.
// LOINC codes are representative (mass vs. molar variants exist); verify per lab.
import type { Band, BiomarkerDef } from "./types";

const ADULT = "Typical adult laboratory reference interval; confirm against the reporting lab";

const CORE: BiomarkerDef[] = [
  // ---------------- Glycemic ----------------
  {
    id: "hba1c",
    loinc: "4548-4",
    system: "glycemic",
    label: { en: "HbA1c", ar: "السكر التراكمي (HbA1c)" },
    aliases: ["hba1c", "a1c", "hb a1c", "glycated hemoglobin", "glycosylated hemoglobin", "glycated haemoglobin", "hemoglobin a1c", "haemoglobin a1c"],
    siUnit: "%",
    usUnit: "%",
    toUS: 1,
    toSI: 1,
    siAliases: ["%", "percent", "%ngsp"],
    usAliases: [],
    extraUnits: [{ aliases: ["mmol/mol"], toSI: (v) => v / 10.929 + 2.15, label: "IFCC mmol/mol → NGSP % (÷10.929 + 2.15)" }],
    decimals: { SI: 1, US: 1 },
    variants: [{ bands: [{ status: "normal", max: 5.7 }, { status: "borderline_high", max: 6.5 }, { status: "high" }] }],
    plausible: [3, 20],
    display: [4, 12],
    lowerIsBetter: true,
    source: "ADA Standards of Care: <5.7% normal, 5.7–6.4% prediabetes, ≥6.5% diabetes range",
    about: {
      en: "Your average blood sugar over the last 2–3 months.",
      ar: "متوسط السكر في الدم خلال آخر شهرين إلى ثلاثة أشهر.",
    },
  },
  {
    id: "glucose_fasting",
    loinc: "1558-6",
    system: "glycemic",
    label: { en: "Fasting glucose", ar: "السكر الصائم" },
    aliases: ["fbs", "fbg", "fpg", "fasting glucose", "fasting blood sugar", "fasting blood glucose", "fasting plasma glucose", "glucose fasting", "glucose fasting plasma"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 18.016,
    toSI: 1 / 18.016,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 1, US: 0 },
    variants: [
      {
        bands: [
          { status: "critical_low", max: 3.0, incl: true },
          { status: "low", max: 3.9 },
          { status: "normal", max: 5.6 },
          { status: "borderline_high", max: 7.0 },
          { status: "high", max: 22.2 },
          { status: "critical_high" },
        ],
      },
    ],
    plausible: [0.5, 60],
    display: [2, 15],
    lowerIsBetter: true,
    source: "ADA: 5.6–6.9 mmol/L impaired fasting glucose, ≥7.0 diabetes range. Critical ≤3.0 / ≥22.2: plan default",
    about: {
      en: "The sugar in your blood after not eating for at least 8 hours.",
      ar: "نسبة السكر في الدم بعد الصيام عن الطعام 8 ساعات على الأقل.",
    },
  },
  {
    id: "glucose_random",
    loinc: "2345-7",
    system: "glycemic",
    label: { en: "Glucose (random)", ar: "السكر العشوائي" },
    aliases: ["glucose", "glu", "rbs", "random blood sugar", "random glucose", "blood glucose", "glucose random"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 18.016,
    toSI: 1 / 18.016,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 1, US: 0 },
    variants: [
      {
        bands: [
          { status: "critical_low", max: 3.0, incl: true },
          { status: "low", max: 3.9 },
          { status: "normal", max: 7.8 },
          { status: "borderline_high", max: 11.1 },
          { status: "high", max: 22.2 },
          { status: "critical_high" },
        ],
      },
    ],
    plausible: [0.5, 60],
    display: [2, 20],
    lowerIsBetter: true,
    source: "Random glucose ≥11.1 mmol/L is in the diabetes range (ADA). Critical ≤3.0 / ≥22.2: plan default",
    about: {
      en: "The sugar in your blood at the time of the test, whether or not you had eaten.",
      ar: "نسبة السكر في الدم وقت الفحص، سواء كنت قد أكلت أم لا.",
    },
  },

  // ---------------- Lipids ----------------
  {
    id: "total_cholesterol",
    loinc: "2093-3",
    system: "lipids",
    label: { en: "Total cholesterol", ar: "الكوليسترول الكلي" },
    aliases: ["total cholesterol", "cholesterol", "cholesterol total", "chol", "tc", "t chol"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 38.67,
    toSI: 1 / 38.67,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 1, US: 0 },
    variants: [{ bands: [{ status: "normal", max: 5.2 }, { status: "borderline_high", max: 6.2 }, { status: "high" }] }],
    plausible: [1, 25],
    display: [2.5, 8],
    lowerIsBetter: true,
    source: "NCEP ATP III: <5.2 mmol/L desirable, 5.2–6.1 borderline high, ≥6.2 high",
    about: { en: "All the cholesterol (fat) carried in your blood.", ar: "كل الكوليسترول (الدهون) الموجود في الدم." },
  },
  {
    id: "ldl",
    loinc: "13457-7",
    system: "lipids",
    label: { en: "LDL cholesterol", ar: "الكوليسترول الضار (LDL)" },
    aliases: ["ldl", "ldl c", "ldl cholesterol", "ldl chol", "ldl calculated", "ldl cholesterol calculated", "ldl direct", "low density lipoprotein"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 38.67,
    toSI: 1 / 38.67,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 1, US: 0 },
    variants: [{ bands: [{ status: "normal", max: 3.4 }, { status: "borderline_high", max: 4.1 }, { status: "high" }] }],
    plausible: [0.1, 20],
    display: [1, 6],
    lowerIsBetter: true,
    source: "NCEP ATP III population cut-offs (3.4–4.0 borderline high, ≥4.1 high). Personal targets are lower with diabetes or heart disease",
    about: {
      en: "The 'bad' cholesterol that can build up in blood vessels.",
      ar: "الكوليسترول «الضار» الذي قد يتراكم في جدران الأوعية الدموية.",
    },
  },
  {
    id: "hdl",
    loinc: "2085-9",
    system: "lipids",
    label: { en: "HDL cholesterol", ar: "الكوليسترول النافع (HDL)" },
    aliases: ["hdl", "hdl c", "hdl cholesterol", "hdl chol", "high density lipoprotein"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 38.67,
    toSI: 1 / 38.67,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 2, US: 0 },
    variants: [
      { sex: "male", bands: [{ status: "low", max: 1.0 }, { status: "normal" }] },
      { sex: "female", bands: [{ status: "low", max: 1.3 }, { status: "normal" }] },
    ],
    plausible: [0.1, 5],
    display: [0.4, 2.5],
    lowerIsBetter: false,
    source: "NCEP ATP III / IDF: low HDL <1.0 mmol/L (men), <1.3 mmol/L (women)",
    about: {
      en: "The 'good' cholesterol that helps clear fat from your blood vessels.",
      ar: "الكوليسترول «النافع» الذي يساعد على تنظيف الأوعية الدموية من الدهون.",
    },
  },
  {
    id: "triglycerides",
    loinc: "2571-8",
    system: "lipids",
    label: { en: "Triglycerides", ar: "الدهون الثلاثية" },
    aliases: ["triglycerides", "triglyceride", "tg", "trig", "trigs"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 88.57,
    toSI: 1 / 88.57,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 1, US: 0 },
    variants: [{ bands: [{ status: "normal", max: 1.7 }, { status: "borderline_high", max: 2.3 }, { status: "high" }] }],
    plausible: [0.1, 60],
    display: [0.3, 5],
    lowerIsBetter: true,
    source: "NCEP ATP III: <1.7 mmol/L normal, 1.7–2.2 borderline high, ≥2.3 high",
    about: {
      en: "A type of fat in your blood that rises with sugar, sweets and large meals.",
      ar: "نوع من الدهون في الدم يرتفع مع السكريات والحلويات والوجبات الكبيرة.",
    },
  },

  // ---------------- Renal & electrolytes ----------------
  {
    id: "creatinine",
    loinc: "2160-0",
    system: "renal",
    label: { en: "Creatinine", ar: "الكرياتينين" },
    aliases: ["creatinine", "creat", "cr", "s creatinine", "serum creatinine", "creatinine serum", "scr"],
    siUnit: "µmol/L",
    usUnit: "mg/dL",
    toUS: 1 / 88.4,
    toSI: 88.4,
    siAliases: ["umol/l", "micromol/l"],
    usAliases: [],
    decimals: { SI: 0, US: 2 },
    variants: [
      { sex: "male", bands: [{ status: "low", max: 62 }, { status: "normal", max: 106, incl: true }, { status: "high" }] },
      { sex: "female", bands: [{ status: "low", max: 44 }, { status: "normal", max: 80, incl: true }, { status: "high" }] },
    ],
    plausible: [10, 2500],
    display: [30, 300],
    lowerIsBetter: true,
    source: ADULT + ". No fixed critical value: an acute rise is checked against prior results (KDIGO)",
    about: {
      en: "A waste product your kidneys filter out. Higher levels can mean the kidneys are working less well.",
      ar: "مادة فضلات تنقّيها الكليتان من الدم. ارتفاعها قد يعني أن الكلى تعمل بكفاءة أقل.",
    },
  },
  {
    id: "egfr",
    loinc: "98979-8",
    system: "renal",
    label: { en: "eGFR (kidney function)", ar: "معدل الترشيح الكلوي (eGFR)" },
    aliases: ["egfr", "gfr", "estimated gfr", "egfr ckd epi", "estimated glomerular filtration rate"],
    siUnit: "mL/min/1.73m²",
    usUnit: "mL/min/1.73m²",
    toUS: 1,
    toSI: 1,
    siAliases: ["ml/min/1.73m2", "ml/min/1.73m²", "ml/min/1.73", "ml/min", "ml/min/1.73sqm"],
    usAliases: [],
    decimals: { SI: 0, US: 0 },
    variants: [{ bands: [{ status: "low", max: 60 }, { status: "borderline_low", max: 90 }, { status: "normal" }] }],
    plausible: [1, 200],
    display: [0, 120],
    lowerIsBetter: false,
    source: "KDIGO 2012 GFR categories: G1 ≥90, G2 60–89, G3a 45–59, G3b 30–44, G4 15–29, G5 <15",
    about: {
      en: "How well your kidneys filter blood. Higher is better; above 90 is normal.",
      ar: "مدى كفاءة الكليتين في تنقية الدم. كلما ارتفع كان أفضل، وفوق 90 يعتبر طبيعياً.",
    },
  },
  {
    id: "potassium",
    loinc: "2823-3",
    system: "renal",
    label: { en: "Potassium", ar: "البوتاسيوم" },
    aliases: ["potassium", "k", "k+", "serum potassium", "potassium serum"],
    siUnit: "mmol/L",
    usUnit: "mEq/L",
    toUS: 1,
    toSI: 1,
    siAliases: [],
    usAliases: ["meq/l"],
    decimals: { SI: 1, US: 1 },
    variants: [
      {
        bands: [
          { status: "critical_low", max: 2.8, incl: true },
          { status: "low", max: 3.5 },
          { status: "normal", max: 5.1, incl: true },
          { status: "high", max: 6.0 },
          { status: "critical_high" },
        ],
      },
    ],
    plausible: [1, 12],
    display: [2, 7.5],
    source: ADULT + ". Critical ≤2.8 / ≥6.0 mmol/L: plan default",
    about: {
      en: "A salt that keeps your heart and muscles working. Too high or too low can upset the heart rhythm.",
      ar: "ملح يحافظ على عمل القلب والعضلات. ارتفاعه أو انخفاضه الشديد قد يؤثر على نظم القلب.",
    },
  },
  {
    id: "sodium",
    loinc: "2951-2",
    system: "renal",
    label: { en: "Sodium", ar: "الصوديوم" },
    aliases: ["sodium", "na", "na+", "serum sodium", "sodium serum"],
    siUnit: "mmol/L",
    usUnit: "mEq/L",
    toUS: 1,
    toSI: 1,
    siAliases: [],
    usAliases: ["meq/l"],
    decimals: { SI: 0, US: 0 },
    variants: [
      {
        bands: [
          { status: "critical_low", max: 125, incl: true },
          { status: "low", max: 135 },
          { status: "normal", max: 145, incl: true },
          { status: "high", max: 155 },
          { status: "critical_high" },
        ],
      },
    ],
    plausible: [90, 200],
    display: [115, 165],
    source: ADULT + ". Critical ≤125 / ≥155 mmol/L: plan default",
    about: {
      en: "A salt that controls the water balance in your body.",
      ar: "ملح يتحكم في توازن الماء داخل الجسم.",
    },
  },
  {
    id: "urea",
    loinc: "22664-7",
    system: "renal",
    label: { en: "Urea", ar: "اليوريا" },
    aliases: ["urea", "serum urea", "bun", "blood urea nitrogen", "urea nitrogen"],
    siUnit: "mmol/L",
    usUnit: "mg/dL (BUN)",
    toUS: 2.801,
    toSI: 1 / 2.801,
    siAliases: [],
    usAliases: [],
    // mg/dL is ambiguous: BUN (nitrogen only) vs. urea. Decide from the printed name.
    customToSI: (value, unit, name) => {
      if (unit !== "mg/dl") return null;
      return /bun|nitrogen/.test(name)
        ? { si: value / 2.801, label: "BUN mg/dL → urea mmol/L (÷2.801)" }
        : { si: value / 6.006, label: "Urea mg/dL → urea mmol/L (÷6.006)" };
    },
    decimals: { SI: 1, US: 0 },
    variants: [{ bands: [{ status: "low", max: 2.5 }, { status: "normal", max: 7.8, incl: true }, { status: "high" }] }],
    plausible: [0.3, 100],
    display: [1, 30],
    lowerIsBetter: true,
    source: ADULT,
    about: {
      en: "Another waste product cleared by the kidneys. It also rises when you are dehydrated.",
      ar: "مادة فضلات أخرى تتخلص منها الكليتان، وترتفع أيضاً عند الجفاف.",
    },
  },
  {
    id: "bicarbonate",
    loinc: "1963-8",
    system: "renal",
    label: { en: "Bicarbonate", ar: "البيكربونات" },
    aliases: ["bicarbonate", "hco3", "co2", "total co2", "tco2", "bicarb"],
    siUnit: "mmol/L",
    usUnit: "mEq/L",
    toUS: 1,
    toSI: 1,
    siAliases: [],
    usAliases: ["meq/l"],
    decimals: { SI: 0, US: 0 },
    variants: [{ bands: [{ status: "low", max: 22 }, { status: "normal", max: 29, incl: true }, { status: "high" }] }],
    plausible: [3, 60],
    display: [10, 40],
    source: ADULT,
    about: {
      en: "Shows the acid balance of your blood. Low levels can happen with kidney problems or severe diarrhoea.",
      ar: "يعكس توازن الحموضة في الدم. قد ينخفض مع مشاكل الكلى أو الإسهال الشديد.",
    },
  },
  {
    id: "calcium",
    loinc: "17861-6",
    system: "renal",
    label: { en: "Calcium", ar: "الكالسيوم" },
    aliases: ["calcium", "ca", "serum calcium", "total calcium", "calcium total"],
    siUnit: "mmol/L",
    usUnit: "mg/dL",
    toUS: 4.008,
    toSI: 1 / 4.008,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 2, US: 1 },
    variants: [{ bands: [{ status: "low", max: 2.15 }, { status: "normal", max: 2.55, incl: true }, { status: "high" }] }],
    plausible: [0.5, 5],
    display: [1.6, 3.2],
    source: ADULT + ". Critical calcium values not set: add the local lab's thresholds",
    about: {
      en: "A mineral for bones, nerves and muscles.",
      ar: "معدن مهم للعظام والأعصاب والعضلات.",
    },
  },

  // ---------------- Hematology ----------------
  {
    id: "hemoglobin",
    loinc: "718-7",
    system: "hematology",
    label: { en: "Hemoglobin", ar: "الهيموغلوبين" },
    aliases: ["hemoglobin", "haemoglobin", "hb", "hgb", "hb total"],
    siUnit: "g/L",
    usUnit: "g/dL",
    toUS: 0.1,
    toSI: 10,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 0, US: 1 },
    variants: [
      {
        sex: "male",
        bands: [
          { status: "critical_low", max: 70 },
          { status: "low", max: 130 },
          { status: "normal", max: 170, incl: true },
          { status: "high" },
        ],
      },
      {
        sex: "female",
        bands: [
          { status: "critical_low", max: 70 },
          { status: "low", max: 120 },
          { status: "normal", max: 155, incl: true },
          { status: "high" },
        ],
      },
    ],
    plausible: [20, 250],
    display: [60, 190],
    source: "WHO anaemia thresholds (men <130 g/L, non-pregnant women <120 g/L). Critical <70 g/L: plan default",
    about: {
      en: "The protein in red blood cells that carries oxygen. Low levels mean anaemia.",
      ar: "البروتين الموجود في كريات الدم الحمراء الذي ينقل الأكسجين. انخفاضه يعني فقر الدم.",
    },
  },
  {
    id: "platelets",
    loinc: "777-3",
    system: "hematology",
    label: { en: "Platelets", ar: "الصفائح الدموية" },
    aliases: ["platelets", "platelet count", "plt", "plts", "platelet"],
    siUnit: "×10⁹/L",
    usUnit: "×10³/µL",
    toUS: 1,
    toSI: 1,
    siAliases: ["x10^9/l", "10^9/l", "x10e9/l", "10*9/l", "x109/l", "giga/l"],
    usAliases: ["x10^3/ul", "10^3/ul", "k/ul", "10*3/ul", "x103/ul", "thou/ul"],
    decimals: { SI: 0, US: 0 },
    variants: [
      {
        bands: [
          { status: "critical_low", max: 50 },
          { status: "low", max: 150 },
          { status: "normal", max: 400, incl: true },
          { status: "high" },
        ],
      },
    ],
    plausible: [1, 3000],
    display: [0, 600],
    source: ADULT + ". Critical <50 ×10⁹/L: plan default",
    about: {
      en: "Small cells that help your blood clot and stop bleeding.",
      ar: "خلايا صغيرة تساعد الدم على التجلط ووقف النزيف.",
    },
  },
  {
    id: "wbc",
    loinc: "6690-2",
    system: "hematology",
    label: { en: "White blood cells", ar: "كريات الدم البيضاء" },
    aliases: ["wbc", "white blood cells", "white cell count", "leukocytes", "total leukocyte count", "tlc", "wbc count"],
    siUnit: "×10⁹/L",
    usUnit: "×10³/µL",
    toUS: 1,
    toSI: 1,
    siAliases: ["x10^9/l", "10^9/l", "x10e9/l", "10*9/l", "x109/l", "giga/l"],
    usAliases: ["x10^3/ul", "10^3/ul", "k/ul", "10*3/ul", "x103/ul", "thou/ul"],
    decimals: { SI: 1, US: 1 },
    variants: [{ bands: [{ status: "low", max: 4.0 }, { status: "normal", max: 11.0, incl: true }, { status: "high" }] }],
    plausible: [0.1, 300],
    display: [0, 20],
    source: ADULT,
    about: {
      en: "Cells that fight infection.",
      ar: "خلايا تحارب العدوى.",
    },
  },

  // ---------------- Liver ----------------
  {
    id: "alt",
    loinc: "1742-6",
    system: "liver",
    label: { en: "ALT (liver enzyme)", ar: "إنزيم الكبد (ALT)" },
    aliases: ["alt", "sgpt", "alt sgpt", "alanine aminotransferase", "alanine transaminase"],
    siUnit: "U/L",
    usUnit: "U/L",
    toUS: 1,
    toSI: 1,
    siAliases: ["iu/l", "u/l"],
    usAliases: [],
    decimals: { SI: 0, US: 0 },
    variants: [
      { sex: "male", bands: [{ status: "normal", max: 45, incl: true }, { status: "high" }] },
      { sex: "female", bands: [{ status: "normal", max: 35, incl: true }, { status: "high" }] },
    ],
    plausible: [1, 10000],
    display: [0, 150],
    lowerIsBetter: true,
    source: ADULT,
    about: {
      en: "An enzyme released when liver cells are irritated, for example by fatty liver.",
      ar: "إنزيم يرتفع عندما تتهيج خلايا الكبد، مثلاً بسبب الكبد الدهني.",
    },
  },
  {
    id: "bilirubin",
    loinc: "1975-2",
    system: "liver",
    label: { en: "Bilirubin (total)", ar: "البيليروبين الكلي" },
    aliases: ["bilirubin", "total bilirubin", "bilirubin total", "t bil", "tbil", "t bili"],
    siUnit: "µmol/L",
    usUnit: "mg/dL",
    toUS: 1 / 17.1,
    toSI: 17.1,
    siAliases: ["umol/l", "micromol/l"],
    usAliases: [],
    decimals: { SI: 0, US: 1 },
    variants: [{ bands: [{ status: "normal", max: 21, incl: true }, { status: "high" }] }],
    plausible: [0.5, 1000],
    display: [0, 60],
    lowerIsBetter: true,
    source: ADULT,
    about: {
      en: "A yellow pigment cleared by the liver. High levels can cause yellow eyes or skin.",
      ar: "صبغة صفراء يتخلص منها الكبد. ارتفاعها قد يسبب اصفرار العينين أو الجلد.",
    },
  },

  // ---------------- Endocrine & vitamins ----------------
  {
    id: "vitamin_d",
    loinc: "62292-8",
    system: "endocrine",
    label: { en: "Vitamin D", ar: "فيتامين د" },
    aliases: ["vitamin d", "vit d", "25 oh vitamin d", "25 oh vit d", "25 hydroxy vitamin d", "25 hydroxyvitamin d", "25ohd", "25 oh d", "vitamin d 25 oh", "vitamin d total"],
    siUnit: "nmol/L",
    usUnit: "ng/mL",
    toUS: 1 / 2.496,
    toSI: 2.496,
    siAliases: [],
    usAliases: [],
    decimals: { SI: 0, US: 0 },
    variants: [
      {
        bands: [
          { status: "low", max: 50 },
          { status: "borderline_low", max: 75 },
          { status: "normal", max: 250, incl: true },
          { status: "high" },
        ],
      },
    ],
    plausible: [2, 1000],
    display: [0, 200],
    lowerIsBetter: false,
    source: "Endocrine Society 2011: <50 nmol/L deficiency, 50–74 insufficiency",
    about: {
      en: "A vitamin for strong bones and muscles. Low levels are very common in the UAE because people avoid the sun.",
      ar: "فيتامين مهم لقوة العظام والعضلات. نقصه شائع جداً في الإمارات بسبب قلة التعرض للشمس.",
    },
  },
  {
    id: "tsh",
    loinc: "3016-3",
    system: "endocrine",
    label: { en: "TSH (thyroid)", ar: "هرمون الغدة الدرقية (TSH)" },
    aliases: ["tsh", "thyroid stimulating hormone", "thyrotropin", "tsh 3rd generation", "tsh ultrasensitive"],
    siUnit: "mIU/L",
    usUnit: "µIU/mL",
    toUS: 1,
    toSI: 1,
    siAliases: ["miu/l", "mu/l"],
    usAliases: ["uiu/ml", "uu/ml", "miu/ml"],
    decimals: { SI: 2, US: 2 },
    variants: [{ bands: [{ status: "low", max: 0.4 }, { status: "normal", max: 4.0, incl: true }, { status: "high" }] }],
    plausible: [0.001, 500],
    display: [0, 10],
    source: ADULT,
    about: {
      en: "The signal your brain sends to the thyroid. High TSH usually means an underactive thyroid.",
      ar: "الإشارة التي يرسلها الدماغ إلى الغدة الدرقية. ارتفاعه غالباً يعني خمول الغدة.",
    },
  },
];

// ---------------- Extended panel (compact definitions) ----------------

type Simple = {
  id: string;
  loinc: string;
  system: BiomarkerDef["system"];
  label: [string, string]; // [en, ar]
  about: [string, string];
  aliases: string[];
  siUnit: string;
  usUnit?: string;
  toUS?: number; // SI -> US factor (default 1: same number)
  siAliases?: string[];
  usAliases?: string[];
  decimals?: [number, number];
  bands: Band[] | { male: Band[]; female: Band[] };
  plausible: [number, number];
  display: [number, number];
  lowerIsBetter?: boolean;
  source?: string;
};

function simple(x: Simple): BiomarkerDef {
  const f = x.toUS ?? 1;
  return {
    id: x.id,
    loinc: x.loinc,
    system: x.system,
    label: { en: x.label[0], ar: x.label[1] },
    about: { en: x.about[0], ar: x.about[1] },
    aliases: x.aliases,
    siUnit: x.siUnit,
    usUnit: x.usUnit ?? x.siUnit,
    toUS: f,
    toSI: 1 / f,
    siAliases: x.siAliases ?? [],
    usAliases: x.usAliases ?? [],
    decimals: { SI: x.decimals?.[0] ?? 1, US: x.decimals?.[1] ?? x.decimals?.[0] ?? 1 },
    variants: Array.isArray(x.bands)
      ? [{ bands: x.bands }]
      : [
          { sex: "male", bands: x.bands.male },
          { sex: "female", bands: x.bands.female },
        ],
    plausible: x.plausible,
    display: x.display,
    lowerIsBetter: x.lowerIsBetter,
    source: x.source ?? ADULT,
  };
}

const B = (status: Band["status"], max?: number, incl?: boolean): Band => ({ status, max, incl });
const RANGE = (lo: number, hi: number): Band[] => [B("low", lo), B("normal", hi, true), B("high")];
const COUNT_SI = ["x10^9/l", "10^9/l", "x10e9/l", "10*9/l", "x109/l", "giga/l"];
const COUNT_US = ["x10^3/ul", "10^3/ul", "k/ul", "10*3/ul", "x103/ul", "thou/ul", "/nl"];
const PCT_ABOUT: [string, string] = [
  "This cell type's share of all white blood cells. Doctors mostly look at the absolute count.",
  "نسبة هذا النوع من مجموع كريات الدم البيضاء. ينظر الأطباء غالباً إلى العدد المطلق.",
];

const EXTRA: BiomarkerDef[] = [
  // ----- Full blood count -----
  simple({
    id: "rbc", loinc: "789-8", system: "hematology",
    label: ["Red blood cells (RBC)", "كريات الدم الحمراء (RBC)"],
    about: ["The number of red blood cells, which carry oxygen.", "عدد كريات الدم الحمراء التي تحمل الأكسجين."],
    aliases: ["rbc", "red blood cells", "red blood cell count", "red cell count", "erythrocytes", "rbc count"],
    siUnit: "×10¹²/L", usUnit: "×10⁶/µL",
    siAliases: ["x10^12/l", "10^12/l", "x10e12/l", "10*12/l", "x1012/l", "tera/l"],
    usAliases: ["x10^6/ul", "10^6/ul", "m/ul", "mill/ul", "10*6/ul", "x106/ul", "/pl"],
    decimals: [2, 2],
    bands: { male: RANGE(4.5, 5.9), female: RANGE(4.0, 5.2) },
    plausible: [0.5, 10], display: [3, 7],
  }),
  simple({
    id: "hematocrit", loinc: "4544-3", system: "hematology",
    label: ["Hematocrit", "الهيماتوكريت"],
    about: ["The share of your blood made up of red blood cells.", "نسبة كريات الدم الحمراء من حجم الدم."],
    aliases: ["hematocrit", "haematocrit", "hct", "pcv", "packed cell volume"],
    siUnit: "L/L", usUnit: "%", toUS: 100, decimals: [2, 1],
    bands: { male: RANGE(0.4, 0.52), female: RANGE(0.36, 0.46) },
    plausible: [0.08, 0.8], display: [0.25, 0.6],
  }),
  simple({
    id: "mcv", loinc: "787-2", system: "hematology",
    label: ["MCV (red cell size)", "حجم الكرية الحمراء (MCV)"],
    about: [
      "The average size of your red blood cells. Small cells are common with iron deficiency or thalassaemia trait.",
      "متوسط حجم كريات الدم الحمراء. صغر حجمها شائع مع نقص الحديد أو حمل صفة الثلاسيميا.",
    ],
    aliases: ["mcv", "mean corpuscular volume", "mean cell volume"],
    siUnit: "fL", siAliases: ["fl", "um3", "u3"], decimals: [0, 0],
    bands: RANGE(80, 100), plausible: [40, 150], display: [60, 120],
  }),
  simple({
    id: "mch", loinc: "785-6", system: "hematology",
    label: ["MCH", "MCH"],
    about: ["The average amount of hemoglobin in each red blood cell.", "متوسط كمية الهيموغلوبين في كل كرية حمراء."],
    aliases: ["mch", "mean corpuscular hemoglobin", "mean cell hemoglobin", "mean corpuscular haemoglobin"],
    siUnit: "pg", decimals: [1, 1],
    bands: RANGE(27, 33), plausible: [10, 50], display: [18, 40],
  }),
  simple({
    id: "mchc", loinc: "786-4", system: "hematology",
    label: ["MCHC", "MCHC"],
    about: ["How concentrated the hemoglobin is inside red blood cells.", "تركيز الهيموغلوبين داخل كريات الدم الحمراء."],
    aliases: ["mchc", "mean corpuscular hemoglobin concentration", "mean cell hemoglobin concentration", "mean corpuscular haemoglobin concentration"],
    siUnit: "g/L", usUnit: "g/dL", toUS: 0.1, decimals: [0, 1],
    bands: RANGE(320, 360), plausible: [200, 450], display: [280, 400],
  }),
  simple({
    id: "rdw", loinc: "788-0", system: "hematology",
    label: ["RDW (red cell size variation)", "تباين حجم الكريات الحمراء (RDW)"],
    about: [
      "How much your red blood cells vary in size. It often rises with iron deficiency.",
      "مدى اختلاف أحجام كريات الدم الحمراء، وغالباً يرتفع مع نقص الحديد.",
    ],
    aliases: ["rdw", "rdw cv", "red cell distribution width", "rdw-cv"],
    siUnit: "%", decimals: [1, 1],
    bands: [B("normal", 14.5, true), B("high")], plausible: [5, 40], display: [10, 25], lowerIsBetter: true,
  }),
  simple({
    id: "neutrophils", loinc: "751-8", system: "hematology",
    label: ["Neutrophils", "العدلات"],
    about: ["White cells that fight bacterial infections.", "خلايا بيضاء تحارب العدوى البكتيرية."],
    aliases: ["neutrophils", "neutrophil", "neut", "neutrophils absolute", "absolute neutrophil count", "anc", "neutrophils abs", "neut abs", "polymorphs", "segmented neutrophils"],
    siUnit: "×10⁹/L", usUnit: "×10³/µL", siAliases: COUNT_SI, usAliases: COUNT_US, decimals: [2, 2],
    bands: [B("critical_low", 0.5), B("low", 2.0), B("normal", 7.5, true), B("high")],
    plausible: [0, 200], display: [0, 12],
    source: ADULT + ". Critical <0.5 ×10⁹/L (severe neutropenia): ShifaClear default, review",
  }),
  simple({
    id: "lymphocytes", loinc: "731-0", system: "hematology",
    label: ["Lymphocytes", "الخلايا اللمفاوية"],
    about: ["White cells that fight viruses and make antibodies.", "خلايا بيضاء تحارب الفيروسات وتصنع الأجسام المضادة."],
    aliases: ["lymphocytes", "lymphocyte", "lymph", "lymphs", "lymphocytes absolute", "lymphocytes abs", "absolute lymphocyte count", "alc"],
    siUnit: "×10⁹/L", usUnit: "×10³/µL", siAliases: COUNT_SI, usAliases: COUNT_US, decimals: [2, 2],
    bands: RANGE(1.0, 4.0), plausible: [0, 300], display: [0, 7],
  }),
  simple({
    id: "monocytes", loinc: "742-7", system: "hematology",
    label: ["Monocytes", "الخلايا الوحيدة"],
    about: ["White cells that clean up germs and damaged cells.", "خلايا بيضاء تنظف الجراثيم والخلايا التالفة."],
    aliases: ["monocytes", "monocyte", "mono", "monos", "monocytes absolute", "monocytes abs"],
    siUnit: "×10⁹/L", usUnit: "×10³/µL", siAliases: COUNT_SI, usAliases: COUNT_US, decimals: [2, 2],
    bands: RANGE(0.2, 1.0), plausible: [0, 50], display: [0, 2],
  }),
  simple({
    id: "eosinophils", loinc: "711-2", system: "hematology",
    label: ["Eosinophils", "الحمضات"],
    about: ["White cells involved in allergies and parasite infections.", "خلايا بيضاء لها دور في الحساسية والعدوى الطفيلية."],
    aliases: ["eosinophils", "eosinophil", "eos", "eosinophils absolute", "eosinophils abs", "absolute eosinophil count", "aec"],
    siUnit: "×10⁹/L", usUnit: "×10³/µL", siAliases: COUNT_SI, usAliases: COUNT_US, decimals: [2, 2],
    bands: [B("normal", 0.5, true), B("high")], plausible: [0, 50], display: [0, 1.5],
  }),
  simple({
    id: "basophils", loinc: "704-7", system: "hematology",
    label: ["Basophils", "القعدات"],
    about: ["A small group of white cells involved in allergic reactions.", "مجموعة صغيرة من الخلايا البيضاء لها دور في تفاعلات الحساسية."],
    aliases: ["basophils", "basophil", "baso", "basos", "basophils absolute", "basophils abs"],
    siUnit: "×10⁹/L", usUnit: "×10³/µL", siAliases: COUNT_SI, usAliases: COUNT_US, decimals: [2, 2],
    bands: [B("normal", 0.1, true), B("high")], plausible: [0, 20], display: [0, 0.3],
  }),
  ...(
    [
      ["neutrophils_pct", "770-8", "Neutrophils %", "العدلات %", ["neutrophils %", "neutrophil %", "neut %", "neutrophils percent", "neutrophils pct", "polymorphs %"], 40, 75],
      ["lymphocytes_pct", "736-9", "Lymphocytes %", "الخلايا اللمفاوية %", ["lymphocytes %", "lymphocyte %", "lymph %", "lymphs %", "lymphocytes percent"], 20, 45],
      ["monocytes_pct", "5905-5", "Monocytes %", "الخلايا الوحيدة %", ["monocytes %", "monocyte %", "mono %", "monos %", "monocytes percent"], 2, 10],
      ["eosinophils_pct", "713-8", "Eosinophils %", "الحمضات %", ["eosinophils %", "eosinophil %", "eos %", "eosinophils percent"], 1, 6],
      ["basophils_pct", "706-2", "Basophils %", "القعدات %", ["basophils %", "basophil %", "baso %", "basos %", "basophils percent"], 0, 1],
    ] as const
  ).map(([id, loinc, en, ar, aliases, lo, hi]) =>
    simple({
      id, loinc, system: "hematology", label: [en, ar], about: PCT_ABOUT, aliases: [...aliases],
      siUnit: "%", siAliases: ["percent"], decimals: [1, 1],
      bands: lo > 0 ? RANGE(lo, hi) : [B("normal", hi, true), B("high")],
      plausible: [0, 100], display: [0, Math.min(100, hi * 2)],
    }),
  ),

  // ----- Iron, vitamins, inflammation -----
  simple({
    id: "ferritin", loinc: "2276-4", system: "hematology",
    label: ["Ferritin (iron stores)", "الفيريتين (مخزون الحديد)"],
    about: ["Shows how much iron your body has stored. Low ferritin means iron deficiency.", "يبين كمية الحديد المخزنة في الجسم. انخفاضه يعني نقص الحديد."],
    aliases: ["ferritin", "serum ferritin", "ferritin serum"],
    siUnit: "µg/L", usUnit: "ng/mL", siAliases: ["ug/l", "mcg/l"], decimals: [0, 0],
    bands: {
      male: [B("low", 15), B("borderline_low", 30), B("normal", 400, true), B("high")],
      female: [B("low", 15), B("borderline_low", 30), B("normal", 150, true), B("high")],
    },
    plausible: [1, 50000], display: [0, 300],
    lowerIsBetter: false,
    source: "WHO 2020: ferritin <15 µg/L = iron deficiency in adults; 15–30 often treated as low stores. Upper limits: typical adult lab intervals",
  }),
  simple({
    id: "iron", loinc: "2498-4", system: "hematology",
    label: ["Iron", "الحديد"],
    about: ["The iron circulating in your blood today. Ferritin shows the stores better.", "الحديد الموجود في الدم اليوم. الفيريتين يعكس المخزون بشكل أفضل."],
    aliases: ["iron", "serum iron", "fe", "iron serum"],
    siUnit: "µmol/L", usUnit: "µg/dL", toUS: 5.585, siAliases: ["umol/l"], usAliases: ["ug/dl", "mcg/dl"], decimals: [1, 0],
    bands: RANGE(10, 30), plausible: [0.5, 150], display: [0, 45],
  }),
  simple({
    id: "vitamin_b12", loinc: "2132-9", system: "endocrine",
    label: ["Vitamin B12", "فيتامين ب12"],
    about: ["Needed for nerves and making red blood cells.", "ضروري للأعصاب ولتكوين كريات الدم الحمراء."],
    aliases: ["vitamin b12", "vit b12", "b12", "cobalamin", "cyanocobalamin", "vitamin b 12"],
    siUnit: "pmol/L", usUnit: "pg/mL", toUS: 1.355, decimals: [0, 0],
    bands: [B("low", 150), B("normal")], plausible: [10, 10000], display: [0, 800], lowerIsBetter: false,
    source: "Serum B12 <150 pmol/L (≈200 pg/mL) suggests deficiency (BSH 2014)",
  }),
  simple({
    id: "folate", loinc: "2284-8", system: "endocrine",
    label: ["Folate", "حمض الفوليك"],
    about: ["A B vitamin needed to make healthy blood cells.", "فيتامين من مجموعة ب ضروري لتكوين خلايا دم سليمة."],
    aliases: ["folate", "folic acid", "serum folate", "folate serum"],
    siUnit: "nmol/L", usUnit: "ng/mL", toUS: 1 / 2.266, decimals: [1, 1],
    bands: [B("low", 6.8), B("normal")], plausible: [0.5, 200], display: [0, 50], lowerIsBetter: false,
    source: "WHO: serum folate <6.8 nmol/L (3 ng/mL) indicates deficiency",
  }),
  simple({
    id: "crp", loinc: "1988-5", system: "hematology",
    label: ["CRP (inflammation)", "بروتين سي التفاعلي (CRP)"],
    about: ["Rises with infection or inflammation anywhere in the body.", "يرتفع مع العدوى أو الالتهاب في أي مكان في الجسم."],
    aliases: ["crp", "c reactive protein", "c-reactive protein", "crp quantitative", "hs crp", "hscrp"],
    siUnit: "mg/L", usUnit: "mg/dL", toUS: 0.1, decimals: [1, 2],
    bands: [B("normal", 5, true), B("high")], plausible: [0, 700], display: [0, 50], lowerIsBetter: true,
  }),

  // ----- Liver & proteins -----
  simple({
    id: "ast", loinc: "1920-8", system: "liver",
    label: ["AST (liver enzyme)", "إنزيم الكبد (AST)"],
    about: ["An enzyme from the liver and muscles. High levels can mean liver or muscle irritation.", "إنزيم من الكبد والعضلات. ارتفاعه قد يعني تهيج الكبد أو العضلات."],
    aliases: ["ast", "sgot", "ast sgot", "aspartate aminotransferase", "aspartate transaminase"],
    siUnit: "U/L", siAliases: ["iu/l"], decimals: [0, 0],
    bands: [B("normal", 40, true), B("high")], plausible: [1, 20000], display: [0, 150], lowerIsBetter: true,
  }),
  simple({
    id: "alp", loinc: "6768-6", system: "liver",
    label: ["Alkaline phosphatase (ALP)", "الفوسفاتاز القلوي (ALP)"],
    about: ["An enzyme from the liver and bones. Children have much higher levels while growing.", "إنزيم من الكبد والعظام. يكون أعلى بكثير لدى الأطفال أثناء النمو."],
    aliases: ["alp", "alkaline phosphatase", "alk phos", "alkaline phosphatase total"],
    siUnit: "U/L", siAliases: ["iu/l"], decimals: [0, 0],
    bands: RANGE(40, 130), plausible: [5, 5000], display: [0, 300],
  }),
  simple({
    id: "ggt", loinc: "2324-2", system: "liver",
    label: ["GGT (liver enzyme)", "إنزيم الكبد (GGT)"],
    about: ["A liver enzyme that rises with bile-duct problems, alcohol or some medicines.", "إنزيم كبدي يرتفع مع مشاكل القنوات الصفراوية أو الكحول أو بعض الأدوية."],
    aliases: ["ggt", "gamma gt", "gamma glutamyl transferase", "ggtp", "gamma-glutamyl transferase"],
    siUnit: "U/L", siAliases: ["iu/l"], decimals: [0, 0],
    bands: { male: [B("normal", 60, true), B("high")], female: [B("normal", 40, true), B("high")] },
    plausible: [1, 5000], display: [0, 150], lowerIsBetter: true,
  }),
  simple({
    id: "albumin", loinc: "1751-7", system: "liver",
    label: ["Albumin", "الألبومين"],
    about: ["The main protein in blood, made by the liver.", "البروتين الرئيسي في الدم، ويصنعه الكبد."],
    aliases: ["albumin", "serum albumin", "alb", "albumin serum"],
    siUnit: "g/L", usUnit: "g/dL", toUS: 0.1, decimals: [0, 1],
    bands: RANGE(35, 50), plausible: [5, 70], display: [20, 60],
  }),

  // ----- Other chemistry -----
  simple({
    id: "uric_acid", loinc: "3084-1", system: "renal",
    label: ["Uric acid", "حمض اليوريك"],
    about: ["A waste product that can cause gout when high.", "مادة فضلات قد تسبب النقرس عند ارتفاعها."],
    aliases: ["uric acid", "urate", "serum uric acid", "uric acid serum"],
    siUnit: "µmol/L", usUnit: "mg/dL", toUS: 1 / 59.48, siAliases: ["umol/l"], decimals: [0, 1],
    bands: { male: RANGE(200, 420), female: RANGE(140, 360) },
    plausible: [20, 1500], display: [100, 600], lowerIsBetter: true,
  }),
  simple({
    id: "magnesium", loinc: "19123-9", system: "renal",
    label: ["Magnesium", "المغنيسيوم"],
    about: ["A mineral for muscles, nerves and heart rhythm.", "معدن مهم للعضلات والأعصاب ونظم القلب."],
    aliases: ["magnesium", "mg", "serum magnesium", "magnesium serum"],
    siUnit: "mmol/L", usUnit: "mg/dL", toUS: 2.431, decimals: [2, 1],
    bands: RANGE(0.7, 1.0), plausible: [0.1, 5], display: [0.4, 1.4],
  }),
  simple({
    id: "phosphate", loinc: "2777-1", system: "renal",
    label: ["Phosphate", "الفوسفات"],
    about: ["A mineral for bones and energy. Children normally have higher levels.", "معدن مهم للعظام والطاقة. يكون أعلى طبيعياً لدى الأطفال."],
    aliases: ["phosphate", "phosphorus", "inorganic phosphate", "phos", "po4", "serum phosphate"],
    siUnit: "mmol/L", usUnit: "mg/dL", toUS: 3.097, decimals: [2, 1],
    bands: RANGE(0.8, 1.5), plausible: [0.1, 6], display: [0.4, 2.2],
  }),
  simple({
    id: "free_t4", loinc: "3024-7", system: "endocrine",
    label: ["Free T4 (thyroid)", "هرمون T4 الحر"],
    about: ["The main hormone made by the thyroid.", "الهرمون الرئيسي الذي تفرزه الغدة الدرقية."],
    aliases: ["free t4", "ft4", "free thyroxine", "t4 free", "thyroxine free"],
    siUnit: "pmol/L", usUnit: "ng/dL", toUS: 1 / 12.87, decimals: [1, 2],
    bands: RANGE(12, 22), plausible: [1, 150], display: [5, 35],
  }),
];

export const BIOMARKERS: BiomarkerDef[] = [...CORE, ...EXTRA];

/**
 * Critical values still applied to children (they use the lab's printed range otherwise).
 * SI units. ShifaClear defaults for children older than 1 month: CLINICIAN REVIEW REQUIRED.
 */
export const CHILD_CRITICAL: Record<string, { low?: number; high?: number }> = {
  hemoglobin: { low: 70 },
  platelets: { low: 50 },
  neutrophils: { low: 0.5 },
};

export const BIOMARKER_BY_ID = new Map(BIOMARKERS.map((b) => [b.id, b]));
