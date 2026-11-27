"use client";

import { useSettings } from "@/components/Settings";
import type { ClinicalAlert, RiskLevel } from "@/lib/clinical/types";
import { severityTone, toneBorder, toneSoft, toneText } from "./tone";

export function RiskBanner({ risk }: { risk: RiskLevel }) {
  const { t } = useSettings();
  const tone = risk === "urgent" ? "crit" : risk === "attention" ? "warn" : "ok";
  return (
    <div
      role={risk === "urgent" ? "alert" : "status"}
      className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-5 ${toneBorder[tone]} ${toneSoft[tone]}`}
    >
      <div>
        <p className="text-lg font-semibold sm:text-xl">{t.riskTitle[risk]}</p>
        <p className="mt-1 text-sm opacity-90">{t.riskBody[risk]}</p>
      </div>
      {risk === "urgent" && (
        <a
          href="tel:998"
          className="inline-flex h-12 items-center gap-2 rounded-xl bg-crit px-5 text-base font-bold text-white shadow-sm hover:opacity-90"
        >
          <span aria-hidden>📞</span> {t.call998}
        </a>
      )}
    </div>
  );
}

export function AlertCard({ alert }: { alert: ClinicalAlert }) {
  const { t, lang } = useSettings();
  const tone = severityTone(alert.severity);
  return (
    <article className={`rounded-2xl border border-line border-s-4 bg-surface p-4 ${toneBorder[tone]}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold">{alert.title[lang]}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneSoft[tone]}`}>{t.severity[alert.severity]}</span>
      </div>
      <p className="mt-2 text-sm">
        <span className="font-medium text-muted">{t.why}: </span>
        {alert.rationale[lang]}
      </p>
      <p className="mt-2 text-sm">
        <span className={`font-semibold ${toneText[tone]}`}>{t.whatToDo}: </span>
        {alert.action[lang]}
      </p>
      {alert.emergencyNumber && (
        <a
          href={`tel:${alert.emergencyNumber}`}
          className="mt-3 inline-flex h-10 items-center rounded-lg bg-crit px-4 text-sm font-bold text-white"
        >
          {t.call998}
        </a>
      )}
      <p className="mt-3 text-xs text-muted" dir="ltr">
        {t.source}: {alert.source}
      </p>
    </article>
  );
}

export function AlertList({ alerts }: { alerts: ClinicalAlert[] }) {
  const { t } = useSettings();
  return (
    <section aria-labelledby="alerts-h" className="flex flex-col gap-3">
      <h2 id="alerts-h" className="text-lg font-semibold">
        {t.alerts} <span className="text-muted">({alerts.length})</span>
      </h2>
      {alerts.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">{t.noAlerts}</p>
      ) : (
        alerts.map((a) => <AlertCard key={a.id} alert={a} />)
      )}
    </section>
  );
}
