import { redeemAccessLink } from "@/lib/auth/guardian";
import { handleMutation, jsonResponse, readClientAddress, readJsonObject } from "@/lib/http";
import { readString } from "@/lib/records";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    const token = readString(await readJsonObject(request), "token");
    await redeemAccessLink(token, readClientAddress(request));
    return jsonResponse({ isVerified: true });
  });
}
