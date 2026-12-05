import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getBalances } from "@/lib/services/balance.service";
import { getGoal } from "@/lib/services/budget.service";
import { isUuid } from "@/lib/spending-input";
import { ConfirmAction } from "@/components/confirm-action";
import { FormCard } from "@/components/page-header";
import { GoalForm } from "@/components/goal-form";

export const metadata = { title: "Savings goal" };
export default async function EditGoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isUuid(id)) notFound();

  const [goal, balances] = await Promise.all([getGoal(user.id, id), getBalances(user.id)]);
  if (!goal) notFound();

  return (
    <div className="space-y-4">
      <FormCard back={{ href: "/insights", label: "Back to budgets & insights" }} title="Edit savings goal">
        <GoalForm
          goalId={goal.id}
          balances={balances}
          defaultValues={{ name: goal.name, target: goal.target, account: goal.account, targetDate: goal.targetDate ?? "" }}
        />
      </FormCard>
      <div className="mx-auto max-w-xl">
        <ConfirmAction
          label="Delete this goal"
          title={`Delete ${goal.name}?`}
          message="Only the goal is removed. The money in your account doesn't change."
          confirmLabel="Yes, delete it"
          url={`/api/goals/${goal.id}`}
          successMessage="Goal deleted"
          redirectTo="/insights"
          variant="link"
        />
      </div>
    </div>
  );
}
