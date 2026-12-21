"use client";

import { Button } from "@/components/button";
import { isRecord } from "@/lib/records";

type ErrorPageProps = { error: unknown; retry: () => void };

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const digest = isRecord(error) && typeof error.digest === "string" ? error.digest : null;
  return (
    <main id="main" className="reading-column">
      <h1>This Page Isn’t Available</h1>
      <p className="page-intro">
        Something went wrong on our side. Anything you already saved is safe.
      </p>
      {digest ? <p className="muted">Error reference: {digest}</p> : null}
      <div className="actions section-gap">
        <Button onClick={() => retry()}>Try again</Button>
      </div>
    </main>
  );
}
