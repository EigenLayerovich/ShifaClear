# Project notes for AI coding tools

ShifaClear: hackathon app built by one person (an MD) in 2 days. Favour working, demo-able features.

## Golden rule
**The AI never decides clinical facts.** Numbers, units, statuses, ranges and alerts come only from
`src/lib/clinical/` (pure TypeScript, deterministic, tested). AI may (a) extract raw values from documents,
which the user then confirms in `ValuesEditor`, and (b) write prose around the engine's verified output.
UI must render values and statuses from the engine's output, never from AI text.

## Stack and conventions
- Next.js 16 App Router, React 19, Tailwind CSS 4, TypeScript. Read `node_modules/next/dist/docs/` for unfamiliar Next.js APIs (see AGENTS.md).
- Clinical data: `biomarkers.ts` (ranges), `medications.ts` (registry, parser), `rules.ts` (safety rules), `sickday.ts`, `ramadan.ts`. Every threshold needs a `source`.
- Document reading: `src/lib/server/extract.ts` is the only AI extraction call (used by `/api/extract` and `npm run eval:extract`). Its schema/prompt live in `src/lib/clinical/extraction.ts`. After changing them, run the eval. Add a test in `src/lib/clinical/__tests__/engine.test.ts` for every rule or range change.
- All Claude calls go through `src/lib/server/claude.ts` (`generateText`, `generateJSON`, `streamText`). New AI feature = new route in `src/app/api/<feature>/route.ts`: zod-validate the body, call `generateJSON` with a zod schema, return `toErrorResponse(err)` on failure.
- Text shown to users lives in `src/lib/i18n/ui.ts` (UI) or as `L10n` objects `{ en, ar }` in the clinical data. Never hard-code English in components.
- Settings (language, units, elder mode) come from `useSettings()` in `src/components/Settings.tsx`.
- Colours: tokens only (`bg-surface`, `text-muted`, `text-ok`, `bg-warn-soft`, `text-crit`…), see `globals.css`. Status → colour mapping in `src/components/clinical/tone.ts`.
- Mobile first (390px). Arabic is RTL: use logical classes (`ms-`, `ps-`, `text-start`), and `dir="ltr"` for numbers, units and drug names.
- Before committing: `npm test`, `npm run lint`, `npx tsc --noEmit`.
