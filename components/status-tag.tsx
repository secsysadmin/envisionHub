import { Circle, CircleAlert, CircleCheck, Clock } from "lucide-react";
import type { DocumentStatus } from "@/lib/documents/kinds";
import type { PaymentStatus, RegistrationStatus } from "@/lib/registration/status";
import styles from "./status-tag.module.css";

export type Tone = "neutral" | "waiting" | "done" | "problem";

const TONES: Record<DocumentStatus | PaymentStatus | RegistrationStatus, Tone> = {
  incomplete: "neutral",
  in_progress: "neutral",
  submitted: "done",
  needs_review: "waiting",
  accepted: "done",
  rejected: "problem",
  not_started: "neutral",
  pending: "neutral",
  reported: "waiting",
  verified: "done",
  failed: "problem",
  cancelled: "problem",
  not_required: "done",
  draft: "neutral",
  forms_pending: "neutral",
  payment_pending: "neutral",
  payment_under_review: "waiting",
  confirmed: "done",
};

const ICONS = { neutral: Circle, waiting: Clock, done: CircleCheck, problem: CircleAlert };

type StatusTagProps = {
  status: keyof typeof TONES;
  label: string;
  tone?: Tone;
};

export function StatusTag({ status, label, tone = TONES[status] }: StatusTagProps) {
  const Icon = ICONS[tone];
  return (
    <span className={styles.tag} data-tone={tone}>
      <Icon aria-hidden size={16} />
      {label}
    </span>
  );
}
