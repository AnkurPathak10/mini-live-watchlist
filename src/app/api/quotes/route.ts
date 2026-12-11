import { ensureSimulator } from "@/lib/simulator";
import { getQuotes } from "@/lib/store";
import { parseSymbols } from "@/lib/validate";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  ensureSimulator();
  const { searchParams } = new URL(request.url);
  const result = parseSymbols(searchParams.get("symbols"));
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  const quotes = getQuotes(result.symbols).map(
    ({ symbol, price, seq, ts }) => ({
      symbol,
      price,
      seq,
      ts,
    }),
  );
  return Response.json({ quotes });
}
