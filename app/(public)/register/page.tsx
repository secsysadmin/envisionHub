import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { RegistrationList } from "@/components/registration/registration-list";
import { AccessForm } from "@/components/registration/access-form";
import { getGuardian } from "@/lib/auth/guardian";
import { getConfig } from "@/lib/config";
import { getCurrentEvent, getEventAvailability } from "@/lib/event";
import { listGuardianRegistrations } from "@/lib/registration/service";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const [{ session }, guardian, event] = await Promise.all([
    searchParams,
    getGuardian(),
    getCurrentEvent(),
  ]);
  const availability = await getEventAvailability(event);

  return (
    <div className="reading-column stack">
      <h1>{guardian ? "Your Registrations" : "Register or Resume"}</h1>
      {availability.isOpen ? null : <Notice tone="warning">{availability.reason}</Notice>}
      {guardian ? (
        <RegistrationList
          email={guardian.email}
          registrations={await listGuardianRegistrations(guardian)}
          canStart={availability.isOpen}
        />
      ) : (
        <AccessForm hasSessionEnded={session === "ended"} isDemo={getConfig().isDemo} />
      )}
    </div>
  );
}
