import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { createGoal, listGoals } from "@/lib/services/budget.service";
import { parseGoalInput } from "@/lib/budget-input";
import { fieldErrorResponse, invalidResponse, unauthorized } from "@/lib/api-responses";

// GET /api/goals -> my savings goals
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return NextResponse.json({ goals: await listGoals(user.id) });
}

// POST /api/goals -> add a savings goal
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const parsed = parseGoalInput(await request.json().catch(() => null));
  if (!parsed.success) return invalidResponse(parsed.fieldErrors);
  try {
    return NextResponse.json({ goal: await createGoal(user.id, parsed.data) }, { status: 201 });
  } catch (error) {
    return fieldErrorResponse(error);
  }
}
