"use client";

import { useState } from "react";
import { Button, Card, Input } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { newId, useLocalStore } from "@/hooks/useLocalStore";
import { docFor, isoDate, type Profile, RELATIONS, type Relation, reportTime, sortedReports } from "@/lib/family";
import type { PatientContext, RawDocument } from "@/lib/clinical/types";

const KEY = "shifa.family";
const ICON: Record<Relation, string> = {
  me: "🙂",
  mother: "👩",
  father: "👨",
  grandmother: "👵",
  grandfather: "👴",
  spouse: "💞",
  child: "🧒",
  other: "👤",
};

export type Opened = { profileId: string; reportId: string; doc: RawDocument; context: PatientContext; comparedWith?: string };

export function FamilyPanel({ active, onOpen }: { active: { profileId: string; reportId: string } | null; onOpen: (o: Opened) => void }) {
  const { t } = useSettings();
  const [profiles, setProfiles] = useLocalStore<Profile[]>(KEY, []);
  if (!profiles.length) return null;

  const open = (p: Profile, reportId: string) => {
    const r = docFor(p, reportId);
    if (r) onOpen({ profileId: p.id, reportId, doc: r.doc, context: p.context, comparedWith: r.comparedWith });
  };

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">{t.familyTitle}</h2>
        <p className="text-sm text-muted">{t.familyIntro}</p>
      </div>
      <div className="flex flex-col gap-2">
        {profiles.map((p) => {
          const reports = sortedReports(p);
          const isActive = active?.profileId === p.id;
          return (
            <div key={p.id} className={`rounded-xl border p-3 ${isActive ? "border-primary bg-accent-soft/40" : "border-line"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button className="flex items-center gap-2 text-start" onClick={() => reports[0] && open(p, reports[0].id)}>
                  <span aria-hidden className="text-2xl">
                    {ICON[p.relation as Relation] ?? "👤"}
                  </span>
                  <span>
                    <span className="block font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted">
                      {t.relation[p.relation as Relation] ?? p.relation} · {p.context.age} · {t.reports(p.reports.length)}
                    </span>
                  </span>
                </button>
                <button
                  className="text-xs text-muted hover:text-danger"
                  onClick={() => confirm(t.confirmDelete) && setProfiles((all) => all.filter((x) => x.id !== p.id))}
                >
                  {t.deletePerson}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reports.map((r) => (
                  <span key={r.id} className="inline-flex items-center">
                    <button
                      onClick={() => open(p, r.id)}
                      aria-pressed={isActive && active?.reportId === r.id}
                      className={`rounded-s-full border px-2.5 py-0.5 text-xs ${
                        isActive && active?.reportId === r.id ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface"
                      }`}
                      dir="ltr"
                    >
                      {isoDate(reportTime(r))}
                    </button>
                    <button
                      aria-label={t.deleteReport}
                      onClick={() =>
                        confirm(t.confirmDelete) &&
                        setProfiles((all) => all.map((x) => (x.id === p.id ? { ...x, reports: x.reports.filter((y) => y.id !== r.id) } : x)))
                      }
                      className="rounded-e-full border border-s-0 border-line bg-surface px-1.5 py-0.5 text-xs text-muted hover:text-danger"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function SaveToFamily({
  doc,
  context,
  onSaved,
  activeProfileId,
}: {
  doc: RawDocument;
  context: PatientContext;
  onSaved: (o: Opened) => void;
  activeProfileId?: string;
}) {
  const { t } = useSettings();
  const [profiles, setProfiles] = useLocalStore<Profile[]>(KEY, []);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string>("new");
  const [name, setName] = useState("");
  const [relation, setRelation] = useState<Relation>("me");
  const [done, setDone] = useState(false);

  function save() {
    const report = { id: newId(), savedAt: Date.now(), doc: { ...doc, reportDate: doc.reportDate || isoDate(Date.now()) } };
    // Store the report as printed (without auto-added history), so history is always rebuilt fresh.
    let profile: Profile;
    if (target === "new") {
      if (!name.trim()) return;
      profile = { id: newId(), name: name.trim(), relation, context, reports: [report] };
      setProfiles((all) => [...all, profile]);
    } else {
      const existing = profiles.find((p) => p.id === target)!;
      profile = { ...existing, context, reports: [...existing.reports, report] };
      setProfiles((all) => all.map((p) => (p.id === target ? profile : p)));
    }
    const r = docFor(profile, report.id)!;
    onSaved({ profileId: profile.id, reportId: report.id, doc: r.doc, context, comparedWith: r.comparedWith });
    setOpen(false);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
  }

  if (!open)
    return (
      <Button
        variant="secondary"
        onClick={() => {
          // Default to the person whose report is open, else the first saved person.
          setTarget(profiles.some((p) => p.id === activeProfileId) ? activeProfileId! : (profiles[0]?.id ?? "new"));
          setOpen(true);
        }}
      >
        <span aria-hidden>👨‍👩‍👧</span> {done ? t.saved : t.saveToFamily}
      </Button>
    );

  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4 text-text sm:w-auto">
      <p className="font-medium">{t.saveTo}</p>
      <select value={target} onChange={(e) => setTarget(e.target.value)} className="h-11 rounded-xl border border-line bg-surface px-3">
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value="new">+ {t.newPerson}</option>
      </select>
      {target === "new" && (
        <div className="flex flex-wrap gap-2">
          <Input placeholder={t.name} aria-label={t.name} value={name} onChange={(e) => setName(e.target.value)} className="w-44" />
          <select
            aria-label={t.relationLabel}
            value={relation}
            onChange={(e) => setRelation(e.target.value as Relation)}
            className="h-11 rounded-xl border border-line bg-surface px-3"
          >
            {RELATIONS.map((r) => (
              <option key={r} value={r}>
                {t.relation[r]}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="flex gap-2">
        <Button onClick={save} disabled={target === "new" && !name.trim()}>
          {t.save}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t.cancel}
        </Button>
      </div>
    </div>
  );
}
