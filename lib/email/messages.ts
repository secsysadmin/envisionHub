import "server-only";
import { randomUUID } from "node:crypto";
import { sendEmail } from "@/lib/email/send";
import { logError } from "@/lib/log";

type AccessLink = { email: string; token: string; expiresInMinutes: number };

export async function sendAccessLink({
  email,
  token,
  expiresInMinutes,
}: AccessLink): Promise<void> {
  await sendEmail({
    to: email,
    subject: "Your EnVision registration link",
    body: `Use this link to start or resume your EnVision registration. It works once and expires in ${expiresInMinutes} minutes. If you didn’t request it, you can ignore this email.`,
    actionPath: `/access#${token}`,
  });
}

export type RegistrationNotice = "confirmed" | "document_rejected" | "payment_not_found";

const NOTICES: Record<RegistrationNotice, { subject: string; body: string }> = {
  confirmed: {
    subject: "EnVision registration confirmed",
    body: "This registration is confirmed. Sign in to view it at any time.",
  },
  document_rejected: {
    subject: "An EnVision form needs your attention",
    body: "Staff reviewed a form on this registration and it needs to be redone. Sign in to see why and complete it again.",
  },
  payment_not_found: {
    subject: "We couldn’t match your EnVision payment",
    body: "Staff couldn’t match the payment you reported to an official record. Sign in to see what to do next.",
  },
};

export async function sendRegistrationNotice(
  notice: RegistrationNotice,
  { email, reference }: { email: string; reference: string },
): Promise<void> {
  const { subject, body } = NOTICES[notice];
  try {
    await sendEmail({
      to: email,
      subject: `${subject} (${reference})`,
      body: `Registration ${reference}\n\n${body}`,
      actionPath: "/register",
    });
  } catch (error) {
    logError({ event: "registration_notice_failed", correlationId: randomUUID(), error });
  }
}
