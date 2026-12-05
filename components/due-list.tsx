import Link from "next/link";
import { formatMoney } from "@/lib/constants";
import { addDays, friendlyDate } from "@/lib/dates";
import type { DueItem } from "@/lib/services/insights.service";

// How urgent a bill is: overdue (red), this week (amber), later (grey).
export function dueTone(
  dueDate: string,
  today: string,
): { dot: string; text: string; label: string | null } {
  if (dueDate < today)
    return {
      dot: "bg-negative-solid",
      text: "text-negative",
      label: "Overdue",
    };
  if (dueDate <= addDays(today, 7))
    return { dot: "bg-[#f59e0b]", text: "text-warning", label: null };
  return { dot: "bg-faint", text: "text-muted", label: null };
}

// A short list of what's still to pay, soonest first (Dashboard).
export function DueList({ items, today }: { items: DueItem[]; today: string }) {
  return (
    <ul className="-my-1 divide-y divide-line-soft">
      {items.map((item) => {
        const tone = dueTone(item.dueDate, today);
        return (
          <li key={item.id}>
            <Link
              href={`/expected/${item.id}/edit`}
              className="list-row min-h-14 rounded-xl hover:bg-surface-2"
            >
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${tone.dot}`}
              />
              <span className="min-w-0 flex-1">
                <span className="row-title block truncate">{item.title}</span>
                <span className={`block text-xs font-medium ${tone.text}`}>
                  {tone.label ? `${tone.label} · ` : "Due "}
                  {friendlyDate(item.dueDate, today)}
                </span>
              </span>
              <span className="amount text-[15px] text-ink">
                {formatMoney(item.amount)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
