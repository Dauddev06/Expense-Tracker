import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { listBudgets } from "@/lib/services/budget.service";
import { getCategoryTotals } from "@/lib/services/insights.service";
import { chapterEnd, chapterStart, currentChapter, shiftChapter } from "@/lib/dates";
import { FormCard } from "@/components/page-header";
import { BudgetsForm } from "@/components/budgets-form";

export const metadata = { title: "Monthly budgets" };
export default async function BudgetsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const last = shiftChapter(currentChapter(), -1);
  const [budgets, lastMonth] = await Promise.all([
    listBudgets(user.id),
    getCategoryTotals(user.id, chapterStart(last), chapterEnd(last)),
  ]);

  return (
    <FormCard
      back={{ href: "/insights", label: "Back to budgets & insights" }}
      title="Monthly budgets"
      intro="A limit for each kind of spending, every month. Leave a box empty for no limit."
    >
      <BudgetsForm
        current={Object.fromEntries(budgets.map((b) => [b.category, b.amount]))}
        lastMonth={Object.fromEntries(lastMonth.map((c) => [c.category, c.total]))}
      />
    </FormCard>
  );
}
