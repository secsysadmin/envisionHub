import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { getCurrentEvent, getEventAvailability } from "@/lib/event";
import { getEventFacts } from "@/lib/event-facts";
import { WIZARD_STEPS, type WizardStep } from "@/lib/registration/status";
import styles from "./page.module.css";

const HERO_FACTS = ["Date", "Location", "Fee"];
const DEFAULT_SUMMARY =
  "A Student Engineers’ Council event where young participants explore STEM and engineering at Texas A&M.";

const STEP_SUMMARIES: Record<WizardStep, string> = {
  details: "Confirm your email, then enter details for the participant and yourself.",
  documents: "Read and complete the liability waiver, talent release, and behavioral agreement.",
  review: "Check every answer before anything is final.",
  payment: "Pay through the official Flywire page. This site never asks for card details.",
  status: "See your status as staff verify the payment. Return any time with a new email link.",
};

export default async function HomePage() {
  const event = await getCurrentEvent();
  const availability = await getEventAvailability(event);
  const facts = getEventFacts(event).filter(({ label }) => HERO_FACTS.includes(label));

  return (
    <>
      <section className={styles.hero}>
        <div>
          <h1>{event?.name ?? "EnVision Conference"}</h1>
          <p className={styles.summary}>{event?.summary ?? DEFAULT_SUMMARY}</p>
          {availability.isOpen ? null : <p className={styles.closed}>{availability.reason}</p>}
          <div className="actions">
            <ButtonLink href="/register">
              {availability.isOpen ? "Register a participant" : "Resume a registration"}
              <ArrowRight aria-hidden size={18} />
            </ButtonLink>
            <ButtonLink href="/event" variant="secondary">Event information</ButtonLink>
          </div>
        </div>
        <dl className={styles.facts}>
          {facts.map(({ label, value, detail }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value}
                {detail ? <span>{detail}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.steps} aria-labelledby="steps-heading">
        <div>
          <h2 id="steps-heading">How Registration Works</h2>
          <p className="page-intro">
            A parent or legal guardian completes one registration per participant. You can save your progress, stop, and come back later.
          </p>
        </div>
        <ol>
          {WIZARD_STEPS.map(({ slug, label }) => (
            <li key={slug}>
              <h3>{label}</h3>
              <p>{STEP_SUMMARIES[slug]}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.ready} aria-labelledby="ready-heading">
        <h2 id="ready-heading">Before You Start</h2>
        <ul>
          <li>Use an email address you can open now. You’ll confirm it first.</li>
          <li>Have the participant with you. They sign each form too.</li>
          <li>Know about any allergies or support needs. The behavioral agreement asks.</li>
        </ul>
        <p>
          Something else? <Link href="/faq">Read the FAQ</Link> or <Link href="/contact">contact the team</Link>.
        </p>
      </section>
    </>
  );
}
