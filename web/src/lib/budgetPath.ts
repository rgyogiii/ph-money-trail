/** The path at the top of a page: the pages that lead from the whole budget down to it. */
import { type OverviewFile } from "@ph-money-trail/pipeline/model/files";
import { agencyRecordId } from "@ph-money-trail/pipeline/model/ids";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { agencyParts, onlyOffice, overviewYears } from "./overview";
import { hrefOf } from "./route";

/** One step of a path that leads to a page. */
export interface PathLink {
  name: string;
  href: string;
}

/** The link to the whole budget. A year with no budget data has no budget page, so the link names no year then. */
export function budgetLink(file: OverviewFile, year: number): PathLink {
  if (overviewYears(file).includes(year)) {
    return {
      name: `National budget ${year}`,
      href: hrefOf({ view: "budget", year }),
    };
  }
  return {
    name: "National budget",
    href: hrefOf({ view: "start", query: "" }),
  };
}

/** The link to a department for a year, or for no year when the department has no page for it. */
function groupLink(file: OverviewFile, id: string, year: number): string {
  const hasPage =
    overviewYears(file).includes(year) &&
    agencyParts(file, id, year).length > 0;
  return hrefOf({ view: "department", id, year: hasPage ? year : null });
}

/**
 * The links from the whole budget down to the parent of an office. An office that matches no budget agency has none.
 * A department with one office is left out, because its box on the budget map opens that office.
 */
export function linksToOffice(
  file: OverviewFile,
  office: OfficeRecord,
  year: number,
): Array<PathLink> {
  if (office.agency == null) return [];
  const agencyId = agencyRecordId(office.agency.id);
  const agency = file.agencies.find((item) => item.id === agencyId);
  const group = file.groups.find((item) => item.id === agency?.groupId);
  if (agency == null || group == null) return [];
  const links = [budgetLink(file, year)];
  const members = file.agencies.filter((item) => item.groupId === group.id);
  if (onlyOffice(group, members) == null) {
    links.push({ name: group.name, href: groupLink(file, group.id, year) });
  }
  if (agency.id !== office.id) {
    const href = hrefOf({ view: "office", id: agency.id, year });
    links.push({ name: agency.name, href });
  }
  return links;
}
