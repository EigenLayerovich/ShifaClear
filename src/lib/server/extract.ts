// The one place that asks the AI to read a document. Used by /api/extract and by the
// accuracy evaluation (npm run eval:extract), so both measure exactly the same thing.
import { EXTRACTION_SYSTEM, type Extraction, ExtractionSchema } from "@/lib/clinical/extraction";
import { generateJSON } from "./claude";

export type ExtractInput = {
  image?: { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };
  pdf?: { data: string };
  text?: string;
};

export function extractReport({ image, pdf, text }: ExtractInput): Promise<Extraction> {
  return generateJSON(ExtractionSchema, {
    system: EXTRACTION_SYSTEM,
    images: image ? [image] : undefined,
    pdfs: pdf ? [pdf] : undefined,
    prompt: text?.trim() ? `Copy the values from this report text:\n\n<report>\n${text}\n</report>` : "Copy the values from this document.",
    effort: "medium",
  });
}
