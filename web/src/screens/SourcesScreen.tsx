import {
  type BuildMeta,
  type CoverageRow,
} from "@ph-money-trail/pipeline/model/files";
import { OFFICE_KINDS } from "@ph-money-trail/pipeline/model/records";
import {
  SOURCES,
  type SourceInfo,
} from "@ph-money-trail/pipeline/model/sources";
import { Answer, ErrorNote, Loading, OutLink, Section } from "../components/ui";
import { loadCleaning, loadCoverage } from "../data/load";
import { useResource } from "../hooks";
import { REPO_URL } from "../site";

/** The sources in the order of the trail: budget, audit, awards, projects, then the live service and the visitor. */
const ORDER = [
  SOURCES.gaa,
  SOURCES.coa,
  SOURCES.philgeps,
  SOURCES.dpwh,
  SOURCES["budget-api"],
  SOURCES.person,
] as const;

const ACCESS: Readonly<Record<SourceInfo["access"], string>> = {
  build: "The build reads a downloaded copy of the whole file.",
  browser: "Your browser asks the service when you press a button.",
  device: "It stays in the storage of your browser.",
};

const count = new Intl.NumberFormat("en-PH");

function SourceCard({ info, meta }: { info: SourceInfo; meta: BuildMeta }) {
  const snapshot = meta.sources[info.id] ?? null;
  return (
    <li className="card space-y-2 p-4 text-sm">
      <h3 className="text-base font-semibold">{info.name}</h3>
      <p>
        <span className="font-medium">Origin:</span> {info.origin}.
      </p>
      <p>
        <span className="font-medium">Published by:</span> {info.publisher}.
      </p>
      <p>
        <span className="font-medium">Licence:</span> {info.licence}
      </p>
      {info.credit !== "" && (
        <p>
          <span className="font-medium">Credit:</span> {info.credit}
        </p>
      )}
      <p>
        <span className="font-medium">How the site reads it:</span>{" "}
        {ACCESS[info.access]}
      </p>
      {snapshot != null && (
        <p className="text-muted wrap-anywhere">
          Copy of {snapshot.retrieved}: {snapshot.file},{" "}
          {count.format(snapshot.bytes)} bytes, SHA-256 {snapshot.sha256}.
        </p>
      )}
      {info.problems.length > 0 && (
        <>
          <h4 className="font-medium">Known problems</h4>
          <ul className="list-disc space-y-1 pl-5">
            {info.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </>
      )}
      {info.url !== "" && (
        <p>
          <OutLink href={info.url}>Open the source</OutLink>
        </p>
      )}
    </li>
  );
}

/** The number columns of the coverage table: the count of offices, then one column for each step of the trail. */
const COVERAGE_COLUMNS = [
  { key: "offices", title: "Offices" },
  { key: "assigned", title: "Assigned" },
  { key: "released", title: "Released" },
  { key: "spent", title: "Spent" },
  { key: "awards", title: "Who got it" },
  { key: "projects", title: "What it built" },
] as const satisfies ReadonlyArray<{
  key: Exclude<keyof CoverageRow, "kind">;
  title: string;
}>;

/** How many offices of each kind have each step of the trail. */
function Coverage() {
  const coverage = useResource("coverage", loadCoverage);
  if (coverage.status === "loading") return <Loading />;
  if (coverage.status === "error") {
    return <ErrorNote message={coverage.message} />;
  }
  return (
    <div className="card overflow-x-auto p-4">
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left text-muted">
          The count of offices of each kind, and how many of them have each step
          of the trail in the records.
        </caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Kind of office
            </th>
            {COVERAGE_COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="py-2 pl-3 text-right font-semibold"
              >
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {coverage.data.map((row) => (
            <tr key={row.kind} className="border-b border-line">
              <th scope="row" className="py-2 pr-3 font-medium">
                {OFFICE_KINDS[row.kind]}
              </th>
              {COVERAGE_COLUMNS.map((column) => (
                <td key={column.key} className="py-2 pl-3 text-right">
                  {count.format(row[column.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What the cleaning rules changed in the awards. */
function Cleaning() {
  const cleaning = useResource("cleaning", loadCleaning);
  if (cleaning.status === "loading") return <Loading />;
  if (cleaning.status === "error") {
    return <ErrorNote message={cleaning.message} />;
  }
  const { read, kept, withheld, rules } = cleaning.data;
  return (
    <>
      <p className="max-w-3xl text-sm">
        The build read {count.format(read)} awards and kept {count.format(kept)}
        . It withholds the contractor name of {count.format(withheld)} awards,
        because the name reads like the name of a person.
      </p>
      <ul className="card divide-y divide-line px-4 py-1 text-sm">
        {rules.map((rule) => (
          <li
            key={rule.rule}
            className="flex flex-wrap items-baseline justify-between gap-x-4 py-2"
          >
            <span className="min-w-0">{rule.description}</span>
            <span className="shrink-0 font-medium">
              {count.format(rule.awards)} awards
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The page that names every source, its licence, its credit and its known problems. */
export function SourcesScreen({ meta }: { meta: BuildMeta }) {
  return (
    <>
      <Answer
        question="Where do the records come from?"
        sentences={[
          "Every record comes from a public file of the Philippine government that the volunteers of BetterGov.ph collected, cleaned and published.",
          `The site was built from these files on ${meta.built}.`,
        ]}
      />

      <Section title="Credits">
        <p className="max-w-3xl text-sm">
          This project stands on the work of BetterGov.ph and of the volunteers
          who publish its datasets. It is not a part of BetterGov.ph, and it
          speaks for no one there.{" "}
          <OutLink href="https://bettergov.ph">Open BetterGov.ph</OutLink>
        </p>
        <p className="max-w-3xl text-sm">
          The project is not for profit. Its code and the definition of every
          rule are public. <OutLink href={REPO_URL}>Open the code</OutLink>
        </p>
      </Section>

      <Section title="The sources">
        <ul className="grid items-start gap-4 lg:grid-cols-2">
          {ORDER.map((info) => (
            <SourceCard key={info.id} info={info} meta={meta} />
          ))}
        </ul>
      </Section>

      <Section title="What the records cover">
        <Coverage />
      </Section>

      <Section title="What the build changed">
        <Cleaning />
      </Section>

      <Section title="What the site does not do">
        <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm">
          <li>
            It names no natural person, and it has no page about a person.
          </li>
          <li>
            No language model writes a sentence about a company. Each sentence
            is a record or a fixed template filled from a record.
          </li>
          <li>
            A pattern is not a finding. Each pattern shows its rule, its records
            and an ordinary reason for it.
          </li>
          <li>
            It takes no data from the COMPASS map of the audit commission. It
            only links to it.
          </li>
        </ul>
      </Section>
    </>
  );
}
