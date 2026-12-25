import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  type AgencyBudget,
  type CacheStore,
  createBetterGovClient,
  type SourceAnswer,
} from "@ph-money-trail/pipeline/sources/bettergov";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { countOf } from "../lib/words";
import { SourceNote } from "./facts";
import { OutLink } from "./links";
import { Button, RecordList } from "./ui";

/** The words of a button while the page waits for an answer. */
const ASKING = "Asking the Budget API…";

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

/** The programmes of a good answer, and where they come from. */
function Programs({
  budget,
  year,
  fetched,
}: {
  budget: AgencyBudget;
  year: number;
  /** The day of the answer. */
  fetched: string;
}) {
  const { programs, programCount } = budget;
  return (
    <>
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
      <SourceNote source="budget-api" date={fetched} />
    </>
  );
}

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
  const box = useRef<HTMLDivElement>(null);

  async function load() {
    setLoading(true);
    const next = await client.agencyBudget(agencyId, year);
    // The answer must be on the page before its box can take the focus.
    flushSync(() => {
      setAnswer(next);
      setLoading(false);
    });
    // The pressed button is gone or was disabled. A visitor who went on to another control keeps that focus.
    if (document.activeElement === document.body) box.current?.focus();
  }

  if (answer == null) {
    return (
      <Button onClick={load} disabled={loading}>
        {loading ? ASKING : `Show the budget lines of ${year}`}
      </Button>
    );
  }
  return (
    <div ref={box} tabIndex={-1} className="space-y-2 outline-none">
      {answer.ok ? (
        <Programs budget={answer.data} year={year} fetched={answer.fetched} />
      ) : (
        <>
          <p
            className="card border-dashed p-4 text-sm text-muted"
            role="status"
          >
            {answer.message}: the Budget API of BetterGov.ph.{" "}
            <OutLink href={answer.link}>Open its site</OutLink>
          </p>
          <Button onClick={load} disabled={loading}>
            {loading ? ASKING : "Ask again"}
          </Button>
        </>
      )}
    </div>
  );
}
