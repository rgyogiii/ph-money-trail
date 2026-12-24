import { type NoAwardsRow } from "@ph-money-trail/pipeline/model/files";
import { BUDGET_YEARS } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { AmountList } from "../components/AmountList";
import { Answer, ErrorNote, Loading } from "../components/ui";
import { loadNoAwards } from "../data/load";
import { useResource } from "../hooks";
import { type AmountRow } from "../lib/amountRows";
import { hrefOf } from "../lib/route";
import { noAwardsAnswer } from "../lib/sentences";

const SORTS = [
  { id: "amount", title: "Largest amount" },
  { id: "name", title: "Name" },
] as const;

function rowOf(agency: NoAwardsRow): AmountRow {
  const { id, name, departmentName, budgetLaw, matched } = agency;
  const match = matched
    ? "An office on PhilGEPS matches it, with no dated award"
    : "No office name on PhilGEPS matches it";
  return {
    id,
    name,
    href: hrefOf({ view: "office", id, year: null }),
    note: `${departmentName} · ${match}`,
    amount: budgetLaw,
    count: null,
    region: null,
    year: null,
  };
}

/** The budget agencies with no award on PhilGEPS that the build could match. */
export function NoAwardsScreen() {
  const agencies = useResource("no-awards", loadNoAwards);
  const rows = useMemo(
    () => (agencies.status === "ready" ? agencies.data.map(rowOf) : []),
    [agencies],
  );
  if (agencies.status === "loading") return <Loading />;
  if (agencies.status === "error") {
    return <ErrorNote message={agencies.message} />;
  }
  return (
    <>
      <Answer
        question="Which agencies have a budget and no award on PhilGEPS?"
        sentences={noAwardsAnswer(rows.length)}
      />
      <AmountList
        label="Agencies"
        rows={rows}
        noun="agency"
        nouns="agencies"
        sorts={SORTS}
        caption={`The amounts are from the budget law of ${BUDGET_YEARS.last}.`}
        empty="Every agency of the budget has an award."
      />
    </>
  );
}
