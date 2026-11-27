// Builds an .ics calendar file with medicine reminders: one repeating event per time
// slot listing that slot's medicines. Works with Google, Apple and Outlook calendars.
// Times are "floating" (no time zone), so they follow the phone's local time.
import type { EvaluatedMedication, Lang } from "@/lib/clinical/types";

export type Slot = "morning" | "afternoon" | "evening" | "bedtime" | "suhoor" | "iftar" | "night";

export const DEFAULT_TIMES: Record<Slot, string> = {
  morning: "08:00",
  afternoon: "14:00",
  evening: "20:00",
  bedtime: "22:30",
  suhoor: "04:30",
  iftar: "18:20",
  night: "21:30",
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 line folding: lines over 75 octets continue on the next line after a space. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > 73) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

const pad = (n: number) => String(n).padStart(2, "0");
const localStamp = (d: Date, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(h)}${pad(m)}00`;
};

export function buildIcs(
  meds: EvaluatedMedication[],
  opts: { fasting: boolean; times: Record<Slot, string>; start: Date; labels: Record<Slot, string>; title: string; lang: Lang },
): { ics: string; events: number } {
  const slotsOf = (m: EvaluatedMedication): Slot[] => (opts.fasting ? (m.ramadan?.slots ?? []) : m.asNeeded ? [] : m.slots);
  const order: Slot[] = opts.fasting ? ["suhoor", "iftar", "night"] : ["morning", "afternoon", "evening", "bedtime"];
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ShifaClear//Medicine reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  let events = 0;

  const event = (slot: Slot, list: EvaluatedMedication[], weekly: boolean) => {
    const names = list.map((m) => `${m.rawName}${m.strength ? ` ${m.strength}` : ""}`);
    const rrule = weekly ? "RRULE:FREQ=WEEKLY" : opts.fasting ? "RRULE:FREQ=DAILY;COUNT=30" : "RRULE:FREQ=DAILY";
    lines.push(
      "BEGIN:VEVENT",
      `UID:shifaclear-${slot}-${weekly ? "weekly" : "daily"}-${opts.start.getTime()}@shifaclear`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${localStamp(opts.start, opts.times[slot])}`,
      "DURATION:PT15M",
      rrule,
      fold(`SUMMARY:${esc(`💊 ${opts.labels[slot]}: ${names.join(", ")}`)}`),
      fold(`DESCRIPTION:${esc(`${opts.title}\n${names.map((n) => `• ${n}`).join("\n")}`)}`),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:PT0M",
      fold(`DESCRIPTION:${esc(names.join(", "))}`),
      "END:VALARM",
      "END:VEVENT",
    );
    events++;
  };

  for (const slot of order) {
    const daily = meds.filter((m) => !m.weekly && slotsOf(m).includes(slot));
    const weekly = meds.filter((m) => m.weekly && slotsOf(m).includes(slot));
    if (daily.length) event(slot, daily, false);
    if (weekly.length) event(slot, weekly, true);
  }
  lines.push("END:VCALENDAR");
  return { ics: lines.join("\r\n") + "\r\n", events };
}
