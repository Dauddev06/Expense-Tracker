import { categoryInfo } from "@/lib/categories";
import { formatMoney } from "@/lib/constants";
import type { CategoryTotal } from "@/lib/services/insights.service";

// A ring split by category (CSS conic-gradient, no chart library), with the
// month's total in the middle and a legend next to it.
// Shows the 4 biggest categories; the rest are added together as "More".
export function CategoryDonut({ totals, label = "spent" }: { totals: CategoryTotal[]; label?: string }) {
  const sum = totals.reduce((s, t) => s + t.total, 0);
  if (sum <= 0) return null;

  const top = totals.slice(0, 4).map((t) => ({ ...categoryInfo(t.category), total: t.total }));
  const rest = totals.slice(4).reduce((s, t) => s + t.total, 0);
  const slices = rest > 0 ? [...top, { value: "more", short: "More", color: "#d4d4d8", total: rest }] : top;

  // Where each slice ends, in % of the ring
  const ends = slices.map((_, i) => (slices.slice(0, i + 1).reduce((t, s) => t + s.total, 0) / sum) * 100);
  const stops = slices.map((s, i) => `${s.color} ${i === 0 ? 0 : ends[i - 1]}% ${ends[i]}%`).join(", ");
  const description = slices.map((s) => `${s.short} ${Math.round((s.total / sum) * 100)}%`).join(", ");

  return (
    <div className="flex items-center gap-5">
      <div
        role="img"
        aria-label={`Spending by category: ${description}`}
        className="flex size-32 shrink-0 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(${stops})` }}
      >
        <div className="flex size-[88px] flex-col items-center justify-center rounded-full bg-surface">
          <span className="amount text-base text-ink">{formatMoney(sum).replace("PKR ", "")}</span>
          <span className="text-[11px] text-muted">{label}</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm" aria-hidden="true">
        {slices.map((s) => (
          <li key={s.value} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 truncate text-ink-2">{s.short}</span>
            <span className="amount text-ink">{Math.round((s.total / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
