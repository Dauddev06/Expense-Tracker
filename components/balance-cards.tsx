import Link from "next/link";
import type { AccountInfo } from "@/lib/accounts";
import { formatMoney } from "@/lib/constants";
import { Icon, IconTile } from "@/components/icons";

export type AccountCard = {
  info: AccountInfo;
  balance: number; // now, or at the end of a past month
  // Optional: what it started the month with ("carried over" from last month)
  opening?: { amount: number; month: string };
};

// One tile per account, two to a row on phones. Tapping a tile opens that
// account's own page. Sadqa (a reminder, not money) gets its own pink tile.
export function BalanceCards({ cards, chapter }: { cards: AccountCard[]; chapter?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {cards.map(({ info, balance, opening }) => {
        const isSadqa = info.value === "sadqa";
        return (
          <Link
            key={info.value}
            href={`/accounts/${info.value}${chapter ? `?chapter=${chapter}` : ""}`}
            className={`group flex flex-col gap-2 rounded-[18px] p-4 ring-1 transition active:scale-[0.99] ${
              isSadqa ? "bg-sadqa-soft ring-sadqa/20 hover:ring-sadqa/40" : "bg-surface ring-line hover:ring-brand/40"
            }`}
          >
            <span className="flex items-center gap-2">
              <IconTile name={info.icon} tone={isSadqa ? "bg-surface text-sadqa" : info.tone} size="sm" />
              <span className={`min-w-0 flex-1 truncate text-sm ${isSadqa ? "font-medium text-sadqa" : "text-muted"}`}>
                {info.label}
              </span>
              <Icon name="chevron-right" className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5" />
            </span>
            <span className={`amount text-[22px] ${isSadqa ? "text-sadqa" : "text-ink"}`}>{formatMoney(balance)}</span>
            {opening && (
              <span className="-mt-1 truncate text-xs text-muted">
                Started {opening.month} with {formatMoney(opening.amount)}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
