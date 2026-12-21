import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./notice.module.css";

type NoticeTone = "info" | "success" | "warning" | "error";

type NoticeProps = {
  tone?: NoticeTone;
  title?: string;
  isLive?: boolean;
  children: ReactNode;
};

const ICONS = { info: Info, success: CircleCheck, warning: CircleAlert, error: CircleAlert };

export function Notice({ tone = "info", title, isLive = false, children }: NoticeProps) {
  const Icon = ICONS[tone];
  const role = tone === "error" ? "alert" : "status";
  return (
    <div className={styles.notice} data-tone={tone} role={isLive ? role : undefined}>
      <Icon aria-hidden size={20} />
      <div>
        {title ? <p className={styles.title}>{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}
