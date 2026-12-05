import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { listSpendings } from "@/lib/services/spending.service";
import { getAllAccountNames } from "@/lib/services/savings-account.service";
import { formatMoney } from "@/lib/constants";
import { addDays, chapterLabel, readChapterParam, todayString } from "@/lib/dates";
import { ChapterNav } from "@/components/chapter-nav";
import { EmptyState } from "@/components/empty-state";
import { CategoryDonut } from "@/components/category-donut";
import { SpendingsBrowser } from "@/components/spendings-browser";

export const metadata = { title: "Spendings" };
export default async function SpendingsPage({ searchParams }: PageProps<"/spendings">) {
  const { chapter: chapterParam } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const chapter = readChapterParam(chapterParam);
  // Server Component: we are ALREADY on the server, so we call the
  // service directly. No fetch, no API route needed for reading.
  const [spendings, accounts] = await Promise.all([
    listSpendings(user.id, { chapter }),
    getAllAccountNames(user.id),
  ]);
  const total = spendings.reduce((sum, s) => sum + s.amount, 0);
  const today = todayString();

  // Totals per category for the ring (biggest first)
  const byCategory = new Map<string, number>();
  for (const s of spendings) byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.amount);
  const totals = [...byCategory.entries()]
    .map(([category, sum]) => ({ category, total: sum }))
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Spendings</h1>
        <ChapterNav chapter={chapter} basePath="/spendings" />
      </div>

      {spendings.length === 0 ? (
        <EmptyState
          icon="receipt"
          message={`No spendings in ${chapterLabel(chapter)}. Whenever you buy something, add it here.`}
          actionHref="/spendings/new"
          actionLabel="Add a spending"
        />
      ) : (
        <>
          <section className="card" aria-labelledby="split-title">
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 id="split-title" className="card-title">
                Where it went
              </h2>
              <Link href="/insights" className="text-sm font-medium text-brand-ink hover:underline">
                Budgets
              </Link>
            </div>
            {totals.length === 1 && totals[0].category === "other" ? (
              <p className="text-sm text-muted">
                {formatMoney(total)} spent. Pick a category when you add a spending to see where your money goes.
              </p>
            ) : (
              <CategoryDonut totals={totals} />
            )}
          </section>

          <SpendingsBrowser spendings={spendings} accounts={accounts} today={today} yesterday={addDays(today, -1)} />
        </>
      )}
    </div>
  );
}
