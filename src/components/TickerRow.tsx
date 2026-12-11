import { formatChange, formatPrice } from "@/lib/format";
import { changePct, isStale, type RowState } from "@/lib/watchlist";

export default function TickerRow({
  row,
  now,
}: {
  row: RowState;
  now: number;
}) {
  const change = formatChange(changePct(row));
  const changeColor = change.startsWith("+")
    ? "text-up"
    : change.startsWith("-")
      ? "text-down"
      : "text-muted";
  const stale = isStale(row, now);

  return (
    <li
      className={`grid grid-cols-[3ch_minmax(0,1fr)_4.5rem] items-center gap-x-2 gap-y-1 p-3 text-sm min-[400px]:grid-cols-[minmax(3ch,1fr)_minmax(0,8rem)_5rem_3rem] sm:text-base ${stale ? "opacity-60" : ""}`}
    >
      <span className="font-bold">{row.symbol}</span>
      <span className="wrap-anywhere text-right tabular-nums">
        {formatPrice(row.price)}
      </span>
      <span className={`wrap-anywhere text-right tabular-nums ${changeColor}`}>
        {change}
      </span>
      {stale && (
        <span className="border-stale/45 bg-stale/25 col-start-3 justify-self-end rounded-md border px-1.5 py-1 text-xs font-semibold min-[400px]:col-start-4">
          STALE
        </span>
      )}
    </li>
  );
}
