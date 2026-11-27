// Three fictional UAE demo cases. They run live through the real engine, so changing
// age, sex or units on screen re-evaluates them. All names and values are invented.
import type { L10n, PatientContext, RawDocument } from "@/lib/clinical/types";

export type DemoCase = {
  id: string;
  title: L10n;
  summary: L10n;
  tags: L10n[];
  context: PatientContext;
  doc: RawDocument;
};

export const DEMO_CASES: DemoCase[] = [
  {
    id: "cardiometabolic",
    title: { en: "Cardiometabolic check-up + 6-month trend", ar: "فحص القلب والتمثيل الغذائي + مقارنة 6 أشهر" },
    summary: {
      en: "54-year-old man, diabetes follow-up. Mixed SI and US units from two labs.",
      ar: "رجل عمره 54 عاماً، متابعة السكري. وحدات مختلطة من مختبرين.",
    },
    tags: [
      { en: "Trend", ar: "مقارنة" },
      { en: "Unit conversion", ar: "تحويل الوحدات" },
      { en: "Vitamin D", ar: "فيتامين د" },
    ],
    context: { age: 54, sex: "male" },
    doc: {
      documentType: "mixed",
      reportDate: "2026-11-10",
      labName: "Demo Medical Laboratory, Abu Dhabi",
      biomarkers: [
        { name: "HbA1c", value: 7.2, unit: "%", refRange: "< 5.7" },
        { name: "Glucose (Fasting)", value: 137, unit: "mg/dL" },
        { name: "Cholesterol, Total", value: 6.1, unit: "mmol/L" },
        { name: "LDL-C (calculated)", value: 4.2, unit: "mmol/L", refRange: "< 3.4" },
        { name: "HDL-C", value: 0.92, unit: "mmol/L" },
        { name: "Triglycerides", value: 2.6, unit: "mmol/L" },
        { name: "Creatinine", value: 105, unit: "µmol/L" },
        { name: "ALT (SGPT)", value: 52, unit: "U/L", refRange: "0 - 55" },
        { name: "25-OH Vitamin D", value: 12.4, unit: "ng/mL", refRange: "30 - 100" },
        { name: "Hemoglobin", value: 148, unit: "g/L" },
      ],
      priorDate: "2026-05-12",
      priorBiomarkers: [
        { name: "HbA1c", value: 8.4, unit: "%" },
        { name: "FBS", value: 9.8, unit: "mmol/L" },
        { name: "Total Cholesterol", value: 6.4, unit: "mmol/L" },
        { name: "LDL", value: 4.4, unit: "mmol/L" },
        { name: "HDL", value: 0.88, unit: "mmol/L" },
        { name: "TG", value: 2.9, unit: "mmol/L" },
        { name: "Creatinine", value: 92, unit: "umol/L" },
      ],
      medications: [
        { name: "Glucophage", strength: "1000 mg", directions: "1 tab BD with meals" },
        { name: "Lipitor", strength: "20 mg", directions: "1 tab OD at night" },
        { name: "Vitamin D3 50000", strength: "50,000 IU", directions: "1 cap once weekly" },
      ],
    },
  },
  {
    id: "polypharmacy",
    title: { en: "Grandmother's medicines: polypharmacy check", ar: "أدوية الجدة: فحص تعدد الأدوية" },
    summary: {
      en: "71-year-old woman on 6 medicines from different clinics. Kidney and thyroid results.",
      ar: "امرأة عمرها 71 عاماً تتناول 6 أدوية من عيادات مختلفة، مع نتائج الكلى والغدة.",
    },
    tags: [
      { en: "Triple whammy", ar: "الضربة الثلاثية" },
      { en: "Timing conflict", ar: "تعارض التوقيت" },
      { en: "Elder mode", ar: "وضع كبار السن" },
    ],
    context: { age: 71, sex: "female" },
    doc: {
      documentType: "mixed",
      reportDate: "2026-11-18",
      labName: "Demo Family Clinic, Al Ain",
      biomarkers: [
        { name: "Creatinine", value: 115, unit: "µmol/L" },
        { name: "Potassium", value: 5.0, unit: "mmol/L" },
        { name: "Sodium", value: 137, unit: "mmol/L" },
        { name: "HbA1c", value: 6.9, unit: "%" },
        { name: "TSH", value: 5.8, unit: "mIU/L" },
        { name: "Hb", value: 11.6, unit: "g/dL" },
      ],
      priorDate: "",
      priorBiomarkers: [],
      medications: [
        { name: "Cozaar", strength: "50 mg", directions: "1 tab OD in the morning" },
        { name: "Lasix", strength: "40 mg", directions: "1 tab OD mane" },
        { name: "Voltaren", strength: "50 mg", directions: "1 tab BD PC" },
        { name: "Glucophage", strength: "500 mg", directions: "1 tab BD with meals" },
        { name: "Euthyrox", strength: "75 mcg", directions: "1 tab OD before breakfast" },
        { name: "Calcium-D3", strength: "600 mg/400 IU", directions: "1 tab BD with breakfast and dinner" },
      ],
    },
  },
  {
    id: "critical",
    title: { en: "Critical alert: after a stomach bug", ar: "تنبيه حرج: بعد التهاب المعدة" },
    summary: {
      en: "62-year-old man, 4 days of vomiting and diarrhoea, still taking his usual tablets plus ibuprofen.",
      ar: "رجل عمره 62 عاماً، قيء وإسهال لمدة 4 أيام، ويستمر في أدويته المعتادة مع الإيبوبروفين.",
    },
    tags: [
      { en: "Panic value", ar: "قيمة حرجة" },
      { en: "Call 998", ar: "اتصل 998" },
      { en: "Kidney injury", ar: "إصابة الكلى" },
    ],
    context: { age: 62, sex: "male", sickDay: true },
    doc: {
      documentType: "mixed",
      reportDate: "2026-11-25",
      labName: "Demo Urgent Care, Dubai",
      biomarkers: [
        { name: "Potassium (K+)", value: 6.3, unit: "mmol/L" },
        { name: "Sodium (Na+)", value: 131, unit: "mmol/L" },
        { name: "Creatinine", value: 212, unit: "µmol/L" },
        { name: "Urea", value: 19.5, unit: "mmol/L" },
        { name: "Bicarbonate", value: 17, unit: "mmol/L" },
        { name: "Glucose", value: 6.1, unit: "mmol/L" },
        { name: "Hemoglobin", value: 156, unit: "g/L" },
      ],
      priorDate: "2026-09-20",
      priorBiomarkers: [
        { name: "Potassium", value: 4.6, unit: "mmol/L" },
        { name: "Creatinine", value: 94, unit: "µmol/L" },
        { name: "Urea", value: 6.2, unit: "mmol/L" },
      ],
      medications: [
        { name: "Tritace", strength: "10 mg", directions: "1 tab OD" },
        { name: "Esidrex", strength: "25 mg", directions: "1 tab OD morning" },
        { name: "Brufen", strength: "400 mg", directions: "1 tab TDS PC" },
      ],
    },
  },
];
