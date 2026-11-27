// Extraction accuracy evaluation. Sends each sample report in public/samples to the same
// extraction function the app uses, scores it against eval/ground-truth.json, and writes
// eval/RESULTS.md. Costs a few cents per run. Run: npm run eval:extract
// Optional: EVAL_REPEATS=3 to run each sample several times.
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { extractReport } from "@/lib/server/extract";
import { scoreExtraction, type Score, type Truth } from "@/lib/eval/score";

const truth = JSON.parse(readFileSync("eval/ground-truth.json", "utf8")) as Record<string, Truth>;
const repeats = Number(process.env.EVAL_REPEATS ?? 1);

it("extraction accuracy", async () => {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env.local (see .env.example), then rerun npm run eval:extract.");
  }
  const rows: { id: string; run: number; s: Score; seconds: number }[] = [];
  for (const [id, t] of Object.entries(truth)) {
    const data = readFileSync(`public/samples/${id}.png`).toString("base64");
    for (let run = 1; run <= repeats; run++) {
      const start = Date.now();
      const x = await extractReport({ image: { data, mediaType: "image/png" } });
      rows.push({ id, run, s: scoreExtraction(t, x), seconds: (Date.now() - start) / 1000 });
      console.log(`${id} #${run}: done in ${((Date.now() - start) / 1000).toFixed(1)} s`);
    }
  }

  const sum = (f: (s: Score) => number) => rows.reduce((a, r) => a + f(r.s), 0);
  const values = sum((s) => s.values.total);
  const correct = sum((s) => s.values.correct);
  const meds = sum((s) => s.meds.total);
  const medsOk = sum((s) => s.meds.correct);
  const silent = rows.flatMap((r) => r.s.silentErrors.map((e) => `${r.id}: ${e}`));
  const extra = rows.flatMap((r) => r.s.extra.map((e) => `${r.id}: ${e}`));
  const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");

  const md = [
    `# Extraction accuracy`,
    ``,
    `Run: ${new Date().toISOString()} · model: ${process.env.CLAUDE_MODEL ?? "claude-opus-5-5"} · ${rows.length} extractions (${Object.keys(truth).length} samples × ${repeats})`,
    ``,
    `| Metric | Result |`,
    `|---|---|`,
    `| Lab values read exactly (value + unit) | **${pct(correct, values)}** (${correct}/${values}) |`,
    `| Medicines read correctly (name, strength, frequency) | **${pct(medsOk, meds)}** (${medsOk}/${meds}) |`,
    `| Invented values (not on the report) | **${extra.length}** |`,
    `| Wrong values NOT flagged as uncertain ("silent errors") | **${silent.length}** |`,
    `| Wrong values flagged as uncertain (highlighted in the confirm step) | ${sum((s) => s.flaggedErrors)} |`,
    `| Non-numeric results correctly set aside | ${sum((s) => s.skippedOk)}/${sum((s) => s.skippedTotal)} |`,
    `| Report date correct | ${rows.filter((r) => r.s.dateOk).length}/${rows.length} |`,
    `| Average time per report | ${(rows.reduce((a, r) => a + r.seconds, 0) / rows.length).toFixed(1)} s |`,
    ``,
    `Every value is also shown to the user to confirm against the paper before any analysis.`,
    ``,
    `## Per sample`,
    ``,
    `| Sample | Values | Medicines | Silent errors | Invented |`,
    `|---|---|---|---|---|`,
    ...rows.map(
      (r) =>
        `| ${r.id} #${r.run} | ${r.s.values.correct}/${r.s.values.total} | ${r.s.meds.correct}/${r.s.meds.total} | ${r.s.silentErrors.length} | ${r.s.extra.length} |`,
    ),
    ``,
    `## Details`,
    ``,
    ...rows.flatMap((r) => (r.s.details.length ? [`**${r.id} #${r.run}**`, ...r.s.details.map((d) => `- ${d}`), ""] : [])),
  ].join("\n");
  writeFileSync("eval/RESULTS.md", md);
  console.log("\n" + md.split("## Per sample")[0]);
  expect(rows.length).toBeGreaterThan(0);
});
