import { requireStaffApi } from "@/lib/auth/staff";
import { invalidFields } from "@/lib/errors";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { CANCELLATION_REASONS, cancelRegistration } from "@/lib/registration/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/staff/registrations/[id]/cancel">,
) {
  return handleMutation(request, async () => {
    const staff = await requireStaffApi("coordinator");
    const { id } = await context.params;
    const { reason } = await readJsonObject(request);
    const knownReason = CANCELLATION_REASONS.find(({ value }) => value === reason);
    if (!knownReason) throw invalidFields({ reason: "Choose a reason." });
    await cancelRegistration({
      registrationId: id,
      actor: { type: "staff", id: staff.id },
      reason: knownReason.value,
    });
    return jsonResponse({ isCancelled: true });
  });
}
