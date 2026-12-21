"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { StaffRole } from "@/lib/auth/staff";
import { sendJson } from "@/lib/api-client";
import styles from "./staff-header.module.css";

type StaffHeaderProps = { member: { displayName: string; role: StaffRole } | null };

export function StaffHeader({ member }: StaffHeaderProps) {
  const router = useRouter();

  async function handleSignOut() {
    const result = await sendJson("/api/staff/sign-out");
    if (result.isOk) {
      router.push("/staff/sign-in");
      router.refresh();
    }
  }

  return (
    <header className={styles.header}>
      <Link href="/staff" className={styles.title}>EnVision Staff Workspace</Link>
      <div>
        <Link href="/">Public site</Link>
        {member ? (
          <>
            <p>{member.displayName} ({member.role})</p>
            <button type="button" onClick={handleSignOut}>Sign out</button>
          </>
        ) : null}
      </div>
    </header>
  );
}
