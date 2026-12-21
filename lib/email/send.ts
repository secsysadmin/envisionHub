import "server-only";
import { SendEmailCommand, SESClient } from "@aws-sdk/client-ses";
import { getConfig } from "@/lib/config";
import { getDatabase } from "@/lib/db";

export type EmailMessage = {
  to: string;
  subject: string;
  body: string;
  actionPath?: string;
};

export async function sendEmail({
  to,
  subject,
  body,
  actionPath,
}: EmailMessage): Promise<void> {
  const { appOrigin, email } = getConfig();
  if (email.kind === "demo_outbox") {
    await getDatabase()`
      insert into demo_outbox (recipient, subject, body, action_path)
      values (${to}, ${subject}, ${body}, ${actionPath ?? null})`;
    return;
  }
  const text = actionPath ? `${body}\n\n${appOrigin}${actionPath}` : body;
  await new SESClient({ region: email.region }).send(
    new SendEmailCommand({
      Source: email.from,
      Destination: { ToAddresses: [to] },
      Message: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: { Text: { Data: text, Charset: "UTF-8" } },
      },
    }),
  );
}
