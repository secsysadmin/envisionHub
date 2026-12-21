import { requireStaffApi } from "@/lib/auth/staff";
import { toFileName } from "@/lib/documents/kinds";
import { requireDocumentKind } from "@/lib/documents/params";
import { handleRequest, pdfAttachment } from "@/lib/http";
import { readDocumentForStaff } from "@/lib/staff/service";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/staff/registrations/[id]/documents/[kind]/file">,
) {
  return handleRequest(async () => {
    const staff = await requireStaffApi("coordinator");
    const params = await context.params;
    const kind = requireDocumentKind(params.kind);
    const { bytes, reference } = await readDocumentForStaff(staff, {
      registrationId: params.id,
      kind,
    });
    return pdfAttachment(bytes, toFileName(kind, reference));
  });
}
