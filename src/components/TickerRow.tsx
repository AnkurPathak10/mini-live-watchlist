import { changePct, isStale, type RowState } from "@/lib/watchlist";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

const percent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function TickerRow({
  row,
  now,
}: {
  row: RowState;
  now: number;
}) {
  const change = Number(changePct(row).toFixed(2));
  const changeColor =
    change > 0 ? "text-up" : change < 0 ? "text-down" : "text-muted";
  const stale = isStale(row, now);

  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto_5rem_3rem] items-center gap-2 p-3 text-sm sm:text-base ${stale ? "opacity-60" : ""}`}
    >
      <span className="font-bold">{row.symbol}</span>
      <span className="text-right tabular-nums">{inr.format(row.price)}</span>
      <span className={`text-right tabular-nums ${changeColor}`}>
        {percent.format(change / 100)}
      </span>
      {stale && (
        <span className="border-stale/45 bg-stale/25 justify-self-end rounded-md border px-1.5 py-1 text-xs font-semibold">
          STALE
        </span>
      )}
    </li>
  );
}
