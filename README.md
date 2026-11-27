# ShifaClear

Multilingual lab-result and medicine explainer for the KUEC Vibe Coding Hackathon (Health & Wellbeing track).
AI reads and explains. **A deterministic clinical engine decides every number, range and alert.**

## Run

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. The three demo cases work with no API key and no internet.

```bash
npm test
```

## What's built (day 1)

- **Clinical engine** (`src/lib/clinical/`, no AI, unit-tested):
  - 20 biomarkers with SI↔US conversion, sex-specific ranges, borderline zones, critical values, plausibility checks and LOINC codes
  - eGFR calculated with CKD-EPI 2021 (race-free) when the report doesn't print it
  - trends against prior results (improving / worsening / stable)
  - ~37 UAE brand → generic mappings, prescription shorthand parser (OD/BD/TDS/QID/HS/PRN/q8h/weekly, AC/PC)
  - 11 safety rules: triple whammy, ACEi/ARB + NSAID, dual RAAS, levothyroxine + calcium/iron, statin + clarithromycin,
    antithrombotic + NSAID, duplicate ingredient/class, metformin + eGFR, NSAID + low eGFR, drug + high potassium,
    acute creatinine rise (KDIGO), plus panic values → "Call 998"
  - full audit trail of every step
- **UI**: 3 demo cases, editable patient age/sex, editable values ("what if K⁺ were 5.4?"), risk banner,
  alert cards with sources, biomarker gauges, 4-slot medicine timetable, doctor questions, read-aloud,
  copy/WhatsApp summary, print, audit drawer. English + Arabic (RTL), SI/US units, elder (large text) mode.

## Clinician review needed

All clinical content is in three files. Every threshold carries its source string.

| File | Contains |
|---|---|
| `src/lib/clinical/biomarkers.ts` | Ranges, critical values ("plan default" = from your plan, confirm with a local lab list), conversions, patient text |
| `src/lib/clinical/medications.ts` | Brand registry, drug classes, default timing, tips |
| `src/lib/clinical/rules.ts` | Interaction rules, severities, patient wording, sources |

After any change: `npm test`.

## Next (day 2)

1. Live scan: `POST /api/extract` (photo/PDF/text → `RawDocumentSchema` via `generateJSON`) → show in `ValuesEditor` to confirm → engine.
2. AI explanation in the chosen language, given only the engine's verified output.
3. More languages (Urdu, Hindi, Tagalog).

The AI layer is `src/lib/server/claude.ts` (Claude). To use Gemini instead, replace that one file.
