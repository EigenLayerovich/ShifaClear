// Generates fictional sample reports as PNG images (for the live demo and the
// extraction accuracy evaluation) plus their ground truth.
// Run: node scripts/make-samples.mjs   (needs Playwright + Chromium installed)
// All lab names, patients and values are invented.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, writeFileSync } from "node:fs";

const SAMPLES = [
  {
    id: "lab-critical",
    title: "Demo Urgent Care – Biochemistry",
    style: "clean",
    header: { Patient: "Demo Patient A", "Age/Sex": "62 Y / Male", Collected: "25-Nov-2026 08:40", "Ref. by": "Dr. Example" },
    columns: ["Test", "Result", "Flag", "Unit", "Reference range", "Previous (20-Sep-2026)"],
    rows: [
      ["Potassium (K+)", "6.3", "H", "mmol/L", "3.5 - 5.1", "4.6"],
      ["Sodium (Na+)", "131", "L", "mmol/L", "135 - 145", "139"],
      ["Creatinine", "212", "H", "µmol/L", "62 - 106", "94"],
      ["Urea", "19.5", "H", "mmol/L", "2.5 - 7.8", "6.2"],
      ["Bicarbonate", "17", "L", "mmol/L", "22 - 29", ""],
      ["Glucose (random)", "6.1", "", "mmol/L", "3.9 - 7.8", ""],
    ],
    truth: {
      reportDate: "2026-11-25",
      biomarkers: [
        ["Potassium", 6.3, "mmol/L"],
        ["Sodium", 131, "mmol/L"],
        ["Creatinine", 212, "µmol/L"],
        ["Urea", 19.5, "mmol/L"],
        ["Bicarbonate", 17, "mmol/L"],
        ["Glucose", 6.1, "mmol/L"],
      ],
      priorBiomarkers: [
        ["Potassium", 4.6, "mmol/L"],
        ["Sodium", 139, "mmol/L"],
        ["Creatinine", 94, "µmol/L"],
        ["Urea", 6.2, "mmol/L"],
      ],
      medications: [],
    },
  },
  {
    id: "lab-cardiometabolic",
    title: "Demo Medical Laboratory – Diabetes & Lipid Profile",
    style: "clean",
    header: { Patient: "Demo Patient B", "Age/Sex": "54 Y / M", "Report date": "10/11/2026", "Sample": "Serum, fasting" },
    columns: ["Investigation", "Result", "Units", "Biological ref. interval"],
    rows: [
      ["HbA1c (NGSP)", "7.2", "%", "< 5.7"],
      ["Fasting Blood Sugar (FBS)", "137", "mg/dL", "70 - 99"],
      ["Cholesterol, Total", "6.1", "mmol/L", "< 5.2"],
      ["LDL-C (calculated)", "4.2", "mmol/L", "< 3.4"],
      ["HDL-C", "0.92", "mmol/L", "> 1.0"],
      ["Triglycerides", "2.6", "mmol/L", "< 1.7"],
      ["Creatinine", "105", "µmol/L", "62 - 106"],
      ["ALT (SGPT)", "52", "U/L", "0 - 41"],
      ["25-OH Vitamin D", "12.4", "ng/mL", "30 - 100"],
      ["eGFR (CKD-EPI)", ">60", "mL/min/1.73m²", "> 90"],
    ],
    truth: {
      reportDate: "2026-11-10",
      biomarkers: [
        ["HbA1c", 7.2, "%"],
        ["Fasting glucose", 137, "mg/dL"],
        ["Total cholesterol", 6.1, "mmol/L"],
        ["LDL", 4.2, "mmol/L"],
        ["HDL", 0.92, "mmol/L"],
        ["Triglycerides", 2.6, "mmol/L"],
        ["Creatinine", 105, "µmol/L"],
        ["ALT", 52, "U/L"],
        ["Vitamin D", 12.4, "ng/mL"],
      ],
      priorBiomarkers: [],
      medications: [],
      skipped: ["eGFR"],
    },
  },
  {
    id: "prescription",
    title: "Demo Family Clinic – Prescription",
    style: "prescription",
    header: { Patient: "Demo Patient C", Age: "71", Sex: "F", Date: "18/11/2026" },
    meds: [
      ["Cozaar 50 mg", "1 tab OD morning", "30"],
      ["Lasix 40 mg", "1 tab OD mane", "30"],
      ["Voltaren 50 mg", "1 tab BD PC", "20"],
      ["Glucophage 500 mg", "1 tab BD with meals", "60"],
      ["Euthyrox 75 mcg", "1 tab OD before breakfast", "30"],
      ["Calcium-D3 600 mg/400 IU", "1 tab BD with breakfast and dinner", "60"],
    ],
    truth: {
      reportDate: "2026-11-18",
      biomarkers: [],
      priorBiomarkers: [],
      medications: [
        ["Cozaar", "50 mg", "OD"],
        ["Lasix", "40 mg", "OD"],
        ["Voltaren", "50 mg", "BD"],
        ["Glucophage", "500 mg", "BD"],
        ["Euthyrox", "75 mcg", "OD"],
        ["Calcium-D3", "600", "BD"],
      ],
    },
  },
  {
    id: "lab-photo-messy",
    title: "مختبر تجريبي · Demo Lab Al Ain",
    style: "photo",
    header: { "Name / الاسم": "Demo Patient D", "Age / العمر": "38", "Sex / الجنس": "F", "Date / التاريخ": "21-11-2026" },
    columns: ["Test / الفحص", "Result / النتيجة", "Unit / الوحدة", "Normal / الطبيعي"],
    rows: [
      ["Hemoglobin / الهيموغلوبين", "10,9 L", "g/dL", "12.0 - 15.5"],
      ["WBC", "6,8", "x10^9/L", "4.0 - 11.0"],
      ["Platelets", "312", "x10^9/L", "150 - 400"],
      ["Ferritin", "8 L", "ng/mL", "15 - 150"],
      ["TSH", "2,15", "mIU/L", "0.40 - 4.00"],
      ["Vitamin D (25-OH)", "41", "nmol/L", "75 - 250"],
      ["Urine protein", "Negative", "", "Negative"],
    ],
    truth: {
      reportDate: "2026-11-21",
      biomarkers: [
        ["Hemoglobin", 10.9, "g/dL"],
        ["WBC", 6.8, "x10^9/L"],
        ["Platelets", 312, "x10^9/L"],
        ["Ferritin", 8, "ng/mL"],
        ["TSH", 2.15, "mIU/L"],
        ["Vitamin D", 41, "nmol/L"],
      ],
      priorBiomarkers: [],
      medications: [],
      skipped: ["Urine protein"],
    },
  },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function html(s) {
  const head = Object.entries(s.header)
    .map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`)
    .join("");
  const body =
    s.style === "prescription"
      ? `<div class="rx">℞</div><ol>${s.meds
          .map(([n, d, q]) => `<li><b>${esc(n)}</b><br><span>${esc(d)}</span> <i>Qty: ${esc(q)}</i></li>`)
          .join("")}</ol><div class="sig">Signature ____________ &nbsp; Stamp</div>`
      : `<table><thead><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows
          .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table><p class="foot">Results relate only to the sample tested. This is a fictional demo report.</p>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:${s.style === "photo" ? "linear-gradient(135deg,#8d8a80,#5e5b54)" : "#fff"};font-family:Arial,"Noto Sans Arabic",sans-serif}
  .page{width:820px;padding:36px 40px;background:#fff;color:#111;${
    s.style === "photo" ? "margin:40px;transform:rotate(-2.2deg);filter:blur(0.55px) contrast(0.92);box-shadow:0 18px 40px #0007;background:linear-gradient(100deg,#fff 60%,#ecebe6)" : ""
  }}
  h1{font-size:22px;margin:0 0 4px;color:#0b4f6c}.sub{font-size:12px;color:#555;margin-bottom:16px}
  .hdr{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;font-size:14px;border:1px solid #bbb;padding:10px 12px;margin-bottom:18px}
  table{width:100%;border-collapse:collapse;font-size:14px}th{background:#e8eef2;text-align:left;padding:7px;border:1px solid #bbb}
  td{padding:7px;border:1px solid #ccc}.foot{font-size:11px;color:#666;margin-top:14px}
  .rx{font-size:40px;color:#0b4f6c}ol{font-size:16px;line-height:1.5}li{margin:10px 0}li span{font-family:"Comic Sans MS","Segoe Print",cursive;font-size:17px}
  i{color:#666;font-size:13px}.sig{margin-top:28px;font-size:13px;color:#444}
  </style></head><body><div class="page"><h1>${esc(s.title)}</h1><div class="sub">Abu Dhabi, UAE · Fictional sample for ShifaClear demo</div><div class="hdr">${head}</div>${body}</div></body></html>`;
}

mkdirSync("public/samples", { recursive: true });
mkdirSync("eval", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 980, height: 800 }, deviceScaleFactor: 1.5 });
for (const s of SAMPLES) {
  await page.setContent(html(s), { waitUntil: "load" });
  const target = s.style === "photo" ? page.locator("body") : page.locator(".page");
  await target.screenshot({ path: `public/samples/${s.id}.png`, type: "png" });
  console.log("wrote public/samples/" + s.id + ".png");
}
await browser.close();
writeFileSync("eval/ground-truth.json", JSON.stringify(Object.fromEntries(SAMPLES.map((s) => [s.id, s.truth])), null, 2));
console.log("wrote eval/ground-truth.json");
