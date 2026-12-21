import { requireStaffApi } from "@/lib/auth/staff";
import { requireDocumentKind } from "@/lib/documents/params";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { reviewDocument } from "@/lib/staff/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/staff/registrations/[id]/documents/[kind]/review">,
) {
  return handleMutation(request, async () => {
    const staff = await requireStaffApi("coordinator");
    const { id, kind } = await context.params;
    await reviewDocument(
      staff,
      { registrationId: id, kind: requireDocumentKind(kind) },
      await readJsonObject(request),
    );
    return jsonResponse({ isSaved: true });
  });
}
