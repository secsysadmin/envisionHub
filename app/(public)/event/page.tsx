import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { Notice } from "@/components/notice";
import { getCurrentEvent, getEventAvailability } from "@/lib/event";
import { getEventFacts } from "@/lib/event-facts";
import styles from "./event.module.css";

export const metadata: Metadata = { title: "Event Information" };

export default async function EventPage() {
  const event = await getCurrentEvent();
  const availability = await getEventAvailability(event);
  const itinerary = event?.itinerary ?? [];
  const logistics = event?.logistics ?? [];

  return (
    <div className="reading-column">
      <h1>Event Information</h1>
      {event?.summary ? <p className="page-intro">{event.summary}</p> : null}

      <dl className="fact-rows section-gap">
        {getEventFacts(event).map(({ label, value, detail }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value}
              {detail ? <span className={styles.detail}>{detail}</span> : null}
            </dd>
          </div>
        ))}
      </dl>

      <section className="section-gap">
        <h2>Itinerary</h2>
        {itinerary.length > 0 ? (
          <ol className={styles.itinerary}>
            {itinerary.map(({ time, title, description }) => (
              <li key={`${time}-${title}`}>
                <p className="numeric">{time}</p>
                <div>
                  <h3>{title}</h3>
                  {description ? <p className="muted">{description}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="page-intro">The itinerary will be posted here once it’s confirmed.</p>
        )}
      </section>

      <section className="section-gap">
        <h2>Getting There and Pickup</h2>
        {logistics.length > 0 ? (
          <dl className={`fact-rows ${styles.logistics}`}>
            {logistics.map(({ title, description }) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="page-intro">Parking, drop-off, and pickup details will be posted here once they’re confirmed.</p>
        )}
      </section>

      <div className="section-gap">
        {availability.isOpen ? (
          <ButtonLink href="/register">Register a participant</ButtonLink>
        ) : (
          <Notice>{availability.reason}</Notice>
        )}
      </div>
    </div>
  );
}
