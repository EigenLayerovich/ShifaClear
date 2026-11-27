"use client";

import { useRef, useState } from "react";
import { Alert, Button, Card, Textarea } from "@/components/ui";
import { useSettings } from "@/components/Settings";
import { downscaleImage, fileToBase64, postJSON } from "@/lib/ai-client";
import { type Extraction, extractionToDocument, type RowMeta } from "@/lib/clinical/extraction";
import type { PatientContext, RawDocument } from "@/lib/clinical/types";

export type ScanResult = {
  doc: RawDocument;
  labMeta: RowMeta[];
  medMeta: RowMeta[];
  context: Partial<PatientContext>;
  skipped: string[];
  preview: { kind: "image"; url: string } | { kind: "pdf"; name: string } | { kind: "text"; text: string };
};

const PDF_MAX = 3 * 1024 * 1024;

export function ScanPanel({ onResult }: { onResult: (r: ScanResult) => void }) {
  const { t } = useSettings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPaste, setShowPaste] = useState(false);
  const [text, setText] = useState("");
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function run(body: object, preview: ScanResult["preview"]) {
    setBusy(true);
    setError(null);
    try {
      const x = await postJSON<Extraction>("/api/extract", body);
      if (!x.readable) throw new Error(x.problem || t.noValuesFound);
      if (!x.biomarkers.length && !x.medications.length) throw new Error(t.noValuesFound);
      onResult({ ...extractionToDocument(x), skipped: x.skipped, preview });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      if (file.type === "application/pdf") {
        if (file.size > PDF_MAX) throw new Error(t.fileTooBig);
        const { data } = await fileToBase64(file);
        await run({ pdf: { data } }, { kind: "pdf", name: file.name });
      } else {
        const img = await downscaleImage(file);
        await run({ image: { data: img.data, mediaType: img.mediaType } }, { kind: "image", url: img.previewUrl });
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">{t.scanTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.scanIntro}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <Button onClick={() => cameraRef.current?.click()} disabled={busy} className="sm:hidden">
          <span aria-hidden>📷</span> {t.takePhoto}
        </Button>
        <Button onClick={() => fileRef.current?.click()} loading={busy && !showPaste} disabled={busy}>
          <span aria-hidden>📄</span> {t.uploadFile}
        </Button>
        <Button variant="secondary" onClick={() => setShowPaste(!showPaste)} disabled={busy} aria-expanded={showPaste}>
          {t.pasteText}
        </Button>
      </div>

      {showPaste && (
        <div className="flex flex-col gap-2">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder={t.pasteHint} />
          <Button
            className="self-start"
            loading={busy}
            disabled={!text.trim()}
            onClick={() => run({ text }, { kind: "text", text })}
          >
            {t.readReport}
          </Button>
        </div>
      )}

      {busy && <Alert tone="info">{t.reading}</Alert>}
      {error && <Alert>{error}</Alert>}
      <p className="text-xs text-muted">{t.privacy}</p>
    </Card>
  );
}
