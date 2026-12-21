import type { Metadata } from "next";
import { AccessConfirmation } from "@/components/registration/access-confirmation";

export const metadata: Metadata = {
  title: "Confirm Your Email",
  referrer: "no-referrer",
  robots: { index: false },
};

export default function AccessPage() {
  return (
    <div className="reading-column stack">
      <h1>Confirm Your Email</h1>
      <AccessConfirmation />
    </div>
  );
}
