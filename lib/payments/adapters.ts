import "server-only";
import { getConfig } from "@/lib/config";
import { conflict } from "@/lib/errors";
import type { EventRecord } from "@/types/event";

const MARKETPLACE_HOST_SUFFIXES = [".flywire.com", ".tamu.edu"];

type CheckoutRequest = {
  event: EventRecord;
  registrationId: string;
};

export type PaymentAdapter = {
  mode: EventRecord["paymentMode"];
  isAvailable: (event: EventRecord) => boolean;
  getCheckoutUrl: (request: CheckoutRequest) => string;
};

function paymentUnavailable() {
  return conflict(
    "payment_unavailable",
    "Online payment isn’t available yet. Your registration is saved.",
  );
}

export function isAllowedMarketplaceUrl(value: string | null): value is string {
  if (!value || !URL.canParse(value)) return false;
  const { protocol, hostname, username, password } = new URL(value);
  return (
    protocol === "https:" &&
    !username &&
    !password &&
    MARKETPLACE_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  );
}

const marketplaceRedirect: PaymentAdapter = {
  mode: "marketplace_redirect",
  isAvailable: (event) => getConfig().isDemo || isAllowedMarketplaceUrl(event.marketplaceUrl),
  getCheckoutUrl({ event, registrationId }) {
    if (getConfig().isDemo) return `/demo/checkout/${registrationId}`;
    if (!isAllowedMarketplaceUrl(event.marketplaceUrl)) throw paymentUnavailable();
    return event.marketplaceUrl;
  },
};

const embeddedCheckout: PaymentAdapter = {
  mode: "embedded_checkout",
  isAvailable: () => false,
  getCheckoutUrl() {
    throw paymentUnavailable();
  },
};

const ADAPTERS: Record<EventRecord["paymentMode"], PaymentAdapter> = {
  marketplace_redirect: marketplaceRedirect,
  embedded_checkout: embeddedCheckout,
};

export function getPaymentAdapter(event: EventRecord): PaymentAdapter {
  return ADAPTERS[event.paymentMode];
}
