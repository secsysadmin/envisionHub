import { requireGuardianApi } from "@/lib/auth/guardian";
import { getDatabase } from "@/lib/db";
import { toFileName } from "@/lib/documents/kinds";
import { requireDocumentKind } from "@/lib/documents/params";
import { readCompletedDocument } from "@/lib/documents/service";
import { handleRequest, pdfAttachment } from "@/lib/http";
import { getGuardianRegistration } from "@/lib/registration/service";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/registrations/[id]/documents/[kind]/file">,
) {
  return handleRequest(async () => {
    const guardian = await requireGuardianApi();
    const params = await context.params;
    const kind = requireDocumentKind(params.kind);
    const { id, reference } = await getGuardianRegistration(guardian, params.id);
    const bytes = await readCompletedDocument(getDatabase(), id, kind);
    return pdfAttachment(bytes, toFileName(kind, reference));
  });
}
