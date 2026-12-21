import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse } from "@/lib/http";
import { startPayment } from "@/lib/payments/service";

export async function POST(
  request: Request,
  context: RouteContext<"/api/registrations/[id]/payment">,
) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    const { id } = await context.params;
    return jsonResponse(await startPayment(guardian, id));
  });
}
