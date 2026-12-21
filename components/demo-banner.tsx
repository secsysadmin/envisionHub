import styles from "./demo-banner.module.css";

export function DemoBanner() {
  return (
    <aside className={styles.banner} aria-label="Demo notice">
      <p>
        <strong>Local demo.</strong> Event details are fictional. No email is sent and no payment is taken. Don’t enter real participant information.
      </p>
      <a href="/demo/outbox">Demo inbox</a>
    </aside>
  );
}
