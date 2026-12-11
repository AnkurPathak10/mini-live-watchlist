import { ensureSimulator } from "./simulator";
import { getQuoteTicks } from "./store";
import { parseSymbols } from "./validate";

export interface ToolResult {
  isError: boolean;
  text: string;
}

const RECOVERY_HINT =
  ' Call get_quote again with a corrected list, for example {"symbols":["T01","T02"]}.';

export function runGetQuote(symbols: string | string[]): ToolResult {
  ensureSimulator();
  const raw = Array.isArray(symbols) ? symbols.join(",") : symbols;
  const result = parseSymbols(raw);
  if (!result.ok) {
    return { isError: true, text: result.error + RECOVERY_HINT };
  }

  return {
    isError: false,
    text: JSON.stringify({ quotes: getQuoteTicks(result.symbols) }),
  };
}
