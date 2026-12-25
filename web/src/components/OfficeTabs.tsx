/** What an office page holds besides the trail: one tab for each part, so one part shows at a time. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { formatCount } from "@ph-money-trail/pipeline/model/format";
import { isAgencyRecord } from "@ph-money-trail/pipeline/model/ids";
import {
  type AwardSummary,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { useState } from "react";
import { loadAwards } from "../data/load";
import { useResource } from "../hooks";
import { countOf } from "../lib/words";
import { AwardList } from "./AwardList";
import { BudgetLines } from "./BudgetLines";
import { OfficeAbout, OfficeMembers } from "./OfficeAbout";
import { PatternList } from "./record";
import { type TabItem, Tabs } from "./Tabs";
import { Button, ErrorNote, Loading, Section } from "./ui";

/** The awards of one PhilGEPS office in one year. They load when the visitor asks for them. */
function YearAwards({ officeId, year }: { officeId: string; year: number }) {
  const awards = useResource(`awards:${officeId}:${year}`, () =>
    loadAwards(officeId, year),
  );
  if (awards.status === "loading") return <Loading />;
  if (awards.status === "error") return <ErrorNote message={awards.message} />;
  return <AwardList rows={awards.data} origin={{ id: officeId, year }} />;
}

/** The largest awards of the year, and for a PhilGEPS office a button that shows all of them. */
function Awards({
  officeId,
  year,
  awards,
}: {
  officeId: string;
  year: number;
  awards: AwardSummary;
}) {
  const [all, setAll] = useState(false);
  // A budget agency sums its member offices, so only a PhilGEPS office has a file of its own awards.
  const hasFile = !isAgencyRecord(officeId);
  if (all) {
    return (
      <Section title={`The awards of ${year}`}>
        <YearAwards officeId={officeId} year={year} />
      </Section>
    );
  }
  return (
    <Section title={`The largest awards of ${year}`}>
      {awards.largest.length > 0 ? (
        <AwardList rows={awards.largest} origin={{ id: officeId, year }} />
      ) : (
        <p className="text-sm text-muted">
          No award of this year has a known amount.
        </p>
      )}
      {hasFile && awards.count > awards.largest.length && (
        <Button onClick={() => setAll(true)}>
          Show the {countOf(awards.count, "award")} of {year}
        </Button>
      )}
    </Section>
  );
}

/** The tabs that the record has something for, in their order. "About this record" is always the last. */
function tabsOf(
  office: OfficeRecord,
  entry: OfficeYear,
  meta: BuildMeta,
): Array<TabItem> {
  const { awards, year } = entry;
  const agency = office.agency;
  const tabs: Array<TabItem> = [];
  if (awards != null && awards.count > 0) {
    tabs.push({
      id: "awards",
      title: `Awards (${formatCount(awards.count)})`,
      content: <Awards officeId={office.id} year={year} awards={awards} />,
    });
  }
  if (office.flags.length > 0) {
    tabs.push({
      id: "patterns",
      title: `Patterns (${formatCount(office.flagCount)})`,
      content: (
        <PatternList
          flags={office.flags}
          total={office.flagCount}
          meta={meta}
        />
      ),
    });
  }
  if (office.memberCount > 0) {
    tabs.push({
      id: "offices",
      title: `Offices (${formatCount(office.memberCount)})`,
      content: <OfficeMembers office={office} />,
    });
  }
  if (isAgencyRecord(office.id) && agency != null) {
    tabs.push({
      id: "budget",
      title: "Budget lines",
      content: (
        <Section title="Budget lines">
          <p className="text-sm text-muted">
            The spending reports have no programme code, so the page can show
            what each line was assigned and not what it spent.
          </p>
          <BudgetLines agencyId={agency.id} year={year} />
        </Section>
      ),
    });
  }
  tabs.push({
    id: "about",
    title: "About this record",
    content: <OfficeAbout office={office} entry={entry} />,
  });
  return tabs;
}

/** The parts of an office page below the map, as tabs. */
export function OfficeTabs({
  office,
  entry,
  meta,
}: {
  office: OfficeRecord;
  entry: OfficeYear;
  meta: BuildMeta;
}) {
  return (
    <Tabs label="More about this office" tabs={tabsOf(office, entry, meta)} />
  );
}
