import type { Metadata } from "next";
import { getCurrentEvent } from "@/lib/event";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const event = await getCurrentEvent();
  return (
    <div className="reading-column">
      <h1>Contact</h1>
      <p className="page-intro">
        For help with a registration, include your registration reference. Don’t send medical details or signed forms by email.
      </p>
      <dl className="fact-rows section-gap">
        <div>
          <dt>Email</dt>
          <dd>
            {event?.contactEmail ? (
              <a href={`mailto:${event.contactEmail}`}>{event.contactEmail}</a>
            ) : (
              "The EnVision team’s contact address will be posted here."
            )}
          </dd>
        </div>
        <div>
          <dt>Mailing address</dt>
          <dd>
            Student Engineers’ Council
            <br />
            Texas A&amp;M University, TAMU 3127
            <br />
            College Station, TX 77843
          </dd>
        </div>
      </dl>
    </div>
  );
}
