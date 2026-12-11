import { ensureSimulator, subscribe } from "@/lib/simulator";
import { getQuotes } from "@/lib/store";
import { parseSymbols } from "@/lib/validate";
import type { SnapshotQuote, Tick } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function sseMessage(
  event: "snapshot" | "tick",
  data: { quotes: SnapshotQuote[] } | Tick,
): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function GET(request: Request): Response {
  ensureSimulator();
  const { searchParams } = new URL(request.url);
  const result = parseSymbols(searchParams.get("symbols"));
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  const symbols = new Set(result.symbols);
  const encoder = new TextEncoder();
  const { signal } = request;
  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      if (signal.aborted) {
        controller.close();
        return;
      }

      const now = Date.now();
      const quotes = getQuotes(result.symbols).map(
        ({ lastUpdateAt, ...quote }) => ({
          ...quote,
          ageMs: now - lastUpdateAt,
        }),
      );
      controller.enqueue(encoder.encode(sseMessage("snapshot", { quotes })));

      const unsubscribe = subscribe((tick) => {
        if (symbols.has(tick.symbol)) {
          controller.enqueue(encoder.encode(sseMessage("tick", tick)));
        }
      });
      const ping = setInterval(() => {
        controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15000);

      function disconnect() {
        cleanup?.();
        controller.close();
      }

      cleanup = () => {
        unsubscribe();
        clearInterval(ping);
        signal.removeEventListener("abort", disconnect);
      };
      signal.addEventListener("abort", disconnect, { once: true });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
