import {
  type BuildMeta,
  type OverviewFile,
} from "@ph-money-trail/pipeline/model/files";
import { useMemo, useState } from "react";
import { PaidBar } from "../components/bars";
import { FilterField } from "../components/FilterField";
import { NameLink } from "../components/links";
import { Missing } from "../components/Missing";
import { Path } from "../components/Path";
import { Picker, YearPicker } from "../components/Picker";
import { Answer, ErrorNote, Loading, Tag } from "../components/ui";
import { loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { budgetLink } from "../lib/budgetPath";
import { pesosOrUnknown } from "../lib/keyFigures";
import {
  type BudgetPart,
  groupParts,
  overviewYears,
  receivingCount,
  startYear,
  totalBudget,
} from "../lib/overview";
import { PART_ORDERS, type PartOrder, sortParts } from "../lib/partOrder";
import { hrefOf } from "../lib/route";
import { budgetAnswer } from "../lib/sentences";
import { paidWords } from "../lib/words";

/** One department or fund. It takes one line on a wide screen, and two on a smaller one. */
function PartRow({ part }: { part: BudgetPart }) {
  const { name, href, budget, spent, isFund } = part;
  return (
    // The columns beside the name have fixed widths, so the full length of a bar is the same in every row.
    <li className="relative grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-4 gap-y-1.5 rounded-xl px-3 py-2.5 text-sm focus-within:bg-panel hover:bg-panel lg:grid-cols-[minmax(0,1fr)_7rem_14rem_8rem]">
      <div className="wrap-anywhere max-lg:self-baseline">
        <NameLink href={href}>{name}</NameLink> {isFund && <Tag>Fund</Tag>}
      </div>
      <span className="text-right font-semibold max-lg:self-baseline">
        {pesosOrUnknown(budget)}
      </span>
      <PaidBar share={spent} />
      <span className="text-right text-xs text-muted">{paidWords(spent)}</span>
    </li>
  );
}

/** The parts of one year. The picked order and the words of the filter stay when the year changes. */
function PartList({ parts }: { parts: ReadonlyArray<BudgetPart> }) {
  const [filter, setFilter] = useState("");
  const [order, setOrder] = useState<PartOrder>("budget");
  const sorted = useMemo(() => sortParts(parts, order), [parts, order]);
  const words = filter.trim().toLowerCase();
  const shown = sorted.filter((part) =>
    part.name.toLowerCase().includes(words),
  );

  function choose(id: string) {
    const next = PART_ORDERS.find((item) => item.id === id);
    if (next != null) setOrder(next.id);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <FilterField
          label="Name of a department or a fund"
          value={filter}
          onChange={setFilter}
        />
        <Picker
          label="Sort by"
          value={order}
          options={PART_ORDERS}
          onChange={choose}
        />
      </div>
      <p className="text-sm text-muted">
        A bar shows how much of the assigned money was paid out.
      </p>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">
          No department or fund has these words in its name.
        </p>
      ) : (
        <ul aria-label="Every department and fund" className="card p-2">
          {shown.map((part) => (
            <PartRow key={part.id} part={part} />
          ))}
        </ul>
      )}
    </div>
  );
}

function DepartmentsPage({ file, year }: { file: OverviewFile; year: number }) {
  const parts = useMemo(() => groupParts(file, year), [file, year]);
  const question = `How much did each department and fund get in ${year}?`;
  return (
    <>
      <Path links={[budgetLink(file, year)]} current={question} />
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <Answer
          question={question}
          sentences={[
            budgetAnswer(year, totalBudget(parts), receivingCount(parts)),
          ]}
        />
        <YearPicker
          year={year}
          years={overviewYears(file)}
          hrefOfYear={(next) => hrefOf({ view: "departments", year: next })}
        />
      </div>
      <PartList parts={parts} />
    </>
  );
}

/** The page of every department and group of funds in the budget of one year. */
export function DepartmentsScreen({
  year,
  meta,
}: {
  /** The year of the address, or `null` for the year of the start screen. */
  year: number | null;
  meta: BuildMeta;
}) {
  const overview = useResource("overview", loadOverview);
  if (overview.status === "loading") return <Loading />;
  if (overview.status === "error") {
    return <ErrorNote message={overview.message} />;
  }
  const file = overview.data;
  const shown = year ?? startYear(file, meta.example?.year ?? null);
  if (shown == null || !overviewYears(file).includes(shown)) {
    return <Missing what="page" />;
  }
  return <DepartmentsPage file={file} year={shown} />;
}
