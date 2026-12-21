import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StaffHeader } from "@/components/staff/staff-header";
import { getStaffMember } from "@/lib/auth/staff";

export const metadata: Metadata = {
  title: { default: "Staff Workspace", template: "%s | EnVision Staff" },
  robots: { index: false },
};

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const member = await getStaffMember();
  return (
    <>
      <StaffHeader
        member={member && { displayName: member.displayName, role: member.role }}
      />
      <main id="main" tabIndex={-1}>{children}</main>
    </>
  );
}
