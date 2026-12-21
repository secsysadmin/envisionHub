import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { reportPayment } from "@/lib/payments/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/payment/report">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id } = await context.params;
    await reportPayment(guardian, id, await readJsonObject(request));
    return jsonResponse({ isReported: true });
  });
}
