import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { caseContext, openCase } from "../caseActions";
import { Missing } from "../components/Missing";
import { OfficeStandOut } from "../components/OfficeStandOut";
import { OfficeWorkspace } from "../components/OfficeWorkspace";
import { OfficePath } from "../components/Path";
import { YearPicker } from "../components/Picker";
import { RecordHead } from "../components/RecordHead";
import { ReportLink } from "../components/record";
import { Button, ErrorNote, Loading } from "../components/ui";
import { loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { caseFromOffice } from "../lib/caseBuilders";
import { officeFigures } from "../lib/keyFigures";
import { hrefOf } from "../lib/route";
import { officeAnswer } from "../lib/sentences";
import { defaultYear } from "../lib/trail";

/** The main action of the page and the choice of the year. */
function OfficeActions({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  year: number;
  meta: BuildMeta;
}) {
  function open() {
    openCase(caseFromOffice(office, year, caseContext(meta)));
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <YearPicker
        year={year}
        years={office.years.map((item) => item.year)}
        hrefOfYear={(next) =>
          hrefOf({ view: "office", id: office.id, year: next })
        }
      />
      <Button variant="primary" onClick={open}>
        Open a case
      </Button>
    </div>
  );
}

function OfficePage({
  office,
  entry,
  meta,
}: {
  office: OfficeRecord;
  entry: OfficeYear;
  meta: BuildMeta;
}) {
  const year = entry.year;
  return (
    <>
      <OfficePath office={office} year={year} />
      <RecordHead
        about={office.name}
        question={`Where did this office's money go in ${year}?`}
        figures={officeFigures(office, entry)}
        sentences={officeAnswer(office, year)}
        action={<OfficeActions office={office} year={year} meta={meta} />}
      />
      <OfficeStandOut office={office} entry={entry} />
      {/* Each year starts at the first step and the first tab. The year picker above stays, with its focus. */}
      <OfficeWorkspace key={year} office={office} entry={entry} meta={meta} />
      <ReportLink kind="office" id={office.id} />
    </>
  );
}

/** The page of one office: the question, the key figures, the answer, what stands out, then the map of the trail. */
export function OfficeScreen({
  id,
  year,
  meta,
}: {
  id: string;
  /** The year of the address, or `null` for the year the page picks. */
  year: number | null;
  meta: BuildMeta;
}) {
  const office = useResource(`office:${id}`, () => loadOffice(id));
  if (office.status === "loading") return <Loading />;
  if (office.status === "error") return <ErrorNote message={office.message} />;
  if (office.data == null) return <Missing what="office" />;
  const shown = year ?? defaultYear(office.data);
  // A year from the address must be one that the record lists, or the page and the year picker would disagree.
  const entry = office.data.years.find((item) => item.year === shown);
  if (entry == null) return <Missing what="year of this office" />;
  return <OfficePage office={office.data} entry={entry} meta={meta} />;
}
