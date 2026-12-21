"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import type { StaffMember, StaffRole } from "@/lib/auth/staff";
import { sendJson } from "@/lib/api-client";

const ROLE_SUMMARIES: Record<StaffRole, string> = {
  coordinator: "Can open forms, verify payments, cancel registrations, and export.",
  viewer: "Can see registrations and statuses only.",
};

export function DemoSignIn({ members }: { members: StaffMember[] }) {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();

  async function handleSignIn(staffMemberId: string) {
    const result = await sendJson("/api/demo/staff-session", { body: { staffMemberId } });
    if (result.isOk) {
      router.push("/staff");
      router.refresh();
    } else {
      setProblem(result.message);
    }
  }

  return (
    <>
      <p className="page-intro">These fictional accounts exist only in the local demo. Real staff will sign in with approved SEC Google accounts.</p>
      {problem ? <ErrorSummary message={problem} /> : null}
      <ul className="stack">
        {members.map(({ id, displayName, role }) => (
          <li key={id} className="actions">
            <Button variant="secondary" onClick={() => handleSignIn(id)}>Continue as {displayName}</Button>
            <p className="muted">{ROLE_SUMMARIES[role]}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
