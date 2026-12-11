import { runGetQuote } from "@/lib/get-quote";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const inputSchema = z.object({
  symbols: z
    .union([z.array(z.string()), z.string()], {
      error: (issue) =>
        (issue.input === undefined
          ? 'The "symbols" argument is required.'
          : 'The "symbols" argument must be a list of strings or a comma-separated string.') +
        ' Pass a list of ticker symbols, for example {"symbols":["T01","T02"]}.',
    })
    .describe(
      'Ticker symbols, for example ["T01","T02"]. A comma-separated string such as "T01,T02" also works.',
    ),
});

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "get_quote",
      {
        description:
          "Get the latest price (in INR) for one or more fake tickers named T01 to T20. Returns symbol, price, seq (update number) and ts (timestamp in ms) for each symbol. Pass between 1 and 20 symbols.",
        inputSchema,
      },
      ({ symbols }) => {
        const result = runGetQuote(symbols);
        return {
          isError: result.isError,
          content: [{ type: "text", text: result.text }],
        };
      },
    );
  },
  { serverInfo: { name: "mini-live-watchlist", version: "0.1.0" } },
);

export { handler as GET, handler as POST };
