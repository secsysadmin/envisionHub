import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse } from "@/lib/http";
import { submitReview } from "@/lib/registration/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/review">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id } = await context.params;
    await submitReview(guardian, id);
    return jsonResponse({ isSubmitted: true });
  });
}
