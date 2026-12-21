import { loadStep } from "@/components/registration/step-page";

export default async function RegistrationPage({ params }: PageProps<"/registrations/[id]">) {
  await loadStep((await params).id);
  return null;
}
