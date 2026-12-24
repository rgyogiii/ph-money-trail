import { UNKNOWN_REASONS } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ContractorRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { caseContext, openCase } from "../caseActions";
import { AwardList } from "../components/AwardList";
import {
  ContractorAbout,
  ContractorOffices,
  ContractorProjectList,
} from "../components/ContractorParts";
import { type ChartValue, ColumnChart } from "../components/charts";
import { UnknownNote } from "../components/facts";
import { PatternList, ReportLink } from "../components/record";
import {
  Answer,
  Button,
  ErrorNote,
  Loading,
  Missing,
  Section,
} from "../components/ui";
import { loadContractor } from "../data/load";
import { useResource } from "../hooks";
import { caseFromContractor } from "../lib/caseBuilders";
import { contractorAnswer } from "../lib/sentences";

/** The value of the contractor's awards of each year, oldest first. */
function columnsOf(contractor: ContractorRecord): Array<ChartValue> {
  const values: Array<ChartValue> = [];
  // The record holds the years newest first, and a chart of time reads oldest first.
  for (let i = contractor.years.length - 1; i >= 0; i--) {
    const year = contractor.years[i];
    if (year != null) {
      values.push({ label: String(year.year), value: year.total });
    }
  }
  return values;
}

function ContractorPage({
  contractor,
  meta,
}: {
  contractor: ContractorRecord;
  meta: BuildMeta;
}) {
  const columns = useMemo(() => columnsOf(contractor), [contractor]);
  function open() {
    openCase(caseFromContractor(contractor, caseContext(meta)));
  }
  return (
    <>
      <Answer
        about={contractor.name}
        question="What did this contractor receive from the government?"
        sentences={contractorAnswer(contractor)}
      />
      <div>
        <Button variant="primary" onClick={open}>
          Open a case
        </Button>
      </div>
      {columns.length >= 2 && (
        <Section title="Its awards by year">
          <p className="text-sm text-muted">
            Each column is the value of the awards of one year, from{" "}
            {columns[0]?.label} to {columns[columns.length - 1]?.label}.
          </p>
          <ColumnChart title="Value of awards by year" values={columns} />
        </Section>
      )}
      <ContractorOffices contractor={contractor} meta={meta} />
      <Section title="Its largest awards">
        <AwardList
          rows={contractor.largest.map((item) => item.award)}
          office={contractor.largest.map((item) => ({
            id: item.officeId,
            name: item.officeName,
          }))}
        />
      </Section>
      <ContractorProjectList contractor={contractor} meta={meta} />
      <PatternList
        flags={contractor.flags}
        total={contractor.flagCount}
        meta={meta}
      />
      <Section title="What the records do not say">
        <UnknownNote
          label="the owners of this company"
          unknown={UNKNOWN_REASONS.owners}
        />
      </Section>
      <ContractorAbout contractor={contractor} />
      <ReportLink kind="contractor" id={contractor.id} />
    </>
  );
}

/** The page of one contractor across every office. */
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
