// Family profiles: each person keeps their own report history on this device.
// Pure helpers here (tested); storage and UI live in components.
import type { PatientContext, RawDocument } from "@/lib/clinical/types";

export type SavedReport = { id: string; savedAt: number; doc: RawDocument };
export type Profile = { id: string; name: string; relation: string; context: PatientContext; reports: SavedReport[] };

export const RELATIONS = ["me", "mother", "father", "grandmother", "grandfather", "spouse", "child", "other"] as const;
export type Relation = (typeof RELATIONS)[number];

/** Date used for ordering: the report's own date if printed, else when it was saved. */
export function reportTime(r: SavedReport): number {
  const printed = r.doc.reportDate ? Date.parse(r.doc.reportDate) : NaN;
  return Number.isFinite(printed) ? printed : r.savedAt;
}

export function sortedReports(p: Profile): SavedReport[] {
  return [...p.reports].sort((a, b) => reportTime(b) - reportTime(a)); // newest first
}

export function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * If a report has no printed "previous" column, use the same person's previous saved
 * report as the comparison, so trends build up automatically over time.
 */
export function withHistory(current: SavedReport, previous: SavedReport | undefined): { doc: RawDocument; comparedWith?: string } {
  if (!previous || current.doc.priorBiomarkers.length > 0 || previous.doc.biomarkers.length === 0) return { doc: current.doc };
  const date = previous.doc.reportDate || isoDate(previous.savedAt);
  return {
    doc: {
      ...current.doc,
      priorBiomarkers: previous.doc.biomarkers,
      priorDate: date,
      reportDate: current.doc.reportDate || isoDate(current.savedAt),
    },
    comparedWith: date,
  };
}

/** The document to show for a given saved report of a profile, with automatic history. */
export function docFor(p: Profile, reportId: string): { doc: RawDocument; comparedWith?: string } | null {
  const list = sortedReports(p);
  const i = list.findIndex((r) => r.id === reportId);
  if (i < 0) return null;
  return withHistory(list[i], list[i + 1]);
}
