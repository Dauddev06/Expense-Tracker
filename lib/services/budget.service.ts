import { getDataSource, getRepo } from "@/lib/db/data-source";
import type { Budget } from "@/lib/db/entities/Budget";
import type { SavingsGoal } from "@/lib/db/entities/SavingsGoal";
import type { BudgetsInput, GoalInput } from "@/lib/budget-input";
import { FieldError } from "./errors";
import { assertOwnAccounts } from "./savings-account.service";
import type { AccountId } from "@/lib/accounts";

// Budgets (a monthly limit per spending category) and savings goals.
// EVERY query filters by userId.

export type BudgetDTO = { category: string; amount: number };
export type GoalDTO = {
  id: string;
  name: string;
  target: number;
  account: string;
  targetDate: string | null;
};

export async function listBudgets(userId: string): Promise<BudgetDTO[]> {
  const repo = await getRepo("Budget");
  const rows = await repo.find({ where: { userId }, order: { amount: "DESC" } });
  return rows.map((b) => ({ category: b.category, amount: b.amount }));
}

// Replaces ALL of a user's budgets with the given list (one form saves them all).
export async function setBudgets(userId: string, input: BudgetsInput): Promise<BudgetDTO[]> {
  const ds = await getDataSource();
  await ds.transaction(async (m) => {
    const repo = m.getRepository<Budget>("Budget");
    await repo.delete({ userId });
    if (input.length > 0) {
      await repo.insert(input.map((b) => ({ userId, category: b.category, amount: b.amount })));
    }
  });
  return listBudgets(userId);
}

function toGoalDTO(g: SavingsGoal): GoalDTO {
  return { id: g.id, name: g.name, target: g.target, account: g.account, targetDate: g.targetDate };
}

export async function listGoals(userId: string): Promise<GoalDTO[]> {
  const repo = await getRepo("SavingsGoal");
  const rows = await repo.find({ where: { userId }, order: { createdAt: "ASC" } });
  return rows.map(toGoalDTO);
}

export async function getGoal(userId: string, id: string): Promise<GoalDTO | null> {
  const repo = await getRepo("SavingsGoal");
  const row = await repo.findOne({ where: { id, userId } });
  return row ? toGoalDTO(row) : null;
}

async function assertSavingsAccount(userId: string, account: string) {
  if (account !== "savings" && !account.startsWith("sv_")) {
    throw new FieldError("account", "Pick Savings or one of your savings accounts");
  }
  const ds = await getDataSource();
  await assertOwnAccounts(ds.manager, userId, [account as AccountId]);
}

export async function createGoal(userId: string, input: GoalInput): Promise<GoalDTO> {
  await assertSavingsAccount(userId, input.account);
  const repo = await getRepo("SavingsGoal");
  const saved = await repo.save(repo.create({ ...input, userId }));
  return toGoalDTO(saved);
}

export async function updateGoal(userId: string, id: string, input: GoalInput): Promise<GoalDTO | null> {
  const repo = await getRepo("SavingsGoal");
  const existing = await repo.findOne({ where: { id, userId } });
  if (!existing) return null;
  if (existing.account !== input.account) await assertSavingsAccount(userId, input.account);
  await repo.update({ id, userId }, input);
  return toGoalDTO(repo.merge(existing, input));
}

export async function deleteGoal(userId: string, id: string): Promise<boolean> {
  const repo = await getRepo("SavingsGoal");
  const result = await repo.delete({ id, userId });
  return (result.affected ?? 0) > 0;
}
