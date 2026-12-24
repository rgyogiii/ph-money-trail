import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { caseContext, openCase } from "../caseActions";
import { ContractorWorkspace } from "../components/ContractorWorkspace";
import { ReportLink } from "../components/record";
import { Answer, Button, ErrorNote, Loading, Missing } from "../components/ui";
import { loadContractor } from "../data/load";
import { useResource } from "../hooks";
import { caseFromContractor } from "../lib/caseBuilders";
import { contractorAnswer } from "../lib/sentences";

function ContractorPage({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  function open() {
    openCase(caseFromContractor(contractor, caseContext(meta)));
  }
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-3xl">
          <Answer
            about={contractor.name}
            question="What did this contractor receive from the government?"
            sentences={contractorAnswer(contractor)}
          />
        </div>
        <Button variant="primary" onClick={open}>
          Open a case
        </Button>
      </div>
      <ContractorWorkspace contractor={contractor} meta={meta} />
      <ReportLink kind="contractor" id={contractor.id} />
    </>
  );
}

/** The page of one contractor across every office: the question, the answer, then the map with its details. */
export function ContractorScreen({
  id,
  meta,
}: {
  id: string;
  meta: BuildMeta;
}) {
  const contractor = useResource(`contractor:${id}`, () => loadContractor(id));
  if (contractor.status === "loading") return <Loading />;
  if (contractor.status === "error") {
    return <ErrorNote message={contractor.message} />;
  }
  if (contractor.data == null) return <Missing what="contractor" />;
  return <ContractorPage key={id} contractor={contractor.data} meta={meta} />;
}
