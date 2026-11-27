"use client";

import { useRef } from "react";
import { Button } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import type { AuditStep } from "@/lib/clinical/types";

const STAGE_LABEL: Record<AuditStep["stage"], string> = {
  input: "Input",
  match: "Match",
  normalize: "Units",
  derive: "Derived",
  range: "Range",
  trend: "Trend",
  medication: "Medicine",
  rule: "Rule",
  summary: "Result",
};

/** Native <dialog>: Esc closes it, clicking the backdrop closes it, focus is trapped. */
export function AuditDrawer({ steps }: { steps: AuditStep[] }) {
  const { t } = useSettings();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant="secondary" onClick={() => ref.current?.showModal()}>
        <span aria-hidden>🔍</span> {t.audit}
      </Button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current.close()}
        className="m-0 ms-auto h-dvh max-h-none w-full max-w-2xl bg-surface p-0 text-text shadow-2xl"
        aria-labelledby="audit-h"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line p-5">
            <div>
              <h2 id="audit-h" className="text-lg font-semibold">
                {t.audit}
              </h2>
              <p className="mt-1 text-sm text-muted">{t.auditIntro}</p>
            </div>
            <Button variant="ghost" onClick={() => ref.current?.close()}>
              {t.close}
            </Button>
          </div>
          <ol className="flex-1 space-y-1.5 overflow-y-auto p-5 font-mono text-xs leading-relaxed" dir="ltr">
            {steps.map((s, i) => (
              <li
                key={i}
                className={`flex gap-3 rounded-lg px-3 py-2 ${
                  s.ok === false ? "bg-warn-soft" : s.stage === "summary" ? "bg-accent-soft" : "bg-surface-2"
                }`}
              >
                <span className="w-16 shrink-0 font-semibold text-muted">{STAGE_LABEL[s.stage]}</span>
                <span className="break-words">{s.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
