import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentEvent } from "@/lib/event";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const event = await getCurrentEvent();
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>{children}</main>
      <SiteFooter contactEmail={event?.contactEmail ?? null} />
    </>
  );
}
