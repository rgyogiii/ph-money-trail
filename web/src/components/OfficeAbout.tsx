import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  agencyRecordId,
  isAgencyRecord,
} from "@ph-money-trail/pipeline/model/ids";
import {
  OFFICE_KINDS,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { hrefOf } from "../lib/route";
import { countOf } from "../lib/words";
import { Detail, DetailList } from "./facts";
import { InlineNameLink } from "./links";
import { LinkNote } from "./record";
import { RecordList, Section, Tag } from "./ui";

/** How many member offices an agency page lists. */
const MEMBERS_SHOWN = 20;

/** The PhilGEPS offices that the build put under a budget agency. */
export function OfficeMembers({ office }: { office: OfficeRecord }) {
  if (office.memberCount === 0) return null;
  const title = `Offices on PhilGEPS that belong to it (${countOf(office.memberCount, "office")})`;
  return (
    <Section title={title}>
      <RecordList
        empty="No office."
        rows={office.members.slice(0, MEMBERS_SHOWN).map((member) => ({
          key: member.id,
          href: hrefOf({ view: "office", id: member.id, year: null }),
          name: member.name,
          note: countOf(member.count, "award"),
          value: formatPesos(member.total),
        }))}
      />
      {office.memberCount > MEMBERS_SHOWN && (
        <p className="text-sm text-muted">
          The list shows the {MEMBERS_SHOWN} with the largest sums. Search an
          office by its name to open another one.
        </p>
      )}
    </Section>
  );
}

/** The budget agency of an office, with the method and score of the match. */
function AgencyDetail({ office }: { office: OfficeRecord }) {
  const agency = office.agency;
  if (agency == null || office.agencyLink == null) return null;
  return (
    <Detail label="Budget agency">
      {isAgencyRecord(office.id) ? (
        `${agency.name}, ${agency.departmentName}. Code ${agency.id}.`
      ) : (
        <InlineNameLink
          href={hrefOf({
            view: "office",
            id: agencyRecordId(agency.id),
            year: null,
          })}
        >
          {agency.name}, {agency.departmentName}
        </InlineNameLink>
      )}
      <LinkNote link={office.agencyLink} />
    </Detail>
  );
}

/** How the build classified and linked an office. Every link shows its method and its score. */
export function OfficeAbout({
  office,
  entry,
}: {
  office: OfficeRecord;
  /** The year the page shows, or `null` when the record has no such year. */
  entry: OfficeYear | null;
}) {
  const place = office.place;
  return (
    <Section title="About this record">
      <DetailList>
        <Detail label="Kind of office">
          <Tag>{OFFICE_KINDS[office.kind]}</Tag>
          <LinkNote link={office.kindLink} />
        </Detail>
        <AgencyDetail office={office} />
        {office.auditLink != null && (
          <Detail label="Row in the audit report">
            {entry?.audit?.printedName ?? "Matched in other years"}
            <LinkNote link={office.auditLink} />
          </Detail>
        )}
        {place?.province != null && place.region != null && (
          <Detail label="Place">
            {place.city != null && `${place.city}, `}
            {place.province}, {place.region}
          </Detail>
        )}
        {office.undatedAwards > 0 && (
          <Detail label="Awards with no year">
            ? {countOf(office.undatedAwards, "award")} of this office{" "}
            {office.undatedAwards === 1 ? "has" : "have"} no usable award date,
            so no year above counts them.
          </Detail>
        )}
      </DetailList>
    </Section>
  );
}
