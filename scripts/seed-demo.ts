import type postgres from "postgres";
import { assertDemoEnvironment, connectForScript } from "./database";
import { installDemoTemplates } from "./templates";

const RESET_FLAG = "--reset";
const DEMO_SLUG = "demo-event";

const DEMO_EVENT = {
  slug: DEMO_SLUG,
  name: "EnVision Conference",
  is_current: true,
  is_synthetic: true,
  summary:
    "A sample event for trying the registration hub. Dates, place, fee, and sessions on this site are fictional.",
  starts_at: "2030-06-01T14:00:00Z",
  ends_at: "2030-06-01T21:00:00Z",
  location_name: "Sample Engineering Hall",
  location_address: "100 Example Street, Sampletown, TX",
  eligibility: "Sample rule: kindergarten through 8th grade, ages 5 to 14 on the event date.",
  min_age: 5,
  max_age: 14,
  contact_email: "envision-demo@example.org",
  registration_enabled: true,
  capacity: 40,
  seat_hold_hours: 48,
  fee_cents: 2500,
};

const ITINERARY = [
  { time: "9:00 AM", title: "Sample check-in", description: "Placeholder for arrival instructions." },
  { time: "10:00 AM", title: "Sample opening session" },
  { time: "11:00 AM", title: "Sample hands-on workshop", description: "Placeholder for an activity description." },
  { time: "12:30 PM", title: "Sample lunch" },
  { time: "3:30 PM", title: "Sample closing and pickup" },
];

const LOGISTICS = [
  { title: "Parking", description: "Placeholder for approved parking directions." },
  { title: "Drop-off and pickup", description: "Placeholder for approved arrival and release procedures." },
  { title: "Meals", description: "Placeholder for approved meal and dietary information." },
];

const FAQS = [
  { question: "What is the refund policy?", answer: "Sample answer. The approved policy will appear here." },
  { question: "What should participants bring?", answer: "Sample answer. The approved packing list will appear here." },
];

const DEMO_STAFF = [
  { email: "coordinator@staff.example.org", display_name: "Demo Coordinator", role: "coordinator" },
  { email: "viewer@staff.example.org", display_name: "Demo Viewer", role: "viewer" },
];

async function removeDemoData(tx: postgres.TransactionSql): Promise<void> {
  await tx`
    truncate events, guardians, participants, registrations, registration_answers, document_templates,
      completed_forms, staff_members, payments, access_tokens, sessions,
      rate_limits, audit_events, demo_outbox restart identity`;
}

async function assertNoRealEvents(tx: postgres.TransactionSql): Promise<void> {
  const [{ real }] = await tx<{ real: number }[]>`
    select count(*)::int as real from events where not is_synthetic`;
  if (real > 0) throw new Error("This database has a non-demo event. Use a separate demo database.");
}

async function seed(): Promise<void> {
  assertDemoEnvironment();
  const sql = connectForScript();
  try {
    await sql.begin(async (tx) => {
      await assertNoRealEvents(tx);
      if (process.argv.includes(RESET_FLAG)) await removeDemoData(tx);
      const [existing] = await tx`select id from events where slug = ${DEMO_SLUG}`;
      if (existing) {
        console.log("Demo data already exists. Run npm run demo:reset to start over.");
        return;
      }
      const [event] = await tx<{ id: string }[]>`
        insert into events ${tx({
          ...DEMO_EVENT,
          itinerary: tx.json(ITINERARY),
          logistics: tx.json(LOGISTICS),
          faqs: tx.json(FAQS),
        })} returning id`;
      await tx`insert into staff_members ${tx(DEMO_STAFF)}`;
      await installDemoTemplates(tx, event.id);
      console.log("Demo event and fictional staff are ready.");
    });
  } finally {
    await sql.end();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seeding failed");
  process.exitCode = 1;
});
