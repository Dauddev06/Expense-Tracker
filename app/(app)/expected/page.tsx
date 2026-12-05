import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import {
  ensureChapterOccurrences,
  listCarriedOver,
  listPlanned,
  summarizePlanned,
  type PlannedDTO,
} from "@/lib/services/expected.service";
import { getUserAccounts } from "@/lib/services/savings-account.service";
import { getBalances } from "@/lib/services/balance.service";
import { formatMoney } from "@/lib/constants";
import { accountLabel, balanceOf, type AccountId } from "@/lib/accounts";
import {
  addDays,
  chapterLabel,
  currentChapter,
  readChapterParam,
  todayString,
} from "@/lib/dates";
import { ChapterNav } from "@/components/chapter-nav";
import { EmptyState } from "@/components/empty-state";
import { PaidList, PendingList } from "@/components/planned-list";
import { Icon } from "@/components/icons";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Monday of the week `date` is in ("YYYY-MM-DD")
function mondayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Mon = 0
  return addDays(date, -weekday);
}

export const metadata = { title: "Bills & expected" };
export default async function ExpectedPage({
  searchParams,
}: PageProps<"/expected">) {
  const { chapter: chapterParam } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const chapter = readChapterParam(chapterParam);
  // Create this month's repeating items first (safe to do on every visit)
  await ensureChapterOccurrences(user.id, chapter);
  const isThisMonth = chapter === currentChapter();
  const [items, balances, accounts, carried] = await Promise.all([
    listPlanned(user.id, chapter),
    getBalances(user.id),
    getUserAccounts(user.id),
    // A new month never hides unpaid expected expenses: they show up here until paid
    isThisMonth ? listCarriedOver(user.id, chapter) : Promise.resolve([]),
  ]);
  const today = todayString();
  const pending = items.filter((i) => i.status === "pending");
  const paid = items.filter((i) => i.status === "done");
  const summary = summarizePlanned([...items, ...carried]);
  const allPending = [...carried, ...pending];
  const totalCount = items.length + carried.length;
  const paidShare =
    summary.total > 0 ? Math.round((summary.paid / summary.total) * 100) : 0;

  // Can each account cover what is still to be paid from it?
  const owedPerAccount = new Map<AccountId, number>();
  for (const p of allPending)
    owedPerAccount.set(
      p.account,
      (owedPerAccount.get(p.account) ?? 0) + p.amount,
    );
  const short = [...owedPerAccount.entries()]
    .map(([account, owed]) => ({
      account,
      missing: Math.round((owed - balanceOf(balances, account)) * 100) / 100,
    }))
    .filter((s) => s.missing > 0);

  // Group what's left: late, this week, later
  const weekEnd = addDays(today, 6);
  const overdue = isThisMonth
    ? allPending.filter((p) => p.dueDate < today)
    : [];
  const thisWeek = isThisMonth
    ? allPending.filter((p) => p.dueDate >= today && p.dueDate <= weekEnd)
    : [];
  const later = isThisMonth
    ? allPending.filter((p) => p.dueDate > weekEnd)
    : pending;

  // The week strip: a dot on each day that has a bill
  const monday = mondayOf(today);
  const week = WEEKDAYS.map((name, i) => {
    const date = addDays(monday, i);
    const onDay = [...items, ...carried].filter((p) => p.dueDate === date);
    const dot = onDay.some((p) => p.status === "pending")
      ? date < today
        ? "bg-negative-solid"
        : "bg-[#f59e0b]"
      : onDay.length > 0
        ? "bg-positive-solid"
        : "";
    return {
      name,
      date,
      day: Number(date.slice(8, 10)),
      dot,
      count: onDay.length,
    };
  });

  const group = (
    id: string,
    title: string,
    list: PlannedDTO[],
    tone = "text-muted",
  ) =>
    list.length > 0 && (
      <section aria-labelledby={id} className="space-y-2">
        <h2 id={id} className={`group-label ${tone}`}>
          <span>{title}</span>
          <span className="amount">
            {formatMoney(list.reduce((s, p) => s + p.amount, 0))}
          </span>
        </h2>
        <div
          className={`card py-4 sm:py-4 ${tone === "text-negative" ? "ring-negative/30" : ""}`}
        >
          <PendingList
            items={list}
            balances={balances}
            today={today}
            accounts={accounts}
          />
        </div>
      </section>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Bills &amp; expected</h1>
        <Link href={`/expected/new?chapter=${chapter}`} className="btn-primary">
          <Icon name="plus" className="size-4" />
          Add bill
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChapterNav chapter={chapter} basePath="/expected" />
        <Link href="/expected/recurring" className="btn-link -mr-3">
          <Icon name="repeat" className="size-4" />
          Repeating
        </Link>
      </div>

      {totalCount === 0 ? (
        <EmptyState
          icon="calendar"
          message={`Nothing planned for ${chapterLabel(chapter)}. Add what you expect to pay, like rent or electricity, so nothing surprises you.`}
          actionHref={`/expected/new?chapter=${chapter}`}
          actionLabel="Add a bill"
        />
      ) : (
        <>
          <section className="card" aria-labelledby="left-title">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="left-title" className="text-sm text-muted">
                Still to pay{isThisMonth ? "" : ` in ${chapterLabel(chapter)}`}
              </h2>
              <p className="text-xs text-muted">
                {allPending.length} of {totalCount} left
              </p>
            </div>
            <p className="amount mt-1 text-[32px] text-ink">
              {formatMoney(summary.stillToPay)}
            </p>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-tile"
              role="progressbar"
              aria-label="Paid so far"
              aria-valuenow={paidShare}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${paidShare}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {formatMoney(summary.paid)} of {formatMoney(summary.total)} paid
            </p>
            {isThisMonth && allPending.length > 0 && (
              <p
                className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${short.length ? "text-warning" : "text-positive"}`}
              >
                <Icon
                  name={short.length ? "alert" : "check-circle"}
                  className="size-4"
                />
                {short.length
                  ? short
                      .map(
                        (s) =>
                          `${accountLabel(s.account, accounts)} is ${formatMoney(s.missing)} short`,
                      )
                      .join(" · ")
                  : "Your accounts can cover all of it"}
              </p>
            )}
          </section>

          {isThisMonth && (
            <section aria-label="This week" className="grid grid-cols-7 gap-1">
              {week.map((d) => {
                const isToday = d.date === today;
                return (
                  <div
                    key={d.date}
                    className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] ${
                      isToday ? "bg-brand text-on-brand" : "text-muted"
                    }`}
                  >
                    <span>{d.name}</span>
                    <span
                      className={`amount text-base ${isToday ? "text-on-brand" : "text-ink"}`}
                    >
                      {d.day}
                    </span>
                    <span
                      className={`size-1.5 rounded-full ${d.dot || "bg-transparent"}`}
                      aria-label={
                        d.count
                          ? `${d.count} ${d.count === 1 ? "bill" : "bills"}`
                          : undefined
                      }
                    />
                  </div>
                );
              })}
            </section>
          )}

          {group("overdue-title", "Overdue", overdue, "text-negative")}
          {group("week-title", "This week", thisWeek)}
          {group("later-title", isThisMonth ? "Later" : "Still to pay", later)}

          {allPending.length === 0 && (
            <p className="card flex items-center gap-2 text-positive">
              <Icon name="check-circle" />
              Everything for {chapterLabel(chapter)} is paid.
            </p>
          )}

          {paid.length > 0 && (
            <section aria-labelledby="paid-title" className="space-y-2">
              <h2 id="paid-title" className="group-label">
                <span>Paid</span>
                <span className="amount">{formatMoney(summary.paid)}</span>
              </h2>
              <div className="card py-4 sm:py-4">
                <PaidList items={paid} today={today} accounts={accounts} />
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
