import { completeNotFinished } from "@ph-money-trail/pipeline/flags/projects";
import { UNKNOWN_REASONS } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ProjectRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { caseContext, openCase } from "../caseActions";
import { UnknownNote } from "../components/facts";
import { Missing } from "../components/Missing";
import { ProjectDetails } from "../components/ProjectDetails";
import { RecordHead } from "../components/RecordHead";
import { PatternList, ReportLink } from "../components/record";
import { Button, ErrorNote, Loading, Section } from "../components/ui";
import { loadProject } from "../data/load";
import { useResource } from "../hooks";
import { caseFromProject } from "../lib/caseBuilders";
import { projectFigures } from "../lib/keyFigures";
import { projectAnswer } from "../lib/sentences";

function ProjectPage({
  project,
  meta,
}: {
  project: ProjectRecord;
  meta: BuildMeta;
}) {
  // The rule runs here on the one record, with the same code as in the build.
  const flags = useMemo(
    () => completeNotFinished(meta.projectOffice, [project]),
    [meta, project],
  );
  function open() {
    openCase(caseFromProject(project, caseContext(meta)));
  }
  return (
    <>
      <RecordHead
        about={project.description}
        question="What do the records say about this project?"
        figures={projectFigures(project, flags.length)}
        sentences={projectAnswer(project)}
        action={
          <Button variant="primary" onClick={open}>
            Open a case
          </Button>
        }
      />
      <PatternList flags={flags} total={flags.length} meta={meta} />
      <ProjectDetails
        project={project}
        retrieved={meta.sources.dpwh?.retrieved ?? ""}
        budgetRetrieved={meta.sources.gaa?.retrieved ?? ""}
      />
      <Section title="What the records do not say">
        <UnknownNote
          label="the amount paid for this project"
          unknown={UNKNOWN_REASONS.projectPaid}
        />
      </Section>
      <ReportLink kind="project" id={project.id} />
    </>
  );
}

/** The page of one DPWH project. */
export function ProjectScreen({
  id,
  meta,
}: {
  /** The contract id of DPWH. */
  id: string;
  meta: BuildMeta;
}) {
  const project = useResource(`project:${id}`, () => loadProject(id));
  if (project.status === "loading") return <Loading />;
  if (project.status === "error") {
    return <ErrorNote message={project.message} />;
  }
  if (project.data == null) return <Missing what="project" />;
  return <ProjectPage project={project.data} meta={meta} />;
}
