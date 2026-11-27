// Server-only Claude helpers. Never import this file from a "use client" component:
// it reads ANTHROPIC_API_KEY, which must stay on the server.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

// "low" = fastest replies (good for live demos), "medium" = model default,
// "high" = slower but more careful. Override per call or with CLAUDE_EFFORT.
export type Effort = "low" | "medium" | "high";
const DEFAULT_EFFORT = (process.env.CLAUDE_EFFORT as Effort | undefined) ?? "medium";

// If Claude declines a request, the API retries it on a fallback model inside the
// same call instead of returning an empty answer.
const FALLBACK: { betas: Anthropic.Beta.AnthropicBeta[]; fallbacks: "default" } = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
};

const client = new Anthropic();

export type AskOptions = {
  /** Who the AI is and how it should behave. Keep it stable between calls. */
  system?: string;
  /** What you want this time. */
  prompt: string;
  /** Optional images (base64 data, no "data:" prefix). */
  images?: { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" }[];
  /** Optional PDFs (base64, no "data:" prefix). Claude reads both the text and the page images. */
  pdfs?: { data: string }[];
  effort?: Effort;
  maxTokens?: number;
};

function buildMessages(opts: AskOptions): Anthropic.Beta.BetaMessageParam[] {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...(opts.pdfs ?? []).map(
      (pdf): Anthropic.Beta.BetaContentBlockParam => ({
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: pdf.data },
      }),
    ),
    ...(opts.images ?? []).map(
      (img): Anthropic.Beta.BetaContentBlockParam => ({
        type: "image",
        source: { type: "base64", media_type: img.mediaType, data: img.data },
      }),
    ),
    { type: "text", text: opts.prompt },
  ];
  return [{ role: "user", content }];
}

export class AIRefusalError extends Error {}
class MissingKeyError extends Error {}

function ensureKey() {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    throw new MissingKeyError(
      "No ANTHROPIC_API_KEY found. Copy .env.example to .env.local, add your key, then restart the dev server.",
    );
  }
}

/** One-shot text answer. */
export async function generateText(opts: AskOptions): Promise<string> {
  ensureKey();
  const response = await client.beta.messages.create({
    ...FALLBACK,
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    system: opts.system,
    output_config: { effort: opts.effort ?? DEFAULT_EFFORT },
    messages: buildMessages(opts),
  });
  if (response.stop_reason === "refusal") {
    throw new AIRefusalError(response.stop_details?.explanation ?? "The AI declined this request.");
  }
  return response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/**
 * Structured answer that matches a zod schema. Use this whenever the UI needs
 * fields (title, tags, steps...) instead of free text.
 */
export async function generateJSON<S extends z.ZodType>(schema: S, opts: AskOptions): Promise<z.infer<S>> {
  ensureKey();
  const response = await client.beta.messages.parse({
    ...FALLBACK,
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    system: opts.system,
    output_config: { effort: opts.effort ?? DEFAULT_EFFORT, format: betaZodOutputFormat(schema) },
    messages: buildMessages(opts),
  });
  if (response.stop_reason === "refusal") {
    throw new AIRefusalError(response.stop_details?.explanation ?? "The AI declined this request.");
  }
  if (response.parsed_output == null) {
    throw new Error("The AI answer did not match the expected format.");
  }
  return response.parsed_output;
}

/** Streams plain text as it is written, so the UI can show words appearing live. */
export function streamText(opts: AskOptions): ReadableStream<Uint8Array> {
  ensureKey(); // throws before streaming starts, so the route can return a JSON error
  const encoder = new TextEncoder();
  const stream = client.beta.messages.stream({
    ...FALLBACK,
    model: MODEL,
    max_tokens: opts.maxTokens ?? 64000,
    system: opts.system,
    output_config: { effort: opts.effort ?? DEFAULT_EFFORT },
    messages: buildMessages(opts),
  });

  return new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\n[The AI declined this request.]"));
        }
        controller.close();
      } catch (err) {
        // Headers are already sent, so report the problem inside the text stream.
        const res = toErrorResponse(err);
        const { error } = (await res.json()) as { error: string };
        controller.enqueue(encoder.encode(`\n\n[Error: ${error}]`));
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });
}

/** Turns SDK errors into a short message and HTTP status for API routes. */
export function toErrorResponse(err: unknown): Response {
  if (err instanceof MissingKeyError) {
    return Response.json({ error: err.message }, { status: 500 });
  }
  if (err instanceof AIRefusalError) {
    return Response.json({ error: err.message }, { status: 422 });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return Response.json({ error: "ANTHROPIC_API_KEY is missing or invalid. Check .env.local." }, { status: 500 });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return Response.json({ error: "Too many requests. Wait a few seconds and try again." }, { status: 429 });
  }
  if (err instanceof Anthropic.APIError) {
    return Response.json({ error: `AI service error (${err.status}).` }, { status: 502 });
  }
  console.error(err);
  return Response.json({ error: err instanceof Error ? err.message : "Unexpected error." }, { status: 500 });
}
