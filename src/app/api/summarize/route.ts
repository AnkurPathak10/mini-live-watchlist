import { z } from "zod";
import { callOpenRouter } from "@/lib/llm";
import { ensureSimulator } from "@/lib/simulator";
import { buildFacts, summaryIsValid, templateSummary } from "@/lib/summary";
import { parseSymbols } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ symbols: z.array(z.string()) });

export async function POST(request: Request): Promise<Response> {
  ensureSimulator();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      {
        error:
          'Pass a JSON body with a list of symbols, for example {"symbols":["T01","T02"]}.',
      },
      { status: 400 },
    );
  }

  const result = parseSymbols(body.data.symbols.join(","));
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  const facts = buildFacts(result.symbols, Date.now());
  const models = (process.env.OPENROUTER_MODELS ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter((model) => model === "openrouter/free" || model.endsWith(":free"))
    .slice(0, 3);
  let reason = "no_api_key";
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    reason = "llm_failed";
    for (const model of models) {
      const text = await callOpenRouter(model, facts);
      if (!text) continue;
      if (summaryIsValid(text, facts)) {
        return Response.json({ summary: text, source: "ai", model });
      }
      reason = "validation_failed";
    }
  }

  return Response.json({
    summary: templateSummary(facts),
    source: "fallback",
    reason,
  });
}
