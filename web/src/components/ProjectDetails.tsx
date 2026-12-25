import { WITHHELD_NAME } from "@ph-money-trail/pipeline/model/evidence";
import {
  formatPesos,
  formatPesosExact,
} from "@ph-money-trail/pipeline/model/format";
import {
  type ProjectPartner,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { type ReactNode } from "react";
import { hrefOf } from "../lib/route";
import { Detail, DetailList, NotStated, SourceNote } from "./facts";
import { InlineNameLink } from "./links";
import { LinkNote } from "./record";
import { Section } from "./ui";

/** A value of the project data, or the words for a value that DPWH leaves empty. */
function stated(value: ReactNode | null): ReactNode {
  return value ?? <NotStated by="DPWH" />;
}

/** One name of the contractor field: a link when a contractor on PhilGEPS has it, with the method of the match. */
function NamedContractor({ name, contractorId, link }: ProjectPartner) {
  if (contractorId != null) {
    return (
      <span className="block">
        <InlineNameLink href={hrefOf({ view: "contractor", id: contractorId })}>
          {name}
        </InlineNameLink>
        {link != null && <LinkNote link={link} />}
      </span>
    );
  }
  // The build looks up no page for a withheld name, so the page cannot say that there is none.
  if (name === WITHHELD_NAME) return <span className="block">{name}</span>;
  return (
    <span className="block">
      {name}
      <span className="block text-muted">
        No contractor on PhilGEPS has this name, so the name has no page.
      </span>
    </span>
  );
}

/** The contractor of a project, or each partner of a joint venture. */
function ContractorDetail({ project }: { project: ProjectRecord }) {
  const { contractorId, contractorName, contractorLink, partners } = project;
  if (contractorName == null) return <NotStated by="DPWH" />;
  // A joint venture can also have a page of its own on PhilGEPS, under its whole name.
  const hasWhole = partners.length === 0 || contractorId != null;
  return (
    <span className="block space-y-2">
      {hasWhole && (
        <NamedContractor
          name={contractorName}
          contractorId={contractorId}
          link={contractorLink}
        />
      )}
      {partners.map((partner, index) => (
        <NamedContractor key={`${index}:${partner.name}`} {...partner} />
      ))}
    </span>
  );
}

function OfficeDetail({ project }: { project: ProjectRecord }) {
  if (project.office == null) return <NotStated by="DPWH" />;
  return (
    <>
      <InlineNameLink
        href={hrefOf({ view: "project-office", name: project.office })}
      >
        {project.office}
      </InlineNameLink>
      {project.region != null && `, ${project.region}`}
    </>
  );
}

/** The budget line that carries the project's title, with its amount and the method of the match. */
function BudgetLineDetail({
  project,
  retrieved,
}: {
  project: ProjectRecord;
  /** The day the build downloaded the budget file. */
  retrieved: string;
}) {
  const line = project.budgetLine;
  if (line == null) {
    return (
      <span className="text-muted">
        No single budget line carries the title of this project.
      </span>
    );
  }
  return (
    <>
      <span className="block">{line.title}</span>
      <span className="block">
        {formatPesos(line.amount)} ({formatPesosExact(line.amount)})
      </span>
      <LinkNote link={line.link} />
      <SourceNote
        source="gaa"
        date={retrieved}
        locator={`Budget law of ${line.year}`}
      />
    </>
  );
}

/** Every field of a DPWH project that the data states, with the source one click away. */
export function ProjectDetails({
  project,
  retrieved,
  budgetRetrieved,
}: {
  project: ProjectRecord;
  /** The day the build downloaded the project data. */
  retrieved: string;
  /** The day the build downloaded the budget file. */
  budgetRetrieved: string;
}) {
  let cost: string | null = null;
  if (project.budget != null) {
    cost = `${formatPesos(project.budget)} (${formatPesosExact(project.budget)})`;
  }
  const progress = project.progress == null ? null : `${project.progress}%`;
  return (
    <Section title="What the project data states">
      <DetailList>
        <Detail label="Contract id">{project.id}</Detail>
        <Detail label="Contract cost">{stated(cost)}</Detail>
        <Detail label="Contractor">
          <ContractorDetail project={project} />
        </Detail>
        <Detail label="Implementing office">
          <OfficeDetail project={project} />
        </Detail>
        <Detail label="Status">{stated(project.status)}</Detail>
        <Detail label="Progress">{stated(progress)}</Detail>
        <Detail label="Kind of work">{stated(project.category)}</Detail>
        <Detail label="Programme">
          {stated(project.program)}
          {project.year != null && `, ${project.year}`}
        </Detail>
        <Detail label="Source of funds that DPWH states">
          {stated(project.fundSource)}
        </Detail>
        <Detail label="Budget line of the national budget">
          <BudgetLineDetail project={project} retrieved={budgetRetrieved} />
        </Detail>
        <Detail label="Start date">{stated(project.startDate)}</Detail>
        <Detail label="Completion date">
          {stated(project.completionDate)}
        </Detail>
        <Detail label="Contract expires">{stated(project.expiryDate)}</Detail>
        <Detail label="Bidders that DPWH lists">
          {stated(project.bidders)}
        </Detail>
      </DetailList>
      <SourceNote
        source="dpwh"
        date={retrieved}
        locator={`Contract ${project.id}`}
      />
    </Section>
  );
}
