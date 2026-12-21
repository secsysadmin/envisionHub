import { requestAccessLink } from "@/lib/auth/guardian";
import { invalidFields } from "@/lib/errors";
import { handleMutation, jsonResponse, readClientAddress, readJsonObject } from "@/lib/http";
import { normalizeEmail } from "@/lib/registration/fields";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    const email = normalizeEmail((await readJsonObject(request)).email);
    if (!email) throw invalidFields({ email: "Enter an email like name@example.com." });
    await requestAccessLink(email, readClientAddress(request));
    return jsonResponse({ isSent: true });
  });
}
