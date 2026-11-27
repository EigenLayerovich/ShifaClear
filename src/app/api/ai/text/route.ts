import { z } from "zod";
import { streamText, toErrorResponse } from "@/lib/server/claude";

const Body = z.object({
  prompt: z.string().min(1).max(20000),
  system: z.string().max(10000).optional(),
  effort: z.enum(["low", "medium", "high"]).optional(),
});

// POST /api/ai/text  { prompt, system?, effort? }  ->  streamed plain text
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Send JSON with a non-empty 'prompt'." }, { status: 400 });
  }
  try {
    return new Response(streamText(parsed.data), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
