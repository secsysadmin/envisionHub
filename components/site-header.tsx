"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import styles from "./site-header.module.css";

const NAVIGATION = [
  { href: "/", label: "Home" },
  { href: "/event", label: "Event Information" },
  { href: "/register", label: "Register" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

function isCurrentSection(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/register" && pathname.startsWith("/registrations")) return true;
  return pathname.startsWith(href) && !pathname.startsWith("/registrations");
}

export function SiteHeader() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const Icon = isMenuOpen ? X : Menu;

  return (
    <header>
      <div className={styles.identity}>
        <Link href="/" className={styles.wordmark}>
          <span className={styles.organization}>Student Engineers’ Council</span>
          <span className={styles.product}>EnVision</span>
        </Link>
        <p className={styles.university}>Texas A&amp;M University</p>
        <button
          type="button"
          className={styles.menuButton}
          aria-expanded={isMenuOpen}
          aria-controls="site-navigation"
          onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
        >
          <Icon aria-hidden size={20} />
          Menu
        </button>
      </div>
      <nav
        id="site-navigation"
        aria-label="Main"
        className={styles.navigation}
        data-open={isMenuOpen}
      >
        {NAVIGATION.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={isCurrentSection(pathname, href) ? "page" : undefined}
            onClick={() => setIsMenuOpen(false)}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
