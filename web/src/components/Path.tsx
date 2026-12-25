import { type OverviewFile } from "@ph-money-trail/pipeline/model/files";
import {
  type ContractorRecord,
  type OfficeRecord,
} from "@ph-money-trail/pipeline/model/records";
import { loadOffice, loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { linksToOffice, type PathLink } from "../lib/budgetPath";
import { hrefOf, type RouteOrigin } from "../lib/route";
import { defaultYear } from "../lib/trail";

/** The way from the whole budget down to a page. Each step above the page is a link back up. */
export function Path({
  links,
  current,
}: {
  /** The pages above this one, from the top. */
  links: ReadonlyArray<PathLink>;
  /** The name of this page. */
  current: string;
}) {
  return (
    <nav aria-label="Path" className="mb-4 text-sm">
      <ol className="flex flex-wrap gap-x-2 gap-y-1">
        {links.map((link, index) => (
          <li key={link.href} className="wrap-anywhere">
            {index > 0 && (
              <span aria-hidden="true" className="mr-2 text-muted">
                ›
              </span>
            )}
            {/* The signs between the steps already show that each one is a link, so these have no icon. */}
            <a href={link.href} className="font-medium text-accent underline">
              {link.name}
            </a>
          </li>
        ))}
        {/* Every page with a path shows its own name right below it, so the eye needs no second copy. */}
        <li aria-current="page" className="sr-only">
          {current}
        </li>
      </ol>
    </nav>
  );
}

/** Holds the height of a path while its data loads, so the page below it does not move. */
function PathSpace() {
  return <div aria-hidden="true" className="mb-4 h-5" />;
}

/** The path of an office page. An office that matches no budget agency has none. */
export function OfficePath({
  office,
  year,
}: {
  office: OfficeRecord;
  /** The year that the page shows. */
  year: number;
}) {
  const overview = useResource("overview", loadOverview);
  if (office.agency == null) return null;
  if (overview.status === "loading") return <PathSpace />;
  // The path is an extra. The page works without it, so a failed load shows no error here.
  if (overview.status === "error") return null;
  const links = linksToOffice(overview.data, office, year);
  if (links.length === 0) return null;
  return <Path links={links} current={office.name} />;
}

/** The links of a contractor page: the path of the office that led to it, then that office. */
function linksThrough(
  file: OverviewFile,
  office: OfficeRecord,
  origin: RouteOrigin,
): Array<PathLink> {
  const { id, year } = origin;
  const shown = year ?? defaultYear(office);
  const links = shown == null ? [] : linksToOffice(file, office, shown);
  links.push({ name: office.name, href: hrefOf({ view: "office", id, year }) });
  return links;
}

/**
 * Whether the records join an office and a contractor, in any year. The contractor's record names up to 300 offices
 * of PhilGEPS and no budget agency. An agency's record names its largest contractors and awards.
 */
function areJoined(
  office: OfficeRecord,
  contractor: ContractorRecord,
): boolean {
  if (contractor.offices.some((item) => item.id === office.id)) return true;
  for (const { awards } of office.years) {
    if (awards == null) continue;
    if (awards.top.some((share) => share.id === contractor.id)) return true;
    if (awards.largest.some((row) => row[2] === contractor.id)) return true;
  }
  return false;
}

/**
 * The path of a contractor page that a visitor opened from an office page.
 * Anyone can write an address with any office in it. The path shows only if the records join the two.
 */
export function ContractorPath({
  contractor,
  origin,
}: {
  contractor: ContractorRecord;
  origin: RouteOrigin;
}) {
  const overview = useResource("overview", loadOverview);
  const office = useResource(`office:${origin.id}`, () =>
    loadOffice(origin.id),
  );
  if (overview.status === "error" || office.status === "error") return null;
  if (overview.status === "loading" || office.status === "loading") {
    return <PathSpace />;
  }
  if (office.data == null || !areJoined(office.data, contractor)) return null;
  const links = linksThrough(overview.data, office.data, origin);
  return <Path links={links} current={contractor.name} />;
}
