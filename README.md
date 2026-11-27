# ShifaClear

Multilingual lab-result and medicine explainer for the KUEC Vibe Coding Hackathon (Health & Wellbeing track).
**AI reads. A deterministic, clinician-written engine decides every number, range and alert.**

## Run

```bash
npm install
```

```bash
cp .env.example .env.local
```

Add your `ANTHROPIC_API_KEY` to `.env.local`. It's only needed for live scanning; the demo cases work without it.

```bash
npm run dev
```

```bash
npm test
```

## Features

| Feature | Where |
|---|---|
| Deterministic engine: 49 tests (full blood count with differentials, iron, B12, folate, CRP, kidney, liver, lipids, glucose, thyroid, vitamin D, electrolytes), SI↔US, sex-specific ranges, critical values, plausibility checks, LOINC, CKD-EPI 2021 eGFR (adults only), trends | `src/lib/clinical/biomarkers.ts`, `evaluate.ts`, `engine.ts` |
| **Children (<18)**: adult ranges never applied; each result judged against the lab's printed age-specific range; a few child critical values (`CHILD_CRITICAL`) | `evaluate.ts` (`evaluateChild`), `biomarkers.ts` |
| ~43 UAE brand → generic mappings, prescription shorthand parser (OD/BD/TDS/QID/HS/PRN/q8h/weekly, AC/PC) | `medications.ts` |
| 11 safety rules + panic values → Call 998 | `rules.ts` |
| **Live scan**: photo/PDF/text → AI copies values → **user confirms** (uncertain rows highlighted) → engine | `src/app/api/extract`, `src/lib/server/extract.ts`, `ScanPanel`, `ValuesEditor` |
| **Sick-day card** (SADMANS) + "unwell now" switch | `sickday.ts`, `SickDayCard` |
| **Ramadan mode**: suhoor/iftar/night timetable, IDF-DAR 2021 fasting alerts, break-the-fast rules, levothyroxine–calcium separation | `ramadan.ts` |
| **Lab's own reference range** parsed, converted, compared; disagreement shown | `evaluate.ts` (`parseRefRange`, `compareLabRange`) |
| **Clinician view** + copy for clinical notes | `ClinicianView` |
| **Calendar reminders** (.ics), Ramadan-aware | `src/lib/ics.ts`, `CalendarExport` |
| **Family profiles**: report history on the device; each new report is compared with the person's previous one | `src/lib/family.ts`, `Family.tsx` |
| **Extraction accuracy evaluation** with 4 sample reports and ground truth | `eval/`, `npm run eval:extract` |
| English + Arabic (RTL), SI/US, large-text mode, read aloud, WhatsApp/copy summary, print, audit trail | `src/lib/i18n/ui.ts`, `Header`, `DoctorPrep`, `AuditDrawer` |

119 automated tests cover conversions, ranges, every rule, Ramadan, sick-day, calendar, family history and the eval scorer.

## Extraction accuracy (do this once you have a key)

```bash
npm run eval:extract
```

This sends the 4 sample reports in `public/samples/` (clean report, report with previous column and mixed units,
prescription, tilted/blurred bilingual "photo") through the same extraction the app uses, and writes `eval/RESULTS.md`:
values read exactly, invented values, and **silent errors** (wrong values the AI didn't flag). Put the numbers on a slide.
`EVAL_REPEATS=3 npm run eval:extract` runs each sample three times. Regenerate the samples with `node scripts/make-samples.mjs`.

## Stage demo (about 3 minutes)

1. **Case 3 (critical)**: urgent banner, Call 998, sick-day card. Open **How we checked this**: "no AI decided any of this".
2. **Check & edit values**: change K⁺ 6.3 → 5.4 and the urgent banner disappears. The rules are live, not scripted.
3. **Live scan**: photograph the printed `public/samples/lab-critical.png` with your phone, confirm the values, same result.
4. **Case 2 (grandmother)**: switch to العربية, turn on large text and Ramadan: thyroid tablet at suhoor, calcium moved to night.
5. **Case 4 (toddler)**: child mode. Platelets, lymphocytes, ALP and phosphate are normal for her age; change her age to 30 and watch them turn "High". Adult ranges would mislabel a child.
6. **Clinician** view, then **Save to family**: the next report is compared automatically.
7. Close with the accuracy table from `eval/RESULTS.md`.

## Clinician review needed

| File | Contains |
|---|---|
| `src/lib/clinical/biomarkers.ts` | Ranges, critical values ("plan default" = from your plan; confirm with a local lab list), conversions, patient text, `CHILD_CRITICAL` (Hb <70 g/L, platelets <50, neutrophils <0.5) |
| `src/lib/clinical/medications.ts` | Brand registry, drug classes, default timing, tips |
| `src/lib/clinical/rules.ts` | Interaction rules, severities, wording, sources |
| `src/lib/clinical/sickday.ts` | SADMANS groups and wording |
| `src/lib/clinical/ramadan.ts` | Ramadan timing per class, fasting alerts, break-the-fast thresholds |

Arabic text in `src/lib/i18n/ui.ts` and the `ar:` fields needs a native speaker's proofread.
The AI layer is `src/lib/server/claude.ts` (Claude). To use Gemini instead, replace that one file.
