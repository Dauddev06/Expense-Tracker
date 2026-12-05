import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { deleteGoal, updateGoal } from "@/lib/services/budget.service";
import { parseGoalInput } from "@/lib/budget-input";
import { isUuid } from "@/lib/spending-input";
import { fieldErrorResponse, invalidResponse, notFoundResponse, unauthorized } from "@/lib/api-responses";

// PATCH /api/goals/:id -> change a savings goal
export async function PATCH(request: Request, ctx: RouteContext<"/api/goals/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFoundResponse("Goal");

  const parsed = parseGoalInput(await request.json().catch(() => null));
  if (!parsed.success) return invalidResponse(parsed.fieldErrors);
  try {
    const goal = await updateGoal(user.id, id, parsed.data);
    return goal ? NextResponse.json({ goal }) : notFoundResponse("Goal");
  } catch (error) {
    return fieldErrorResponse(error);
  }
}

// DELETE /api/goals/:id
export async function DELETE(_request: Request, ctx: RouteContext<"/api/goals/[id]">) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFoundResponse("Goal");
  return (await deleteGoal(user.id, id)) ? new NextResponse(null, { status: 204 }) : notFoundResponse("Goal");
}
