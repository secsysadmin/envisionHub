import { endSession } from "@/lib/auth/sessions";
import { handleMutation, jsonResponse } from "@/lib/http";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    await endSession("guardian");
    return jsonResponse({ isSignedOut: true });
  });
}
