import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { useState } from "react";
import {
  Answer,
  Button,
  ErrorNote,
  Loading,
  Missing,
  RecordList,
} from "../components/ui";
import { loadProjectList, loadProjectOffices } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { projectOfficeAnswer, projectOfficesAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

/** How many projects a list shows first, and how many each "Show more" adds. */
const STEPS = { first: 50, more: 200 } as const;

/** The implementing offices of DPWH, each with the count and the cost of its projects. */
export function ProjectsScreen() {
  const [filter, setFilter] = useState("");
  const offices = useResource("project-offices", loadProjectOffices);
  if (offices.status === "loading") return <Loading />;
  if (offices.status === "error") {
    return <ErrorNote message={offices.message} />;
  }
  const words = filter.trim().toLowerCase();
  const shown = offices.data.filter((office) =>
    `${office.name} ${office.region ?? ""}`.toLowerCase().includes(words),
  );
  return (
    <>
      <Answer
        question="Which office of the public works department built what?"
        sentences={[projectOfficesAnswer(offices.data)]}
      />
      <div>
        <label htmlFor="project-office" className="sr-only">
          Name of an implementing office or a region
        </label>
        <input
          id="project-office"
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Name of an implementing office or a region"
          className="w-full max-w-3xl rounded-xl border border-line bg-card px-3 py-2 text-ink"
        />
      </div>
      <RecordList
        empty="No implementing office has these words in its name."
        rows={shown.map((office) => ({
          key: office.name,
          href: hrefOf({ view: "project-office", name: office.name }),
          name: office.name,
          note: `${office.region ?? "? No region stated"} · ${countOf(office.count, "project")}`,
          value: formatPesos(office.total),
        }))}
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
  return { office, list };
}

/** The projects of one implementing office, newest programme year first. */
export function ProjectOfficeScreen({ name }: { name: string }) {
  const [limit, setLimit] = useState<number>(STEPS.first);
  const data = useResource(`project-office:${name}`, () =>
    loadOfficeProjects(name),
  );
  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNote message={data.message} />;
  const { office, list } = data.data;
  if (office == null || list == null) {
    return <Missing what="implementing office" />;
  }
  const region = office.region == null ? "" : `, ${office.region}`;
  return (
    <>
      <Answer
        about={`${office.name}${region}`}
        question="What did this office of the public works department build?"
        sentences={[projectOfficeAnswer(office)]}
      />
      <RecordList
        empty="No project."
        rows={list
          .slice(0, limit)
          .map(([id, description, year, status, budget]) => ({
            key: id,
            href: hrefOf({ view: "project", id }),
            name: description,
            note: [year, status].filter((part) => part != null).join(" · "),
            value: budget == null ? "? Unknown" : formatPesos(budget),
          }))}
      />
      {list.length > limit && (
        <Button onClick={() => setLimit(limit + STEPS.more)}>
          Show more of the {countOf(list.length, "project")}
        </Button>
      )}
    </>
  );
}
