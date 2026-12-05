import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { listLoans, summarizeLoans, type LoanDTO } from "@/lib/services/loan.service";
import { formatMoney } from "@/lib/constants";
import { friendlyDateInline, todayString } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { Icon } from "@/components/icons";
import { PersonAvatar } from "@/components/person-avatar";

// One card per loan: who, how much is left, how much came back so far.
function LoanCard({ loan, today }: { loan: LoanDTO; today: string }) {
  const settled = loan.status === "settled";
  const given = loan.direction === "given";
  const progress = Math.min(100, Math.round((loan.paid / loan.amount) * 100));
  const payments = loan.payments.length;
  return (
    <li className="card p-4 sm:p-5">
      <Link href={`/loans/${loan.id}`} className="-m-1 flex items-center gap-3 rounded-2xl p-1 hover:bg-surface-2">
        <PersonAvatar
          name={loan.personName}
          size="lg"
          tone={given ? "bg-brand-soft text-brand-ink" : "bg-negative-soft text-negative"}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-ink">{loan.personName}</span>
          <span className={`block text-xs font-medium ${settled ? "text-muted" : given ? "text-positive" : "text-negative"}`}>
            {settled ? "Settled" : given ? "Owes you" : "You owe"} · {given ? "lent" : "borrowed"}{" "}
            {friendlyDateInline(loan.startedOn, today)}
          </span>
        </span>
        <span className="amount text-base text-ink">{formatMoney(settled ? loan.amount : loan.outstanding)}</span>
      </Link>
      {!settled && (
        <>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tile" aria-hidden="true">
            <div
              className={`h-full rounded-full ${given ? "bg-positive-solid" : "bg-negative-solid/70"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              {loan.paid > 0
                ? `${formatMoney(loan.paid)} of ${formatMoney(loan.amount)} ${given ? "back" : "repaid"}${
                    payments ? ` · ${payments} ${payments === 1 ? "payment" : "payments"}` : ""
                  }`
                : given
                  ? "Nothing back yet"
                  : "Nothing repaid yet"}
            </p>
            <Link
              href={`/loans/${loan.id}#pay-title`}
              className={given ? "btn-secondary min-h-9 rounded-full px-3 text-xs" : "btn-primary min-h-9 rounded-full px-3 text-xs"}
            >
              {given ? "Got money back" : "Repay"}
            </Link>
          </div>
        </>
      )}
    </li>
  );
}

export const metadata = { title: "Loans" };
export default async function LoansPage({ searchParams }: PageProps<"/loans">) {
  const { tab } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const loans = await listLoans(user.id);
  const totals = summarizeLoans(loans);
  const today = todayString();
  const open = loans.filter((l) => l.status === "open");
  const settled = loans.filter((l) => l.status === "settled");
  const showSettled = tab === "settled";
  const shown = showSettled ? settled : open;
  const people = (list: LoanDTO[]) => new Set(list.map((l) => l.personName.trim().toLowerCase())).size;
  const owedToMe = open.filter((l) => l.direction === "given");
  const iOwe = open.filter((l) => l.direction === "taken");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Loans</h1>
        <Link href="/loans/new" className="btn-primary">
          <Icon name="plus" className="size-4" />
          New loan
        </Link>
      </div>

      {loans.length === 0 ? (
        <EmptyState
          icon="users"
          message="No loans yet. When you lend or borrow money, add it here."
          actionHref="/loans/new"
          actionLabel="Add a loan"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[20px] bg-positive-soft p-4">
              <p className="text-xs font-medium text-positive">People owe you</p>
              <p className="amount mt-1 text-2xl text-ink">{formatMoney(totals.owedToMe)}</p>
              <p className="mt-0.5 text-xs text-positive">
                {people(owedToMe)} {people(owedToMe) === 1 ? "person" : "people"}
              </p>
            </div>
            <div className="rounded-[20px] bg-negative-soft p-4">
              <p className="text-xs font-medium text-negative">You owe</p>
              <p className="amount mt-1 text-2xl text-ink">{formatMoney(totals.iOwe)}</p>
              <p className="mt-0.5 text-xs text-negative">
                {people(iOwe)} {people(iOwe) === 1 ? "person" : "people"}
              </p>
            </div>
          </div>

          <nav aria-label="Which loans" className="flex rounded-full bg-tile p-1">
            <Link
              href="/loans"
              aria-current={!showSettled ? "page" : undefined}
              className={`flex min-h-10 flex-1 items-center justify-center rounded-full text-sm ${
                !showSettled ? "bg-surface font-semibold text-ink shadow-sm" : "text-muted"
              }`}
            >
              Open ({open.length})
            </Link>
            <Link
              href="/loans?tab=settled"
              aria-current={showSettled ? "page" : undefined}
              className={`flex min-h-10 flex-1 items-center justify-center rounded-full text-sm ${
                showSettled ? "bg-surface font-semibold text-ink shadow-sm" : "text-muted"
              }`}
            >
              Settled ({settled.length})
            </Link>
          </nav>

          {shown.length === 0 ? (
            <p className="card text-center text-muted">
              {showSettled ? "No settled loans yet." : "No open loans. Nobody owes anybody."}
            </p>
          ) : (
            <ul className="space-y-3">
              {shown.map((loan) => (
                <LoanCard key={loan.id} loan={loan} today={today} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
