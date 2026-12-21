import { requireStaffApi } from "@/lib/auth/staff";
import { handleMutation, jsonResponse, readJsonObject } from "@/lib/http";
import { listRegistrations, parseListFilters } from "@/lib/staff/service";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    await requireStaffApi();
    return jsonResponse(await listRegistrations(parseListFilters(await readJsonObject(request))));
  });
}
