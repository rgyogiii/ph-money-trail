import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { caseContext, openCase } from "../caseActions";
import { ContractorWorkspace } from "../components/ContractorWorkspace";
import { ContractorPath } from "../components/Path";
import { RecordHead } from "../components/RecordHead";
import { ReportLink } from "../components/record";
import { Button, ErrorNote, Loading, Missing } from "../components/ui";
import { loadContractor } from "../data/load";
import { useResource } from "../hooks";
import { caseFromContractor } from "../lib/caseBuilders";
import { contractorFigures } from "../lib/keyFigures";
import { type RouteOrigin } from "../lib/route";
import { contractorAnswer } from "../lib/sentences";

function ContractorPage({
  contractor,
  origin,
  meta,
}: {
  contractor: ContractorRecord;
  origin: RouteOrigin | null;
  meta: BuildMeta;
}) {
  function open() {
    openCase(caseFromContractor(contractor, caseContext(meta)));
  }
  return (
    <>
      {origin != null && (
        <ContractorPath
          id={contractor.id}
          name={contractor.name}
          origin={origin}
        />
      )}
      <RecordHead
        about={contractor.name}
        question="What did this contractor receive from the government?"
        figures={contractorFigures(contractor)}
        sentences={contractorAnswer(contractor)}
        action={
          <Button variant="primary" onClick={open}>
            Open a case
          </Button>
        }
      />
      <ContractorWorkspace contractor={contractor} meta={meta} />
      <ReportLink kind="contractor" id={contractor.id} />
    </>
  );
}

/** The page of one contractor across every office: the question, the key figures, the answer, then the map. */
export function ContractorScreen({
  id,
  origin,
  meta,
}: {
  id: string;
  /** The office page that led here, or `null`. */
  origin: RouteOrigin | null;
  meta: BuildMeta;
}) {
  const contractor = useResource(`contractor:${id}`, () => loadContractor(id));
  if (contractor.status === "loading") return <Loading />;
  if (contractor.status === "error") {
    return <ErrorNote message={contractor.message} />;
  }
  if (contractor.data == null) return <Missing what="contractor" />;
  return (
    <ContractorPage
      key={id}
      contractor={contractor.data}
      origin={origin}
      meta={meta}
    />
  );
}
