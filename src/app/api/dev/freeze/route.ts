import { freezeTicker } from "@/lib/simulator";
import { parseSymbols } from "@/lib/validate";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  if (process.env.NODE_ENV === "production") {
    return new Response(null, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const result = parseSymbols(searchParams.get("symbol"));
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  if (result.symbols.length !== 1) {
    return Response.json(
      { error: "Pass one symbol, for example symbol=T01." },
      { status: 400 },
    );
  }

  const [symbol] = result.symbols;
  const ms = 8000;
  freezeTicker(symbol, ms);
  return Response.json({ frozen: symbol, ms });
}
