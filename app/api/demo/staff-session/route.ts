import { startDemoStaffSession } from "@/lib/auth/staff";
import { isDemoMode } from "@/lib/config";
import { notFound } from "@/lib/errors";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { readString } from "@/lib/records";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    if (!isDemoMode()) throw notFound();
    await startDemoStaffSession(readString(await readJsonObject(request), "staffMemberId"));
    return jsonResponse({ isSignedIn: true });
  });
}
