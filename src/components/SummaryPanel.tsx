import { useState } from "react";
import { z } from "zod";
import { WATCHLIST } from "@/lib/watchlist";

const summarySchema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("ai"), summary: z.string(), model: z.string() }),
  z.object({ source: z.literal("fallback"), summary: z.string() }),
]);

export default function SummaryPanel() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    text: string;
    caption: string;
  } | null>(null);
  const [error, setError] = useState(false);

  async function summarize() {
    setLoading(true);
    setError(false);
    setResult(null);
    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbols: WATCHLIST }),
      });
      if (!response.ok) {
        setError(true);
        return;
      }
      const parsed = summarySchema.safeParse(await response.json());
      if (!parsed.success) {
        setError(true);
        return;
      }
      const { data } = parsed;
      const time = new Date().toLocaleTimeString();
      setResult({
        text: data.summary,
        caption:
          data.source === "ai"
            ? `Summary by ${data.model} · ${time}`
            : `Snapshot at ${time}`,
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={summarize}
        disabled={loading}
        className="border-line bg-surface focus-visible:outline-muted min-h-11 rounded-md border px-3 py-2 text-sm font-semibold focus-visible:outline-2 disabled:opacity-60"
      >
        {loading ? "Summarizing..." : "Summarize"}
      </button>
      {(result || error) && (
        <div
          role="status"
          className="border-line bg-surface wrap-anywhere mt-2 rounded-xl border p-3 text-sm"
        >
          {result && (
            <>
              <p className="whitespace-pre-line">{result.text}</p>
              <p className="text-muted mt-2 text-xs">{result.caption}</p>
            </>
          )}
          {error && <p>Couldn’t load a summary. Try again.</p>}
        </div>
      )}
    </div>
  );
}
