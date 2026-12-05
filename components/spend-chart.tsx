import Link from "next/link";
import { formatMoney } from "@/lib/constants";

// A bar per day of the month: how much was spent that day.
// Today's bar is in the brand colour; days still to come are faint stubs.
// Tapping a day with spending opens the Spendings page at that day.
// Plain HTML + CSS (no chart library). The numbers are also in a visually
// hidden table, so screen readers get them as data.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function chapterMonth(chapter: string) {
  return MONTHS[Number(chapter.slice(5, 7)) - 1];
}

export function SpendChart({
  days,
  chapter,
  today,
}: {
  days: number[]; // index 0 = the 1st
  chapter: string; // "2026-12"
  today: string; // "2026-12-05"
}) {
  const isThisMonth = today.startsWith(chapter);
  const todayIndex = isThisMonth ? Number(today.slice(8, 10)) - 1 : -1;
  const max = Math.max(...days, 1);
  const last = days.length;
  const labels = new Set([1, 8, 15, 22, last]);

  return (
    <div>
      <div className="flex h-28 items-end gap-[3px]">
        {days.map((amount, i) => {
          const future = isThisMonth && i > todayIndex;
          const height = future ? 4 : Math.max((amount / max) * 100, amount > 0 ? 6 : 3);
          const tone = i === todayIndex ? "bg-brand" : future ? "bg-line-soft" : amount > 0 ? "bg-brand/30" : "bg-tile";
          const bar = (
            <span
              className={`block w-full rounded-[4px] transition ${tone}`}
              style={{ height: future ? "4px" : `${height}%` }}
            />
          );
          if (future || amount <= 0) {
            return (
              <div key={i} aria-hidden="true" className="flex h-full flex-1 items-end">
                {bar}
              </div>
            );
          }
          const day = `${chapter}-${String(i + 1).padStart(2, "0")}`;
          return (
            <Link
              key={i}
              href={`/spendings${isThisMonth ? "" : `?chapter=${chapter}`}#day-${day}`}
              aria-label={`${i + 1} ${chapterMonth(chapter)}: ${formatMoney(amount)} spent. See that day.`}
              title={`${i + 1}: ${formatMoney(amount)}`}
              className="flex h-full flex-1 items-end rounded-[4px] outline-offset-2 transition hover:opacity-75"
            >
              {bar}
            </Link>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px] text-[10px] text-muted" aria-hidden="true">
        {days.map((_, i) => (
          <span key={i} className={`flex-1 text-center ${i === todayIndex ? "font-semibold text-brand-ink" : ""}`}>
            {i === todayIndex ? "Today" : labels.has(i + 1) ? i + 1 : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Spent per day</caption>
        <tbody>
          {days.map((amount, i) =>
            amount > 0 ? (
              <tr key={i}>
                <th scope="row">
                  {chapter}-{String(i + 1).padStart(2, "0")}
                </th>
                <td>{formatMoney(amount)}</td>
              </tr>
            ) : null,
          )}
        </tbody>
      </table>
    </div>
  );
}
