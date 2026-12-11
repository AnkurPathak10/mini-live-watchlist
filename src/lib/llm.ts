import { z } from "zod";
import type { SummaryFacts } from "../types";

const SYSTEM_MESSAGE = `You write a short summary of a stock watchlist.
Reply with 2 or 3 lines of plain text. No markdown, no bullet points, no title.
Use only the facts in the JSON the user sends.
Copy every number exactly as written in the JSON text fields (priceText, changeText) and in secondsSinceUpdate.
Do not calculate, round, convert, or add any other number.
Mention the biggest mover. Mention each stale ticker, or say that no ticker is stale.
Put the biggest mover's symbol, priceText, and changeText on the first line.
Start a new line for the stale tickers. If staleTickers is empty, write "No tickers are stale." on that line.
Leave all other tickers out.`;

const completionSchema = z.object({
  choices: z.array(
    z.object({ message: z.object({ content: z.string().nullish() }) }),
  ),
});

export async function callOpenRouter(
  model: string,
  facts: SummaryFacts,
): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  let status = 0;
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 300,
          reasoning: { enabled: false },
          messages: [
            { role: "system", content: SYSTEM_MESSAGE },
            { role: "user", content: JSON.stringify(facts) },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      },
    );
    status = response.status;
    if (response.ok) {
      const completion = completionSchema.safeParse(await response.json());
      if (completion.success) {
        const text = completion.data.choices[0]?.message.content?.trim();
        if (text && !text.includes(apiKey)) return text;
      }
    }
  } catch {
    // Network and decoding errors use the same fallback as an HTTP failure.
  }

  console.warn(model, status);
  return null;
}
