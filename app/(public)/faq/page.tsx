import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentEvent } from "@/lib/event";
import styles from "./faq.module.css";

export const metadata: Metadata = { title: "FAQ" };

const REGISTRATION_FAQS = [
  {
    question: "Who should fill out the registration?",
    answer: "A parent or legal guardian. The participant needs to be there to sign each form.",
  },
  {
    question: "Do I need an account or a Texas A&M email?",
    answer: "No. Any email address you can open works. We send a one-time link instead of asking for a password.",
  },
  {
    question: "Can I stop and finish later?",
    answer: "Yes. Save your progress, then enter the same email address on the Register page to get a new link.",
  },
  {
    question: "Can I register more than one child?",
    answer: "Yes. Start a separate registration for each participant from your registrations page.",
  },
  {
    question: "How does payment work?",
    answer: "You pay on the official Flywire page. After that, enter your receipt code here and staff match it to the payment record. Your registration is confirmed only after that check.",
  },
  {
    question: "What if I need to change something after paying?",
    answer: "Details lock once a payment is reported, because the signed forms depend on them. Contact the EnVision team and they can help.",
  },
];

export default async function FaqPage() {
  const event = await getCurrentEvent();
  const eventFaqs = event?.faqs ?? [];
  const sections = [
    { title: "Registration", faqs: REGISTRATION_FAQS },
    ...(eventFaqs.length > 0 ? [{ title: "The Event", faqs: eventFaqs }] : []),
  ];

  return (
    <div className="reading-column">
      <h1>Frequently Asked Questions</h1>
      {sections.map(({ title, faqs }) => (
        <section key={title} className="section-gap">
          <h2>{title}</h2>
          <dl className={styles.questions}>
            {faqs.map(({ question, answer }) => (
              <div key={question}>
                <dt>{question}</dt>
                <dd>{answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="section-gap">
        Didn’t find your answer? <Link href="/contact">Contact the EnVision team</Link>.
      </p>
    </div>
  );
}
