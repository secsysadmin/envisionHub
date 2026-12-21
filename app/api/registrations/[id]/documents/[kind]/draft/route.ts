import { requireGuardianApi } from "@/lib/auth/guardian";
import { requireDocumentKind } from "@/lib/documents/params";
import { saveDocumentDraft } from "@/lib/documents/service";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";

export async function PUT(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/documents/[kind]/draft">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id, kind } = await context.params;
    await saveDocumentDraft(
      { guardian, registrationId: id, kind: requireDocumentKind(kind) },
      await readJsonObject(request),
    );
    return jsonResponse({ isSaved: true });
  });
}
