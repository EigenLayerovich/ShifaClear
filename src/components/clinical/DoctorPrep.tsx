"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { useSpeech } from "@/hooks/useSpeech";
import type { ClinicalReport, Lang } from "@/lib/clinical/types";
import type { UIStrings } from "@/lib/i18n/ui";
import { valueText } from "./Biomarkers";

/** Up to 3 questions: from alerts first (most severe), then from abnormal results. */
export function doctorQuestions(r: ClinicalReport, lang: Lang, t: UIStrings): string[] {
  const qs = r.alerts.map((a) => a.question[lang]);
  for (const b of r.biomarkers) {
    if (b.status !== "normal" && b.status !== "unverified" && !r.alerts.some((a) => a.involves.includes(b.def.id))) {
      const ask = r.context.age < 18 ? t.questionFallbackChild : t.questionFallback;
      qs.push(ask(b.def.label[lang], t.status[b.status]));
    }
  }
  if (!qs.length) qs.push(t.questionGeneric);
  return [...new Set(qs)].slice(0, 3);
}

function summaryText(r: ClinicalReport, lang: Lang, t: UIStrings, units: "SI" | "US", questions: string[]): string {
  const lines = [`*${t.whatsAppHeader}*`];
  if (r.reportDate) lines.push(`${t.reportFrom}: ${r.reportDate}${r.labName ? ` · ${r.labName}` : ""}`);
  lines.push("", `*${t.riskTitle[r.risk]}*`);
  for (const a of r.alerts) lines.push(`• ${a.title[lang]}: ${a.action[lang]}`);
  const abnormal = r.biomarkers.filter((b) => b.status !== "normal");
  if (abnormal.length) {
    lines.push("", `*${t.abnormal}*`);
    for (const b of abnormal) lines.push(`• ${b.def.label[lang]}: ${valueText(b, units)} (${t.status[b.status]})`);
  }
  lines.push("", `*${t.doctorPrep}*`, ...questions.map((q, i) => `${i + 1}. ${q}`), "", t.disclaimer);
  return lines.join("\n");
}

function speechText(r: ClinicalReport, lang: Lang, t: UIStrings, units: "SI" | "US"): string {
  const parts = [t.riskTitle[r.risk] + ".", t.riskBody[r.risk]];
  for (const a of r.alerts.slice(0, 4)) parts.push(`${a.title[lang]}. ${a.action[lang]}`);
  for (const b of r.biomarkers.filter((x) => x.status !== "normal").slice(0, 6)) {
    parts.push(`${b.def.label[lang]}: ${valueText(b, units)}, ${t.status[b.status]}.`);
  }
  return parts.join(" ");
}

export function DoctorPrep({ report }: { report: ClinicalReport }) {
  const { t, lang, units, speechLang } = useSettings();
  const speech = useSpeech(speechLang);
  const [copied, setCopied] = useState(false);
  const questions = doctorQuestions(report, lang, t);
  const summary = summaryText(report, lang, t, units, questions);

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the WhatsApp link still works */
    }
  }

  return (
    <section aria-labelledby="prep-h" className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
      <h2 id="prep-h" className="text-lg font-semibold">
        {t.doctorPrep}
      </h2>
      <ol className="flex flex-col gap-2">
        {questions.map((q) => (
          <li key={q}>
            <label className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--primary)]" />
              <span>{q}</span>
            </label>
          </li>
        ))}
      </ol>
      <div className="no-print flex flex-wrap gap-2">
        {speech.supported && (
          <Button
            variant="secondary"
            onClick={() => (speech.speaking ? speech.stop() : speech.speak(speechText(report, lang, t, units)))}
          >
            <span aria-hidden>{speech.speaking ? "■" : "🔊"}</span> {speech.speaking ? t.stop : t.readAloud}
          </Button>
        )}
        <Button variant="secondary" onClick={copy}>
          <span aria-hidden>📋</span> {copied ? t.copied : t.copyWhatsApp}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(summary)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium hover:bg-surface-2"
        >
          <span aria-hidden>💬</span> {t.shareWhatsApp}
        </a>
        <Button variant="secondary" onClick={() => window.print()}>
          <span aria-hidden>🖨️</span> {t.print}
        </Button>
      </div>
    </section>
  );
}
