import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getBalances } from "@/lib/services/balance.service";
import { ensureChapterOccurrences } from "@/lib/services/expected.service";
import { getUserAccounts } from "@/lib/services/savings-account.service";
import { getDueItems, getMonthComparison, daysInChapter } from "@/lib/services/insights.service";
import { listBudgets, listGoals } from "@/lib/services/budget.service";
import { accountLabel, balanceOf, type AccountId } from "@/lib/accounts";
import { categoryInfo } from "@/lib/categories";
import { formatMoney } from "@/lib/constants";
import { chapterLabel, currentChapter, todayString } from "@/lib/dates";
import { Icon } from "@/components/icons";

// Months between today and a "YYYY-MM-DD" (at least 1)
function monthsUntil(date: string, today: string): number {
  const [y1, m1] = today.split("-").map(Number);
  const [y2, m2] = date.split("-").map(Number);
  return Math.max((y2 - y1) * 12 + (m2 - m1), 1);
}

export const metadata = { title: "Budgets & insights" };
export default async function InsightsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const chapter = currentChapter();
  const today = todayString();
  // This month's repeating bills must exist before we count what's left to pay
  await ensureChapterOccurrences(user.id, chapter);
  const [balances, accounts, due, compare, budgets, goals] = await Promise.all([
    getBalances(user.id),
    getUserAccounts(user.id),
    getDueItems(user.id, chapter),
    getMonthComparison(user.id),
    listBudgets(user.id),
    listGoals(user.id),
  ]);

  // Safe to spend: the money in Current and Pocket, minus the bills still to
  // pay from them, spread over the days left in the month (today included).
  const spendable = balanceOf(balances, "current") + balanceOf(balances, "pocket");
  const billsFromThem = due
    .filter((d) => d.account === "current" || d.account === "pocket")
    .reduce((s, d) => s + d.amount, 0);
  const daysLeft = daysInChapter(chapter) - compare.dayOfMonth + 1;
  const perDay = Math.max(0, Math.floor((spendable - billsFromThem) / daysLeft));

  const spentThisMonth = (category: string) => compare.byCategory.find((c) => c.category === category)?.total ?? 0;
  const lastMonthName = chapterLabel(compare.lastChapter).split(" ")[0];
  const totalChange =
    compare.spentBefore > 0 ? Math.round(((compare.spentNow - compare.spentBefore) / compare.spentBefore) * 100) : null;
  const bigChanges = compare.changes.filter((c) => Math.abs(c.change) >= 1).slice(0, 3);

  return (
    <div className="space-y-5">
      <h1 className="page-title">Budgets &amp; insights</h1>

      {/* 1. Safe to spend per day */}
      <section className="hero" aria-labelledby="safe-title">
        <h2 id="safe-title" className="text-sm text-hero-ink/80">
          Safe to spend per day
        </h2>
        <p className="amount mt-1 text-4xl">{formatMoney(perDay)}</p>
        <p className="mt-2 text-sm leading-relaxed text-hero-ink/80">
          {formatMoney(spendable)} in Current and Pocket, minus {formatMoney(billsFromThem)} of bills still to pay from them,
          over the {daysLeft} {daysLeft === 1 ? "day" : "days"} left in {chapterLabel(chapter).split(" ")[0]}.
        </p>
      </section>

      {/* 2. Budgets */}
      <section className="card" aria-labelledby="budgets-title">
        <div className="card-header">
          <h2 id="budgets-title" className="card-title">
            Monthly budgets
          </h2>
          <Link href="/insights/budgets" className="btn-link -mr-3">
            {budgets.length ? "Edit" : "Set budgets"}
          </Link>
        </div>
        {budgets.length === 0 ? (
          <p className="text-sm text-muted">
            Give a category a monthly limit, like Food PKR 25,000, and see here how close you are. Pick a category when you add
            a spending so it counts.
          </p>
        ) : (
          <ul className="space-y-4">
            {budgets.map((b) => {
              const c = categoryInfo(b.category);
              const spent = spentThisMonth(b.category);
              const share = Math.round((spent / b.amount) * 100);
              const over = spent > b.amount;
              const close = !over && share >= 85;
              return (
                <li key={b.category}>
                  <p className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-ink">{c.label}</span>
                    <span className="text-muted">
                      <span className="amount text-ink">{formatMoney(spent)}</span> / {formatMoney(b.amount)}
                    </span>
                  </p>
                  <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-tile"
                    role="progressbar"
                    aria-label={`${c.label} budget used`}
                    aria-valuenow={Math.min(share, 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`h-full rounded-full ${over ? "bg-negative-solid" : close ? "bg-[#f59e0b]" : "bg-brand"}`}
                      style={{ width: `${Math.min(share, 100)}%` }}
                    />
                  </div>
                  {over ? (
                    <p className="mt-1 text-xs font-medium text-negative">{formatMoney(spent - b.amount)} over budget</p>
                  ) : close ? (
                    <p className="mt-1 text-xs font-medium text-warning">Almost used up: {formatMoney(b.amount - spent)} left</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3. Compared with last month, on the same days */}
      <section className="card" aria-labelledby="compare-title">
        <h2 id="compare-title" className="card-title">
          Compared with {lastMonthName}
        </h2>
        <p className="row-meta">
          1–{compare.dayOfMonth} of each month, so it&apos;s a fair comparison
        </p>
        <ul className="mt-3 divide-y divide-line-soft text-[15px]">
          <li className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-ink-2">Spent so far</span>
            <span className="text-right">
              <span className="amount text-ink">{formatMoney(compare.spentNow)}</span>
              {totalChange !== null && (
                <span className={`ml-2 text-sm font-semibold ${totalChange > 0 ? "text-negative" : "text-positive"}`}>
                  {totalChange > 0 ? "▲" : "▼"} {Math.abs(totalChange)}%
                </span>
              )}
            </span>
          </li>
          {bigChanges.map((c) => (
            <li key={c.category} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-2">{categoryInfo(c.category).label}</span>
              <span className={`amount text-sm ${c.change > 0 ? "text-negative" : "text-positive"}`}>
                {c.change > 0 ? "+" : "−"}
                {formatMoney(Math.abs(c.change))}
              </span>
            </li>
          ))}
        </ul>
        {compare.spentBefore === 0 && compare.spentNow === 0 && (
          <p className="mt-2 text-sm text-muted">No spendings yet in either month.</p>
        )}
      </section>

      {/* 4. Savings goals */}
      <section aria-labelledby="goals-title" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="goals-title" className="card-title">
            Savings goals
          </h2>
          <Link href="/insights/goals/new" className="btn-link -mr-3">
            <Icon name="plus" className="size-4" />
            Add goal
          </Link>
        </div>
        {goals.length === 0 ? (
          <p className="card text-sm text-muted">
            Saving up for something? Add a goal and link it to your Savings account: its balance shows how close you are.
          </p>
        ) : (
          <ul className="space-y-3">
            {goals.map((g) => {
              const saved = Math.max(balanceOf(balances, g.account as AccountId), 0);
              const share = Math.min(Math.round((saved / g.target) * 100), 100);
              const left = Math.max(g.target - saved, 0);
              const perMonth = g.targetDate && left > 0 ? Math.ceil(left / monthsUntil(g.targetDate, today)) : 0;
              return (
                <li key={g.id}>
                  <Link href={`/insights/goals/${g.id}`} className="flex items-center gap-4 rounded-[20px] bg-brand-soft p-4 hover:brightness-[0.98]">
                    <span
                      role="img"
                      aria-label={`${share}% saved`}
                      className="flex size-14 shrink-0 items-center justify-center rounded-full"
                      style={{ background: `conic-gradient(var(--brand) 0 ${share}%, var(--line) ${share}% 100%)` }}
                    >
                      <span className="amount flex size-11 items-center justify-center rounded-full bg-brand-soft text-xs text-brand-ink">
                        {share}%
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{g.name}</span>
                      <span className="block text-xs text-ink-2">
                        {formatMoney(saved)} of {formatMoney(g.target)} · in {accountLabel(g.account, accounts)}
                      </span>
                      {left === 0 ? (
                        <span className="mt-0.5 block text-xs font-medium text-positive">Reached. Well done!</span>
                      ) : perMonth > 0 ? (
                        <span className="mt-0.5 block text-xs text-brand-ink">
                          Put away {formatMoney(perMonth)} a month by {chapterLabel(g.targetDate!.slice(0, 7))}
                        </span>
                      ) : null}
                    </span>
                    <Icon name="chevron-right" className="size-4 text-faint" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
