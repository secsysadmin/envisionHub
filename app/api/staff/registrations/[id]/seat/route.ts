import { requireStaffApi } from "@/lib/auth/staff";
import { handleMutation, jsonResponse } from "@/lib/http";
import { assignSeat } from "@/lib/staff/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/staff/registrations/[id]/seat">,
) {
  return handleMutation(request, async () => {
    const staff = await requireStaffApi("coordinator");
    const { id } = await context.params;
    await assignSeat(staff, id);
    return jsonResponse({ isSaved: true });
  });
}
