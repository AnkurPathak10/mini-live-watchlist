import { z } from "zod";
import { ALL_SYMBOLS } from "./store";

const symbolSchema = z.enum(ALL_SYMBOLS);

export type ParseResult =
  | { ok: true; symbols: string[] }
  | { ok: false; error: string };

export function parseSymbols(raw: string | null | undefined): ParseResult {
  const symbols = (raw ?? "")
    .split(",")
    .map((symbol) => symbol.trim().toUpperCase())
    .filter(Boolean);

  if (symbols.length === 0) {
    return {
      ok: false,
      error:
        "No symbols provided. Pass a comma-separated list, for example symbols=T01,T02. Valid symbols are T01 to T20.",
    };
  }
  if (symbols.length > ALL_SYMBOLS.length) {
    return {
      ok: false,
      error: `Too many symbols (${symbols.length}). You can request at most 20 symbols at a time.`,
    };
  }

  const unknown = symbols.find(
    (symbol) => !symbolSchema.safeParse(symbol).success,
  );
  if (unknown) {
    return {
      ok: false,
      error: `Unknown symbol "${unknown}". Valid symbols are T01 to T20.`,
    };
  }

  return { ok: true, symbols: [...new Set(symbols)] };
}
