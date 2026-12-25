import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { formatCount } from "@ph-money-trail/pipeline/model/format";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { MAP_OFFICES } from "../lib/contractorMap";
import { AwardList } from "./AwardList";
import {
  ContractorAbout,
  ContractorOffices,
  ContractorProjectLists,
} from "./ContractorParts";
import { PatternList } from "./record";
import { type TabItem, Tabs } from "./Tabs";
import { Section } from "./ui";

/** The tabs that the record has something for, in their order. "About this record" is always the last. */
function tabsOf(contractor: ContractorRecord, meta: BuildMeta): Array<TabItem> {
  const { largest, projects, jointProjects, flags, flagCount, officeCount } =
    contractor;
  const tabs: Array<TabItem> = [];
  if (largest.length > 0) {
    tabs.push({
      id: "awards",
      title: `Awards (${formatCount(contractor.count)})`,
      content: (
        <Section title="Its largest awards">
          <AwardList
            rows={largest.map((item) => item.award)}
            office={largest.map((item) => ({
              id: item.officeId,
              name: item.officeName,
            }))}
          />
        </Section>
      ),
    });
  }
  const projectCount = (projects?.count ?? 0) + (jointProjects?.count ?? 0);
  if (projectCount > 0) {
    tabs.push({
      id: "projects",
      title: `Projects (${formatCount(projectCount)})`,
      content: <ContractorProjectLists contractor={contractor} meta={meta} />,
    });
  }
  if (flags.length > 0) {
    tabs.push({
      id: "patterns",
      title: `Patterns (${formatCount(flagCount)})`,
      content: <PatternList flags={flags} total={flagCount} meta={meta} />,
    });
  }
  // The map already lists the first offices.
  if (officeCount > MAP_OFFICES) {
    tabs.push({
      id: "offices",
      title: `Offices (${formatCount(officeCount)})`,
      content: <ContractorOffices contractor={contractor} meta={meta} />,
    });
  }
  tabs.push({
    id: "about",
    title: "About this record",
    content: <ContractorAbout contractor={contractor} />,
  });
  return tabs;
}

/** The parts of a contractor's page below the map, as tabs. */
export function ContractorTabs({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  return (
    <Tabs label="More about this contractor" tabs={tabsOf(contractor, meta)} />
  );
}
