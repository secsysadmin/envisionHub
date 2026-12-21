import { requireGuardianApi } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse } from "@/lib/http";
import { createRegistration } from "@/lib/registration/service";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    const guardian = await requireGuardianApi();
    return jsonResponse({ id: await createRegistration(guardian) }, 201);
  });
}
