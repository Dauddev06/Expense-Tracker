// Hand-written parsers for budgets and savings goals (same style as the
// other lib/*-input.ts files).
import { amountError, asObject, finish, readAmount, readText, type FieldErrors, type ParseResult } from "@/lib/input-helpers";
import { isCategory, type CategoryId } from "@/lib/categories";
import { isDateString } from "@/lib/dates";

export type BudgetsInput = { category: CategoryId; amount: number }[];

// Body: { budgets: { food: 25000, transport: 10000, ... } }
// Empty / 0 means "no budget for this category".
export function parseBudgetsInput(body: unknown): ParseResult<BudgetsInput> {
  const raw = asObject(asObject(body).budgets);
  const fieldErrors: FieldErrors = {};
  const data: BudgetsInput = [];
  for (const [category, value] of Object.entries(raw)) {
    if (!isCategory(category)) continue;
    if (value === null || value === "" || value === 0 || value === undefined) continue;
    const amount = readAmount(value);
    const problem = amountError(amount);
    if (problem) fieldErrors[category] = [problem];
    else data.push({ category, amount });
  }
  return finish(fieldErrors, data);
}

export type GoalInput = { name: string; target: number; account: string; targetDate: string | null };

export function parseGoalInput(body: unknown): ParseResult<GoalInput> {
  const b = asObject(body);
  const fieldErrors: FieldErrors = {};
  const name = readText(b.name);
  const target = readAmount(b.target);
  const account = typeof b.account === "string" && b.account ? b.account : "savings";
  const targetDate = typeof b.targetDate === "string" && b.targetDate ? b.targetDate : null;

  if (name.length < 1) fieldErrors.name = ["Give the goal a name"];
  if (name.length > 60) fieldErrors.name = ["Keep it under 60 characters"];
  const problem = amountError(target);
  if (problem) fieldErrors.target = [problem];
  if (account.length > 20) fieldErrors.account = ["Pick a savings account"];
  if (targetDate !== null && !isDateString(targetDate)) fieldErrors.targetDate = ["Pick a valid date"];

  return finish(fieldErrors, { name, target, account, targetDate });
}
