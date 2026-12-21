import { requireStaffApi } from "@/lib/auth/staff";
import { badRequest } from "@/lib/errors";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { rejectReportedPayment, verifyPayment } from "@/lib/payments/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/staff/registrations/[id]/payment">,
) {
  return handleMutation(request, async () => {
    const staff = await requireStaffApi("coordinator");
    const { id } = await context.params;
    const body = await readJsonObject(request);
    if (body.decision === "verify") await verifyPayment(staff, id, body);
    else if (body.decision === "not_found") await rejectReportedPayment(staff, id, body);
    else throw badRequest("Choose how to resolve this payment.");
    return jsonResponse({ isSaved: true });
  });
}
