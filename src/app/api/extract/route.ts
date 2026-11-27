// POST /api/extract — reads a photo, PDF or pasted text and returns the printed values.
// The AI only copies; the browser shows the values for the user to confirm, and only then
// does the deterministic engine evaluate them.
import { z } from "zod";
import { EXTRACTION_SYSTEM, ExtractionSchema } from "@/lib/clinical/extraction";
import { generateJSON, toErrorResponse } from "@/lib/server/claude";

// ~3 MB of base64. Vercel rejects request bodies above 4.5 MB; the browser downsizes photos first.
const MAX_B64 = 4_000_000;

const Body = z
  .object({
    image: z
      .object({
        data: z.string().max(MAX_B64),
        mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      })
      .optional(),
    pdf: z.object({ data: z.string().max(MAX_B64) }).optional(),
    text: z.string().max(20000).optional(),
  })
  .refine((b) => b.image || b.pdf || b.text?.trim(), "Send an image, a PDF or text.");

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const tooBig = parsed.error.issues.some((i) => i.code === "too_big");
    return Response.json(
      { error: tooBig ? "The file is too large. Use a photo or a PDF under 3 MB." : "Send a photo, a PDF or the report text." },
      { status: tooBig ? 413 : 400 },
    );
  }
  const { image, pdf, text } = parsed.data;
  try {
    const result = await generateJSON(ExtractionSchema, {
      system: EXTRACTION_SYSTEM,
      images: image ? [image] : undefined,
      pdfs: pdf ? [pdf] : undefined,
      prompt: text?.trim()
        ? `Copy the values from this report text:\n\n<report>\n${text}\n</report>`
        : "Copy the values from this document.",
      effort: "medium",
    });
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
