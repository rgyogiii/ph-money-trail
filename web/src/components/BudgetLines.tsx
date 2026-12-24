import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  type AgencyBudget,
  type CacheStore,
  createBetterGovClient,
  type SourceAnswer,
} from "@ph-money-trail/pipeline/sources/bettergov";
import { useState } from "react";
import { countOf } from "../lib/words";
import { SourceNote } from "./facts";
import { Button, OutLink, RecordList } from "./ui";

/** The browser's storage, or none when the browser refuses access to it. */
function browserCache(): CacheStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// One client for the page. Every call to a BetterGov.ph service goes through it.
const client = createBetterGovClient({
  fetch: (input, init) => window.fetch(input, init),
  cache: browserCache(),
  now: () => new Date(),
});

/**
 * The largest budget lines of an agency for one year, from the Budget API of BetterGov.ph.
 * The page asks the API only when the visitor presses the button, because volunteers run the service.
 */
export function BudgetLines({
  agencyId,
  year,
}: {
  /** The agency's id in the Budget API, for example `07-001`. */
  agencyId: string;
  /** The year of the budget. */
  year: number;
}) {
  const [answer, setAnswer] = useState<SourceAnswer<AgencyBudget> | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setAnswer(await client.agencyBudget(agencyId, year));
    setLoading(false);
  }

  if (answer == null) {
    return (
      <Button onClick={load} disabled={loading}>
        {loading
          ? "Asking the Budget API…"
          : `Show the budget lines of ${year}`}
      </Button>
    );
  }
  if (!answer.ok) {
    return (
      <p
        className="rounded-xl border border-dashed border-line p-3 text-sm text-muted"
        role="status"
      >
        {answer.message}: the Budget API of BetterGov.ph.{" "}
        <OutLink href={answer.link}>Open its site</OutLink>
      </p>
    );
  }
  const { programs, programCount } = answer.data;
  return (
    <div className="space-y-2">
      <RecordList
        empty={`The Budget API lists no programme for ${year}.`}
        rows={programs.map((program, index) => ({
          key: `${index}:${program.name}`,
          href: null,
          name: program.name,
          value: formatPesos(program.amount),
        }))}
      />
      {programCount > programs.length && (
        <p className="text-sm text-muted">
          The list shows the {programs.length} largest of{" "}
          {countOf(programCount, "programme")}.
        </p>
      )}
      <SourceNote source="budget-api" date={answer.fetched} />
    </div>
  );
}
