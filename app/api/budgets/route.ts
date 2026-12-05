import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { listBudgets, setBudgets } from "@/lib/services/budget.service";
import { parseBudgetsInput } from "@/lib/budget-input";
import { invalidResponse, unauthorized } from "@/lib/api-responses";

// GET /api/budgets -> my monthly budgets, one per category
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return NextResponse.json({ budgets: await listBudgets(user.id) });
}

// PUT /api/budgets  { budgets: { food: 25000, ... } } -> replaces all my budgets
export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = parseBudgetsInput(await request.json().catch(() => null));
  if (!parsed.success) return invalidResponse(parsed.fieldErrors);
  return NextResponse.json({ budgets: await setBudgets(user.id, parsed.data) });
}
