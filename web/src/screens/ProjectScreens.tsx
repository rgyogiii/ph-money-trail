import {
  type ProjectListRow,
  type ProjectOffice,
} from "@ph-money-trail/pipeline/model/files";
import { useMemo, useState } from "react";
import { AmountList } from "../components/AmountList";
import { Missing } from "../components/Missing";
import { Answer, ErrorNote, Loading } from "../components/ui";
import { loadProjectList, loadProjectOffices } from "../data/load";
import { useResource } from "../hooks";
import { type AmountRow, knownSum } from "../lib/amountRows";
import { hrefOf } from "../lib/route";
import { projectOfficeAnswer, projectOfficesAnswer } from "../lib/sentences";

const OFFICE_SORTS = [
  { id: "amount", title: "Largest amount" },
  { id: "count", title: "Most projects" },
  { id: "name", title: "Name" },
  { id: "region", title: "Region" },
] as const;

const PROJECT_SORTS = [
  { id: "amount", title: "Largest amount" },
  { id: "year", title: "Newest year" },
  { id: "name", title: "Name" },
] as const;

const FILTER_LABEL = "Name of an implementing office or a region";

function officeRow(office: ProjectOffice): AmountRow {
  const { name, region, count, total } = office;
  return {
    id: name,
    name,
    href: hrefOf({ view: "project-office", name }),
    // A regional office has the name of its region, for example "Region X".
    note: region === name ? null : (region ?? "? No region stated"),
    amount: knownSum(total),
    count,
    region,
    year: null,
  };
}

function projectRow(project: ProjectListRow): AmountRow {
  const [id, description, year, status, budget] = project;
  const stated = [year, status].filter((part) => part != null);
  return {
    id,
    name: description,
    href: hrefOf({ view: "project", id }),
    note: stated.length === 0 ? null : stated.join(" · "),
    amount: budget,
    count: null,
    region: null,
    year,
  };
}

/** The implementing offices of DPWH, each with the count and the cost of its projects. */
export function ProjectsScreen() {
  const [filter, setFilter] = useState("");
  const offices = useResource("project-offices", loadProjectOffices);
  const rows = useMemo(
    () => (offices.status === "ready" ? offices.data.map(officeRow) : []),
    [offices],
  );
  const shown = useMemo(() => {
    const words = filter.trim().toLowerCase();
    return rows.filter((row) =>
      `${row.name} ${row.region ?? ""}`.toLowerCase().includes(words),
    );
  }, [rows, filter]);
  if (offices.status === "loading") return <Loading />;
  if (offices.status === "error") {
    return <ErrorNote message={offices.message} />;
  }
  return (
    <>
      <Answer
        question="Which office of the public works department built what?"
        sentences={[projectOfficesAnswer(offices.data)]}
      />
      <AmountList
        label="Implementing offices"
        rows={shown}
        noun="implementing office"
        countNoun="project"
        sorts={OFFICE_SORTS}
        filter={
          <input
            type="search"
            aria-label={FILTER_LABEL}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={FILTER_LABEL}
            className="w-full max-w-xl rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink"
          />
        }
        caption="The amounts are sums of contract costs."
        empty="No implementing office has these words in its name."
      />
    </>
  );
}

async function loadOfficeProjects(name: string) {
  const [offices, list] = await Promise.all([
    loadProjectOffices(),
    loadProjectList(name),
  ]);
  const office = offices.find((item) => item.name === name) ?? null;
  return { office, rows: list?.map(projectRow) ?? null };
}

/** The projects of one implementing office, largest contract cost first. */
export function ProjectOfficeScreen({ name }: { name: string }) {
  const data = useResource(`project-office:${name}`, () =>
    loadOfficeProjects(name),
  );
  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNote message={data.message} />;
  const { office, rows } = data.data;
  if (office == null || rows == null) {
    return <Missing what="implementing office" />;
  }
  let about = office.name;
  // A regional office has the name of its region, which needs no second copy.
  if (office.region != null && office.region !== office.name) {
    about += `, ${office.region}`;
  }
  return (
    <>
      <Answer
        about={about}
        question="What did this office of the public works department build?"
        sentences={[projectOfficeAnswer(office)]}
      />
      <AmountList
        label="Projects"
        rows={rows}
        noun="project"
        sorts={PROJECT_SORTS}
        caption="The amounts are contract costs."
        empty="No project."
      />
    </>
  );
}
