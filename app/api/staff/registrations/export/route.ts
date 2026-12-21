import { requireStaffApi } from "@/lib/auth/staff";
import { handleMutation, readJsonObject } from "@/lib/http";
import { exportRegistrations, parseExportKind, parseListFilters } from "@/lib/staff/service";

export async function POST(request: Request) {
  return handleMutation(request, async () => {
    const staff = await requireStaffApi("coordinator");
    const input = await readJsonObject(request);
    const csv = await exportRegistrations(staff, parseListFilters(input), parseExportKind(input));
    return new Response(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="envision-registrations.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  });
}
