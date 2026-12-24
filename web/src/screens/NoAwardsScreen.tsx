import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import { Answer, ErrorNote, Loading, RecordList } from "../components/ui";
import { loadNoAwards } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { noAwardsAnswer } from "../lib/sentences";

/** The budget agencies with no award on PhilGEPS that the build could match. */
export function NoAwardsScreen() {
  const rows = useResource("no-awards", loadNoAwards);
  if (rows.status === "loading") return <Loading />;
  if (rows.status === "error") return <ErrorNote message={rows.message} />;
  return (
    <>
      <Answer
        question="Which agencies have a budget and no award on PhilGEPS?"
        sentences={noAwardsAnswer(rows.data.length)}
      />
      <RecordList
        empty="Every agency of the budget has an award."
        rows={rows.data.map((row) => ({
          key: row.id,
          href: hrefOf({ view: "office", id: `a-${row.id}`, year: null }),
          name: row.name,
          note: `${row.departmentName} · ${
            row.matched
              ? "An office on PhilGEPS matches it, with no dated award"
              : "No office name on PhilGEPS matches it"
          }`,
          value:
            row.budgetLaw == null
              ? "? Budget unknown"
              : formatPesos(row.budgetLaw),
        }))}
      />
    </>
  );
}
