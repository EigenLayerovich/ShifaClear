import type { Severity, Status } from "@/lib/clinical/types";

export type Tone = "ok" | "warn" | "bad" | "crit" | "muted";

export const statusTone = (s: Status): Tone =>
  s === "normal"
    ? "ok"
    : s === "borderline_low" || s === "borderline_high"
      ? "warn"
      : s === "low" || s === "high"
        ? "bad"
        : s === "unverified"
          ? "muted"
          : "crit";

export const severityTone = (s: Severity): Tone => (s === "critical" ? "crit" : s === "major" ? "bad" : "warn");

export const toneText: Record<Tone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  bad: "text-bad",
  crit: "text-crit",
  muted: "text-muted",
};
export const toneSoft: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  crit: "bg-crit-soft text-crit",
  muted: "bg-surface-2 text-muted",
};
export const toneBar: Record<Tone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  bad: "bg-bad",
  crit: "bg-crit",
  muted: "bg-muted",
};
export const toneBorder: Record<Tone, string> = {
  ok: "border-ok",
  warn: "border-warn",
  bad: "border-bad",
  crit: "border-crit",
  muted: "border-line",
};
