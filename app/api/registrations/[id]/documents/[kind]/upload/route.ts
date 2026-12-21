import { requireGuardianApi } from "@/lib/auth/guardian";
import { requireDocumentKind } from "@/lib/documents/params";
import { uploadDocument } from "@/lib/documents/service";
import { MAX_UPLOAD_BYTES } from "@/lib/documents/upload";
import { badRequest } from "@/lib/errors";
import { handleMutation, jsonResponse, readBytes } from "@/lib/http";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/documents/[kind]/upload">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id, kind } = await context.params;
    if (request.headers.get("content-type") !== "application/pdf") {
      throw badRequest("Choose a PDF file.");
    }
    await uploadDocument(
      { guardian, registrationId: id, kind: requireDocumentKind(kind) },
      {
        bytes: await readBytes(request, MAX_UPLOAD_BYTES),
        isAttested: request.headers.get("x-form-attested") === "true",
      },
    );
    return jsonResponse({ isSubmitted: true });
  });
}
