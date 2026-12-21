import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { recordAudit } from "@/lib/audit";
import { readSessionTokenHash, startSession } from "@/lib/auth/sessions";
import { getConfig } from "@/lib/config";
import { getDatabase, inTransaction } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";

export type StaffRole = "viewer" | "coordinator";
export type StaffMember = { id: string; displayName: string; role: StaffRole };

export const getStaffMember = cache(async (): Promise<StaffMember | null> => {
  const tokenHash = await readSessionTokenHash("staff");
  if (!tokenHash) return null;
  const [member] = await getDatabase()<StaffMember[]>`
    select staff_members.id, display_name, role from sessions
    join staff_members on staff_members.id = sessions.staff_member_id
    where sessions.token_hash = ${tokenHash} and sessions.expires_at > now()
      and staff_members.is_active`;
  return member ?? null;
});

export async function requireStaffPage(): Promise<StaffMember> {
  const member = await getStaffMember();
  if (!member) redirect("/staff/sign-in");
  return member;
}

export async function requireStaffApi(
  requiredRole: StaffRole = "viewer",
): Promise<StaffMember> {
  const member = await getStaffMember();
  if (!member) {
    throw new AppError({
      status: 401,
      code: "signed_out",
      message: "Sign in to the staff workspace to continue.",
    });
  }
  if (requiredRole === "coordinator" && member.role !== "coordinator") {
    throw new AppError({
      status: 403,
      code: "forbidden",
      message: "Your staff role doesn’t allow this action.",
    });
  }
  return member;
}

export async function listDemoStaff(): Promise<StaffMember[]> {
  if (!getConfig().isDemo) return [];
  return getDatabase()<StaffMember[]>`
    select id, display_name, role from staff_members
    where is_active and email like '%@staff.example.org' order by role`;
}

export async function startDemoStaffSession(staffMemberId: string): Promise<void> {
  const member = (await listDemoStaff()).find(({ id }) => id === staffMemberId);
  if (!member) throw notFound();
  await inTransaction(async (tx) => {
    await startSession(tx, "staff", member.id);
    await recordAudit(tx, {
      actor: { type: "staff", id: member.id },
      action: "staff.demo_signed_in",
    });
  });
}
