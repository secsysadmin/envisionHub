import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/config";
import { listDemoOutbox } from "@/lib/email/demo-outbox";
import { formatDateTime } from "@/lib/format";
import styles from "./outbox.module.css";

export const metadata: Metadata = { title: "Demo Inbox", robots: { index: false } };

export default async function DemoOutboxPage() {
  if (!isDemoMode()) notFound();
  const messages = await listDemoOutbox();
  return (
    <div className="reading-column">
      <h1>Demo Inbox</h1>
      <p className="page-intro">Messages the site would have emailed. Nothing here was sent.</p>
      {messages.length === 0 ? (
        <p className="section-gap">No messages yet. Request a link on the Register page first.</p>
      ) : (
        <ul className={styles.messages}>
          {messages.map(({ id, recipient, subject, body, actionPath, createdAt }) => (
            <li key={id}>
              <h2>{subject}</h2>
              <p className="muted">To {recipient}, {formatDateTime(createdAt)}</p>
              <p className={styles.body}>{body}</p>
              {actionPath ? <a href={actionPath}>Open the link in this message</a> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
