import Link from "next/link";
import styles from "./site-footer.module.css";

type SiteFooterProps = { contactEmail: string | null };

export function SiteFooter({ contactEmail }: SiteFooterProps) {
  return (
    <footer className={styles.footer}>
      <div>
        <p className={styles.name}>Student Engineers’ Council</p>
        <p>
          Texas A&amp;M University, TAMU 3127
          <br />
          College Station, TX 77843
        </p>
        {contactEmail ? <a href={`mailto:${contactEmail}`}>{contactEmail}</a> : null}
      </div>
      <nav aria-label="Footer" className={styles.links}>
        <Link href="/event">Event Information</Link>
        <Link href="/register">Register or resume</Link>
        <Link href="/faq">FAQ</Link>
        <Link href="/contact">Contact</Link>
        <Link href="/staff">Staff sign-in</Link>
      </nav>
    </footer>
  );
}
