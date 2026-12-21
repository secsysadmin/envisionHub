import { formatIsoDate } from "@/lib/format";
import {
  DETAIL_LABELS,
  type DetailSection,
  isApplicable,
  type RegistrationDetails,
} from "@/lib/registration/fields";

type DetailsSummaryProps = {
  details: RegistrationDetails;
  section: DetailSection;
  labels?: typeof DETAIL_LABELS;
};

export function DetailsSummary({ details, section, labels = DETAIL_LABELS }: DetailsSummaryProps) {
  return (
    <dl className="fact-rows">
      {section.fields.map((field) =>
        isApplicable(field, details) ? (
          <div key={field}>
            <dt>{labels[field]}</dt>
            <dd className={details[field] ? undefined : "muted"}>
              {field === "participantDateOfBirth" && details[field]
                ? formatIsoDate(details[field])
                : details[field] || "Left blank"}
            </dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
