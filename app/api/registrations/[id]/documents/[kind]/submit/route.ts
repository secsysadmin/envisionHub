import { requireGuardianApi } from "@/lib/auth/guardian";
import { requireDocumentKind } from "@/lib/documents/params";
import { submitDocument } from "@/lib/documents/service";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/documents/[kind]/submit">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id, kind } = await context.params;
    await submitDocument(
      { guardian, registrationId: id, kind: requireDocumentKind(kind) },
      await readJsonObject(request),
    );
    return jsonResponse({ isSubmitted: true });
  });
}
