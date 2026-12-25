/** The parts of a contractor's page below its answer. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  type ContractorProjects,
  type ContractorRecord,
} from "@ph-money-trail/pipeline/model/records";
import { type ReactNode } from "react";
import { hrefOf } from "../lib/route";
import { countOf } from "../lib/words";
import { SourceNote } from "./facts";
import { LinkNote } from "./record";
import { RecordList, Section } from "./ui";

/** How many offices the page lists before it says that there are more. */
const OFFICES_SHOWN = 30;

function yearsNote(first: number | null, last: number | null): string {
  if (first == null || last == null) return "";
  return first === last ? `, ${first}` : `, ${first} to ${last}`;
}

/** The offices that gave the contractor awards, largest first. */
export function ContractorOffices({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  const title = `Offices that gave it awards (${countOf(contractor.officeCount, "office")})`;
  return (
    <Section title={title}>
      <RecordList
        empty="No office."
        rows={contractor.offices.slice(0, OFFICES_SHOWN).map((office) => ({
          key: office.id,
          href: hrefOf({ view: "office", id: office.id, year: null }),
          name: office.name,
          note: `${countOf(office.count, "award")}${yearsNote(office.firstYear, office.lastYear)}`,
          // A sum of 0 means that no award from the office has an amount.
          value: office.total > 0 ? formatPesos(office.total) : "? Unknown",
        }))}
      />
      {contractor.officeCount > OFFICES_SHOWN && (
        <p className="text-sm text-muted">
          The list shows the {OFFICES_SHOWN} offices with the largest sums.
        </p>
      )}
      <SourceNote
        source="philgeps"
        date={meta.sources.philgeps?.retrieved ?? ""}
        method="Sum of the contract amounts of its awards from each office"
      />
    </Section>
  );
}

/** One group of a contractor's DPWH projects, with the method and score of the match of the name. */
function ProjectGroup({
  title,
  projects,
  meta,
  children,
}: {
  title: string;
  projects: ContractorProjects;
  meta: BuildMeta;
  /** The words above the list. */
  children: ReactNode;
}) {
  const { count, largest } = projects;
  return (
    <Section title={`${title} (${countOf(count, "project")})`}>
      {children}
      <RecordList
        empty="No project."
        rows={largest.map((project) => ({
          key: project.id,
          href: hrefOf({ view: "project", id: project.id }),
          name: project.description,
          note: [project.year, project.status]
            .filter((part) => part != null)
            .join(" · "),
          value:
            project.budget == null ? "? Unknown" : formatPesos(project.budget),
        }))}
      />
      {count > largest.length && (
        <p className="text-sm text-muted">
          {`The list shows the ${largest.length} projects with the largest contract costs.`}
        </p>
      )}
      <SourceNote
        source="dpwh"
        date={meta.sources.dpwh?.retrieved ?? ""}
        link={projects.link}
      />
    </Section>
  );
}

/** The DPWH projects under the contractor's name alone, then those that name it with partners. */
export function ContractorProjectLists({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  const { projects, jointProjects } = contractor;
  return (
    <div className="space-y-8">
      {projects != null && (
        <ProjectGroup
          title="DPWH projects under a matching name"
          projects={projects}
          meta={meta}
        >
          <p className="text-sm">
            DPWH marks {countOf(projects.ongoing, "project")} of them as
            on-going.
            <LinkNote link={projects.link} />
          </p>
        </ProjectGroup>
      )}
      {jointProjects != null && (
        <ProjectGroup
          title="DPWH projects with partners"
          projects={jointProjects}
          meta={meta}
        >
          <p className="max-w-3xl text-sm">
            DPWH lists these projects under this name together with other names.
            Each contract cost is for the whole project, so these costs are not
            in the sum above.
          </p>
        </ProjectGroup>
      )}
    </div>
  );
}

/** A titled list of names inside "About this record". It shows nothing when the list is empty. */
function NameList({
  title,
  text,
  rows,
}: {
  title: string;
  text: string;
  rows: ReadonlyArray<{ id: string | null; name: string; value: string }>;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-sm text-muted">{text}</p>
      <RecordList
        empty="No name."
        rows={rows.map((row) => ({
          key: row.id ?? row.name,
          href:
            row.id == null ? null : hrefOf({ view: "contractor", id: row.id }),
          name: row.name,
          value: row.value,
        }))}
      />
    </div>
  );
}

/** How the build grouped the spellings of the contractor, and the names it did not merge. */
export function ContractorAbout({
  contractor,
}: {
  contractor: ContractorRecord;
}) {
  return (
    <Section title="About this record">
      <details className="text-sm">
        <summary className="font-medium text-accent underline">
          The {countOf(contractor.spellings.length, "spelling")} that the build
          grouped under this contractor
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {contractor.spellings.map((spelling) => (
            <li key={spelling.name} className="wrap-anywhere">
              {spelling.name} ({countOf(spelling.count, "award")})
            </li>
          ))}
        </ul>
        <p className="mt-2 text-muted">
          Link: the same name after normalizing punctuation, spacing and the
          legal form. Score 1.00 of 1.
        </p>
      </details>
      <NameList
        title="Names that may be the same contractor"
        text="These names are alike, and the build did not merge them. Each name keeps its own page."
        rows={contractor.possible.map((match) => ({
          id: match.id,
          name: match.name,
          value: `Likeness ${match.score.toFixed(2)} of 1`,
        }))}
      />
      <NameList
        title="Names in the joint venture column"
        text="PhilGEPS names these companies in the joint venture column of awards to this contractor."
        rows={contractor.partners.map((partner) => ({
          id: partner.id,
          name: partner.name,
          value: countOf(partner.count, "award"),
        }))}
      />
    </Section>
  );
}
