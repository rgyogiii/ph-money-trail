import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type OfficeRecord,
  type OfficeYear,
} from "@ph-money-trail/pipeline/model/records";
import { caseContext, openCase } from "../caseActions";
import { OfficeWorkspace } from "../components/OfficeWorkspace";
import { Picker } from "../components/Picker";
import { ReportLink } from "../components/record";
import { Answer, Button, ErrorNote, Loading, Missing } from "../components/ui";
import { loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { caseFromOffice } from "../lib/caseBuilders";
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
  function choose(value: string) {
    window.location.hash = hrefOf({
      view: "office",
      id: office.id,
      year: Number(value),
    });
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Picker
        label="Year"
        value={String(year)}
        options={office.years.map((item) => ({
          id: String(item.year),
          title: String(item.year),
        }))}
        onChange={choose}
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
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-3xl">
          <Answer
            about={office.name}
            question={`Where did this office's money go in ${year}?`}
            sentences={officeAnswer(office, year)}
          />
        </div>
        <OfficeActions office={office} year={year} meta={meta} />
      </div>
      <OfficeWorkspace office={office} entry={entry} meta={meta} />
      <ReportLink kind="office" id={office.id} />
    </>
  );
}

/** The page of one office: the question, the answer in two sentences, then the map of the trail with its details. */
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
  return (
    <OfficePage
      key={`${id}:${entry.year}`}
      office={office.data}
      entry={entry}
      meta={meta}
    />
  );
}
