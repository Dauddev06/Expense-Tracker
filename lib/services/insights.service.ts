import { getDataSource } from "@/lib/db/data-source";
import { addDays, chapterEnd, chapterStart, currentChapter, shiftChapter, todayString } from "@/lib/dates";
import type { SpendingAccount } from "@/lib/accounts";

// Read-only numbers for the Dashboard chart, the Spendings breakdown and the
// Budgets & insights page. EVERY query filters by userId.

const round = (n: number) => Math.round(n * 100) / 100;

export function daysInChapter(chapter: string): number {
  return Number(chapterEnd(chapter).slice(8, 10));
}

// How much was spent on each day of the month: index 0 = the 1st.
export async function getDailySpending(userId: string, chapter: string): Promise<number[]> {
  const ds = await getDataSource();
  const rows: { day: number; total: string }[] = await ds.query(
    `SELECT EXTRACT(DAY FROM "spentOn")::int AS day, SUM(amount) AS total
       FROM spendings
      WHERE "userId" = $1 AND "spentOn" BETWEEN $2 AND $3
      GROUP BY 1`,
    [userId, chapterStart(chapter), chapterEnd(chapter)],
  );
  const days = new Array<number>(daysInChapter(chapter)).fill(0);
  for (const r of rows) days[r.day - 1] = Number(r.total);
  return days;
}

export type CategoryTotal = { category: string; total: number };

// Total per category between two days (inclusive), biggest first.
export async function getCategoryTotals(userId: string, from: string, to: string): Promise<CategoryTotal[]> {
  const ds = await getDataSource();
  const rows: { category: string; total: string }[] = await ds.query(
    `SELECT category, SUM(amount) AS total
       FROM spendings
      WHERE "userId" = $1 AND "spentOn" BETWEEN $2 AND $3
      GROUP BY category
      ORDER BY 2 DESC`,
    [userId, from, to],
  );
  return rows.map((r) => ({ category: r.category, total: Number(r.total) }));
}

export type DueItem = {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  account: SpendingAccount;
  recurring: boolean;
};

// What is still to pay up to the end of `chapter` (earlier months too),
// soonest first. Read-only: the repeating bills for the month are created
// by the page's own data loading before this runs.
export async function getDueItems(userId: string, chapter: string, limit?: number): Promise<DueItem[]> {
  const ds = await getDataSource();
  const rows: (Omit<DueItem, "amount"> & { amount: string })[] = await ds.query(
    `SELECT id, title, amount, "dueDate"::text AS "dueDate", account,
            ("recurringExpenseId" IS NOT NULL) AS recurring
       FROM planned_expenses
      WHERE "userId" = $1 AND status = 'pending' AND chapter <= $2
      ORDER BY "dueDate" ASC, "createdAt" ASC
      ${limit ? "LIMIT " + Math.floor(limit) : ""}`,
    [userId, chapter],
  );
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }));
}

// "Spent so far this month" against the same days of last month, so the
// comparison is fair on the 5th as much as on the 28th.
export async function getMonthComparison(userId: string) {
  const today = todayString();
  const chapter = currentChapter();
  const dayOfMonth = Number(today.slice(8, 10));
  const lastChapter = shiftChapter(chapter, -1);
  // Same day last month, or its last day when it's shorter (31 Mar -> 28 Feb)
  const lastSameDay = addDays(chapterStart(lastChapter), Math.min(dayOfMonth, daysInChapter(lastChapter)) - 1);

  const [now, before] = await Promise.all([
    getCategoryTotals(userId, chapterStart(chapter), today),
    getCategoryTotals(userId, chapterStart(lastChapter), lastSameDay),
  ]);
  const sum = (list: CategoryTotal[]) => round(list.reduce((s, c) => s + c.total, 0));

  // Per category: how much more (+) or less (−) than last month so far
  const categories = new Set([...now.map((c) => c.category), ...before.map((c) => c.category)]);
  const changes = [...categories]
    .map((category) => {
      const a = now.find((c) => c.category === category)?.total ?? 0;
      const b = before.find((c) => c.category === category)?.total ?? 0;
      return { category, now: a, before: b, change: round(a - b) };
    })
    .sort((x, y) => Math.abs(y.change) - Math.abs(x.change));

  return { dayOfMonth, lastChapter, spentNow: sum(now), spentBefore: sum(before), byCategory: now, changes };
}
