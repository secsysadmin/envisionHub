import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

type Variant = "primary" | "secondary" | "quiet";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  isPending?: boolean;
  pendingLabel?: string;
};

export function Button({
  variant = "primary",
  isPending = false,
  pendingLabel = "Working…",
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || isPending}
      className={`${styles.button} ${styles[variant]}`}
    >
      {isPending ? pendingLabel : children}
    </button>
  );
}

type ButtonLinkProps = {
  href: string;
  variant?: Variant;
  isDownload?: boolean;
  children: ReactNode;
};

export function ButtonLink({
  href,
  variant = "primary",
  isDownload = false,
  children,
}: ButtonLinkProps) {
  const className = `${styles.button} ${styles[variant]}`;
  if (isDownload) return <a href={href} download className={className}>{children}</a>;
  return <Link href={href} className={className}>{children}</Link>;
}
