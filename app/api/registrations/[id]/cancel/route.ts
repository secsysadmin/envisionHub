import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse } from "@/lib/http";
import { cancelRegistration } from "@/lib/registration/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/cancel">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id } = await context.params;
    await cancelRegistration({
      registrationId: id,
      actor: { type: "guardian", id: guardian.id },
      guardianId: guardian.id,
      reason: "guardian_request",
    });
    return jsonResponse({ isCancelled: true });
  });
}
