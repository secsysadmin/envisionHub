import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { Notice } from "@/components/notice";
import { loadStep } from "@/components/registration/step-page";
import { isDemoMode } from "@/lib/config";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Simulated Checkout", robots: { index: false } };

export default async function DemoCheckoutPage({ params }: PageProps<"/demo/checkout/[id]">) {
  if (!isDemoMode()) notFound();
  const { registration } = await loadStep((await params).id, "payment");
  const { amountCents, currency } = registration.payment;
  const returnUrl = `/registrations/${registration.id}/payment`;

  return (
    <div className="reading-column stack">
      <h1>Simulated Checkout</h1>
      <Notice tone="warning" title="This isn’t Flywire">
        <p>This page stands in for the external payment site. It takes no payment and tells the registration nothing.</p>
      </Notice>
      <dl className="fact-rows">
        <div>
          <dt>Amount</dt>
          <dd className="numeric">{amountCents === null ? "Not started" : formatMoney(amountCents, currency ?? "USD")}</dd>
        </div>
        <div>
          <dt>Fictional receipt code</dt>
          <dd className="numeric">DEMO-{registration.reference}</dd>
        </div>
      </dl>
      <p>To try a successful payment, copy the code, go back, and enter it. To try a cancelled one, just go back.</p>
      <div><ButtonLink href={returnUrl}>Go back to the registration</ButtonLink></div>
    </div>
  );
}
