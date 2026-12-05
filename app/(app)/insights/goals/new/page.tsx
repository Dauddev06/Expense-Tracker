import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getBalances } from "@/lib/services/balance.service";
import { FormCard } from "@/components/page-header";
import { GoalForm } from "@/components/goal-form";

export const metadata = { title: "New savings goal" };
export default async function NewGoalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const balances = await getBalances(user.id);

  return (
    <FormCard
      back={{ href: "/insights", label: "Back to budgets & insights" }}
      title="New savings goal"
      intro="Link it to the account you save in. Its balance is your progress."
    >
      <GoalForm balances={balances} />
    </FormCard>
  );
}
