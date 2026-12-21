import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { saveDetails } from "@/lib/registration/service";

export async function PUT(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/details">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id } = await context.params;
    const body = await readJsonObject(request);
    await saveDetails({
      guardian,
      registrationId: id,
      input: body.details,
      isDraft: body.isDraft === true,
    });
    return jsonResponse({ isSaved: true });
  });
}
