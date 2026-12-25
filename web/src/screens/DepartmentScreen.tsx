import {
  type BuildMeta,
  type OverviewFile,
  type OverviewGroup,
} from "@ph-money-trail/pipeline/model/files";
import { useMemo } from "react";
import { BudgetParts } from "../components/BudgetParts";
import { Missing } from "../components/Missing";
import { Path } from "../components/Path";
import { YearPicker } from "../components/Picker";
import { RecordHead } from "../components/RecordHead";
import { ErrorNote, Loading } from "../components/ui";
import { loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { budgetLink } from "../lib/budgetPath";
import {
  paidShareFigure,
  partCountFigure,
  pesosOrUnknown,
} from "../lib/keyFigures";
import {
  agencyParts,
  groupParts,
  overviewYears,
  receivingCount,
  startYear,
  totalBudget,
} from "../lib/overview";
import { hrefOf } from "../lib/route";
import { departmentAnswer } from "../lib/sentences";

function DepartmentPage({
  file,
  group,
  year,
  years,
}: {
  file: OverviewFile;
  group: OverviewGroup;
  year: number;
  /** The years with a budget of the group, newest first. */
  years: ReadonlyArray<number>;
}) {
  const parts = useMemo(
    () => agencyParts(file, group.id, year),
    [file, group, year],
  );
  // The same share as on the start page, so the two pages agree.
  const spent = useMemo(
    () =>
      groupParts(file, year).find((part) => part.id === group.id)?.spent ??
      null,
    [file, group, year],
  );
  if (parts.length === 0) return <Missing what="department" />;
  const total = totalBudget(parts);
  const count = { all: parts.length, receiving: receivingCount(parts) };
  return (
    <>
      <Path links={[budgetLink(file, year)]} current={group.name} />
      <RecordHead
        about={group.name}
        question={`Where does its budget of ${year} go?`}
        figures={[
          { label: "Budget law", value: pesosOrUnknown(total), note: null },
          paidShareFigure(spent, null),
          partCountFigure(count, group.isFund),
        ]}
        sentences={departmentAnswer(year, total, count, group.isFund)}
        action={
          <YearPicker
            year={year}
            years={years}
            hrefOfYear={(next) =>
              hrefOf({ view: "department", id: group.id, year: next })
            }
          />
        }
      />
      <BudgetParts
        parts={parts}
        listTitle={group.isFund ? "Every fund" : "Every agency"}
      />
    </>
  );
}

/** The page of a department, or of a group of funds: the budget of each of its agencies in one year. */
export function DepartmentScreen({
  id,
  year,
  meta,
}: {
  id: string;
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
  const group = file.groups.find((item) => item.id === id);
  const agencies = file.agencies.filter((agency) => agency.groupId === id);
  const years = overviewYears({ ...file, agencies });
  let shown = year ?? startYear(file, meta.example?.year ?? null);
  // A department can lack the year of the start screen. Its own newest year is then the best one to open.
  if (year == null && (shown == null || !years.includes(shown))) {
    shown = years[0] ?? shown;
  }
  if (group == null || shown == null) return <Missing what="department" />;
  return (
    <DepartmentPage file={file} group={group} year={shown} years={years} />
  );
}
