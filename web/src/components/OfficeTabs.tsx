/** What an office page holds besides the trail: one tab for each part, so one part shows at a time. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { formatCount } from "@ph-money-trail/pipeline/model/format";
import {
  type AwardSummary,
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { loadAwards } from "../data/load";
import { useResource } from "../hooks";
import { countOf } from "../lib/words";
import { AwardList } from "./AwardList";
import { BudgetLines } from "./BudgetLines";
import { OfficeAbout, OfficeMembers } from "./OfficeAbout";
import { PatternList } from "./record";
import { Button, ErrorNote, Loading, Section } from "./ui";

/** One tab: its id, its label and what it shows. */
interface OfficeTab {
  id: string;
  title: string;
  content: ReactNode;
}

/** The awards of one PhilGEPS office in one year. They load when the visitor asks for them. */
function YearAwards({ officeId, year }: { officeId: string; year: number }) {
  const awards = useResource(`awards:${officeId}:${year}`, () =>
    loadAwards(officeId, year),
  );
  if (awards.status === "loading") return <Loading />;
  if (awards.status === "error") return <ErrorNote message={awards.message} />;
  return <AwardList rows={awards.data} />;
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
  const hasFile = officeId.startsWith("o-");
  if (all) {
    return (
      <Section title={`The awards of ${year}`}>
        <YearAwards officeId={officeId} year={year} />
      </Section>
    );
  }
  return (
    <Section title={`The largest awards of ${year}`}>
      {awards.largest.length > 0 && <AwardList rows={awards.largest} />}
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
): Array<OfficeTab> {
  const { awards, year } = entry;
  const agency = office.agency;
  const tabs: Array<OfficeTab> = [];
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
  if (office.id.startsWith("a-") && agency != null) {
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

/** The place that a key moves to in a row of tabs, or `null` for a key that moves nowhere. */
function targetOf(key: string, index: number, count: number): number | null {
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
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
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const tabs = tabsOf(office, entry, meta);
  const shown = tabs[active];

  function move(event: KeyboardEvent) {
    const target = targetOf(event.key, active, tabs.length);
    if (target == null) return;
    event.preventDefault();
    setActive(target);
    list.current
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [target]?.focus();
  }

  return (
    <div className="space-y-5">
      <div
        ref={list}
        role="tablist"
        aria-label="More about this office"
        onKeyDown={move}
        className="flex gap-x-5 overflow-x-auto border-b border-line"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls="office-tab"
            // Only the selected tab is a tab stop. The arrow keys reach the others.
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            className={`-outline-offset-2 shrink-0 border-b-2 py-2 text-sm font-medium ${index === active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {tab.title}
          </button>
        ))}
      </div>
      {shown != null && (
        <div
          key={shown.id}
          id="office-tab"
          role="tabpanel"
          aria-labelledby={`tab-${shown.id}`}
          className="space-y-3"
        >
          {shown.content}
        </div>
      )}
    </div>
  );
}
