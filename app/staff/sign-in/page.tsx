import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/notice";
import { DemoSignIn } from "@/components/staff/demo-sign-in";
import { getStaffMember, listDemoStaff } from "@/lib/auth/staff";
import { isDemoMode } from "@/lib/config";

export const metadata: Metadata = { title: "Staff Sign-in" };

export default async function StaffSignInPage() {
  if (await getStaffMember()) redirect("/staff");
  return (
    <div className="reading-column stack">
      <h1>Staff Sign-In</h1>
      {isDemoMode() ? (
        <DemoSignIn members={await listDemoStaff()} />
      ) : (
        <Notice tone="warning" title="Staff sign-in isn’t available yet">
          <p>It will open once SEC’s Google sign-in is approved and set up for this site.</p>
        </Notice>
      )}
    </div>
  );
}
