import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getDashboard } from "@/lib/services/dashboard.service";
import { chapterOf } from "@/lib/services/account.service";
import { hasOpeningBalances } from "@/lib/services/ledger.service";
import { getDailySpending, getDueItems } from "@/lib/services/insights.service";
import { listLoans, summarizeLoans } from "@/lib/services/loan.service";
import { formatMoney } from "@/lib/constants";
import { accountLabel } from "@/lib/accounts";
import {
  chapterLabel,
  currentChapter,
  friendlyDate,
  readChapterParam,
  todayString,
} from "@/lib/dates";
import { BalanceCards } from "@/components/balance-cards";
import { ChapterNav } from "@/components/chapter-nav";
import { DueList } from "@/components/due-list";
import { SpendChart } from "@/components/spend-chart";
import { Icon } from "@/components/icons";

export const metadata = { title: "Dashboard" };

// The Dashboard is the month at a glance ("chapter"): all your money, how
// it changed since the 1st, what you spent day by day, each account, what's
// still to pay and who owes whom.
export default async function DashboardPage({
  searchParams,
}: PageProps<"/home">) {
  const { chapter: chapterParam } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const chapter = readChapterParam(chapterParam);
  const month = chapterLabel(chapter);
  const isThisMonth = chapter === currentChapter();
  // All at the same time: one round trip to the database instead of several.
  // The "due soon" list waits for the dashboard, which first creates this
  // month's repeating bills.
  const [hasStarted, [d, due], daily, loans] = await Promise.all([
    hasOpeningBalances(user.id),
    getDashboard(user.id, chapter).then(
      async (dash) =>
        [
          dash,
          isThisMonth ? await getDueItems(user.id, chapter, 4) : [],
        ] as const,
    ),
    getDailySpending(user.id, chapter),
    listLoans(user.id),
  ]);
  // Brand-new users first tell us how much money they have
  if (!hasStarted) redirect("/welcome");

  const today = todayString();
  const monthName = month.split(" ")[0]; // "December"
  const owed = summarizeLoans(loans);

  // How much all your money changed since the 1st (Sadqa is not money)
  const openingTotal = d.accounts
    .filter((a) => a.value !== "sadqa")
    .reduce((sum, a) => sum + chapterOf(d.ledger, a.value).opening, 0);
  const change = Math.round((d.total - openingTotal) * 100) / 100;
  const daysSoFar = isThisMonth ? Number(today.slice(8, 10)) : daily.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] font-medium text-muted">Hi, {user.name}</p>
        <ChapterNav chapter={chapter} basePath="/home" />
      </div>

      {/* 1. All your money, big */}
      <section aria-labelledby="total-title">
        <h1
          id="total-title"
          className="text-xs font-semibold tracking-[0.08em] text-muted uppercase"
        >
          {isThisMonth
            ? "All your money today"
            : `All your money at the end of ${monthName}`}
        </h1>
        <p className="big-number mt-2 text-ink">
          {formatMoney(d.total).replace("PKR ", "")}
          <span className="ml-2 align-middle text-lg font-medium tracking-normal text-muted">
            PKR
          </span>
        </p>
        <p className="mt-2 text-sm">
          <span
            className={`font-semibold ${change >= 0 ? "text-positive" : "text-negative"}`}
          >
            {change >= 0 ? "▲" : "▼"} {formatMoney(Math.abs(change))}
          </span>
          <span className="text-muted"> since 1 {monthName.slice(0, 3)}</span>
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="tile px-3 py-2.5">
            <p className="text-[11px] font-medium text-muted">Income</p>
            <p className="amount mt-0.5 text-[15px] text-positive">
              +{formatMoney(d.income.received)}
            </p>
            {d.income.expected > d.income.received && (
              <p className="truncate text-[11px] text-muted">
                {formatMoney(d.income.expected - d.income.received).replace(
                  "PKR ",
                  "",
                )}{" "}
                to come
              </p>
            )}
          </div>
          <Link
            href={d.added.items.length ? "#added-title" : "/money/add"}
            className="tile px-3 py-2.5 transition hover:ring-brand/40"
          >
            <p className="text-[11px] font-medium text-muted">Money added</p>
            {d.added.total > 0 ? (
              <p className="amount mt-0.5 text-[15px] text-positive">
                +{formatMoney(d.added.total)}
              </p>
            ) : (
              <p className="mt-0.5 text-[13px] font-medium text-brand-ink">
                + Add
              </p>
            )}
          </Link>
          <Link
            href={`/expected${isThisMonth ? "" : `?chapter=${chapter}`}`}
            className="tile px-3 py-2.5 transition hover:ring-brand/40"
          >
            <p className="text-[11px] font-medium text-muted">Still to pay</p>
            <p className="amount mt-0.5 text-[15px] text-warning">
              {formatMoney(d.toPay.stillToPay)}
            </p>
          </Link>
        </div>
      </section>

      {/* 2. Spent day by day */}
      <section aria-labelledby="spent-title" className="card">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="spent-title" className="card-title">
            Spent in {monthName}
          </h2>
          <Link
            href={`/spendings${isThisMonth ? "" : `?chapter=${chapter}`}`}
            className="amount text-[15px] text-negative hover:underline"
          >
            {formatMoney(d.spending.total)}
          </Link>
        </div>
        <SpendChart days={daily} chapter={chapter} today={today} />
        <p className="mt-3 text-xs text-muted">
          About{" "}
          {formatMoney(Math.round(d.spending.total / Math.max(daysSoFar, 1)))} a
          day
          {isThisMonth
            ? ` · ${formatMoney(daily[daysSoFar - 1] ?? 0)} today`
            : ""}
        </p>
      </section>

      {/* 3. Each account */}
      <section aria-labelledby="accounts-title" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="accounts-title" className="card-title">
            {isThisMonth ? "Accounts" : `Accounts at the end of ${monthName}`}
          </h2>
          <Link href="/accounts" className="btn-link -mr-3">
            Manage
          </Link>
        </div>
        <BalanceCards
          chapter={isThisMonth ? undefined : chapter}
          cards={d.accounts.map((info) => ({
            info,
            balance: chapterOf(d.ledger, info.value).closing,
          }))}
        />
      </section>

      {/* 4. Due soon (this month only) */}
      {isThisMonth && (
        <section aria-labelledby="due-title" className="card">
          <div className="card-header mb-2">
            <h2 id="due-title" className="card-title">
              Due soon
            </h2>
            <Link href="/expected" className="btn-link -mr-3">
              {d.toPay.pendingCount > 0
                ? `${formatMoney(d.toPay.stillToPay)} left`
                : "All bills"}
            </Link>
          </div>
          {due.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Icon name="check-circle" className="size-4 text-positive" />
              Nothing left to pay this month.{" "}
              <Link
                href="/expected/new"
                className="font-medium text-brand-ink underline"
              >
                Plan a bill
              </Link>
            </p>
          ) : (
            <DueList items={due} today={today} />
          )}
        </section>
      )}

      {/* 5. Loans: who owes whom */}
      <section aria-label="Loans" className="grid grid-cols-2 gap-3">
        <Link
          href="/loans"
          className="rounded-[18px] bg-positive-soft p-4 transition hover:brightness-[0.98]"
        >
          <p className="text-xs font-medium text-positive">People owe you</p>
          <p className="amount mt-1 text-xl text-ink">
            {formatMoney(owed.owedToMe)}
          </p>
        </Link>
        <Link
          href="/loans"
          className="rounded-[18px] bg-negative-soft p-4 transition hover:brightness-[0.98]"
        >
          <p className="text-xs font-medium text-negative">You owe</p>
          <p className="amount mt-1 text-xl text-ink">
            {formatMoney(owed.iOwe)}
          </p>
        </Link>
      </section>

      {/* 6. Biggest spendings of the month */}
      {d.spending.biggest.length > 0 && (
        <section aria-labelledby="biggest-title" className="card">
          <div className="card-header mb-2">
            <h2 id="biggest-title" className="card-title">
              Biggest spendings
            </h2>
            <Link
              href={`/spendings${isThisMonth ? "" : `?chapter=${chapter}`}`}
              className="btn-link -mr-3"
            >
              See all
            </Link>
          </div>
          <ul className="-my-1 divide-y divide-line-soft">
            {d.spending.biggest.slice(0, 3).map((s) => (
              <li key={s.id}>
                <Link
                  href={`/spendings/${s.id}`}
                  className="list-row min-h-14 rounded-xl hover:bg-surface-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="row-title block truncate">{s.title}</span>
                    <span className="row-meta block">
                      {friendlyDate(s.spentOn, today)} ·{" "}
                      {accountLabel(s.account, d.accounts)}
                    </span>
                  </span>
                  <span className="amount money-out">
                    −{formatMoney(s.amount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Money added by hand this month (not income). Hidden when empty:
          the "Money added" tile above links to the form instead. */}
      {d.added.items.length > 0 && (
        <section aria-labelledby="added-title" className="card scroll-mt-20">
          <div className="card-header mb-2">
            <div>
              <h2 id="added-title" className="card-title">
                Money added in {monthName}
              </h2>
              <p className="row-meta">On top of income</p>
            </div>
            <Link href="/money/add" className="btn-link -mr-3">
              Add money
            </Link>
          </div>
          <ul className="-my-1 divide-y divide-line-soft">
            {d.added.items.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/movements/${e.id}`}
                  className="list-row min-h-14 rounded-xl hover:bg-surface-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="row-title block truncate">
                      {e.note ?? "Added money"}
                    </span>
                    <span className="row-meta block">
                      {friendlyDate(e.occurredOn, today)} · into{" "}
                      {accountLabel(e.toAccount!, d.accounts)}
                    </span>
                  </span>
                  <span className="amount money-in">
                    +{formatMoney(e.amount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
