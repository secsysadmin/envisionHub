import { RegistrationTable } from "@/components/staff/registration-table";
import { requireStaffPage } from "@/lib/auth/staff";
import { listRegistrations, parseListFilters } from "@/lib/staff/service";

export default async function StaffPage() {
  const member = await requireStaffPage();
  const initialResult = await listRegistrations(parseListFilters({}));
  return (
    <RegistrationTable
      initialResult={JSON.parse(JSON.stringify(initialResult))}
      canExport={member.role === "coordinator"}
    />
  );
}
