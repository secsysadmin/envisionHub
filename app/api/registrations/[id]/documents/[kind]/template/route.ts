import { requireGuardianApi } from "@/lib/auth/guardian";
import { requireDocumentKind } from "@/lib/documents/params";
import { readTemplateForGuardian } from "@/lib/documents/service";
import { handleRequest, pdfAttachment } from "@/lib/http";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/registrations/[id]/documents/[kind]/template">,
) {
  return handleRequest(async () => {
    const guardian = await requireGuardianApi();
    const params = await context.params;
    const kind = requireDocumentKind(params.kind);
    const bytes = await readTemplateForGuardian({ guardian, registrationId: params.id, kind });
    return pdfAttachment(bytes, `blank-${kind.replaceAll("_", "-")}.pdf`);
  });
}
