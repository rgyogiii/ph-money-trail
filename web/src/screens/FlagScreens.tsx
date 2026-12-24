import { FLAG_RULES } from "@ph-money-trail/pipeline/flags/definitions";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  FLAG_RULE_IDS,
  type FlagRecord,
  type FlagRuleId,
} from "@ph-money-trail/pipeline/model/records";
import { PATTERN_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { useMemo, useState } from "react";
import { caseContext, openCase, retrievedOf } from "../caseActions";
import { PatternCard } from "../components/PatternCard";
import { Picker } from "../components/Picker";
import {
  Answer,
  Button,
  ErrorNote,
  Loading,
  RecordList,
  Tag,
  TextLink,
} from "../components/ui";
import { loadFlagIndex, loadFlags, loadNoAwards } from "../data/load";
import { useResource } from "../hooks";
import { caseFromFlag } from "../lib/caseBuilders";
import { hrefOf } from "../lib/route";
import { flagsAnswer, noAwardsAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

/** How many patterns the list shows before "Show more". */
const FIRST_FLAGS = 20;

const ALL_YEARS = "all";

/** The eight rules, each with what it looks for and how many patterns it found. */
function RuleList() {
  const index = useResource("flag-index", loadFlagIndex);
  if (index.status === "loading") return <Loading />;
  if (index.status === "error") return <ErrorNote message={index.message} />;
  const totals = new Map<string, number>();
  let all = 0;
  for (let i = 0, len = index.data.length; i < len; i++) {
    const row = index.data[i];
    if (row == null) continue;
    totals.set(row.rule, row.total);
    all += row.total;
  }
  return (
    <>
      <Answer
        question="Which patterns do the rules look for?"
        sentences={[
          `Eight rules read the records, and they found ${countOf(all, "pattern")}. A pattern is something to look at, not a finding: ${PATTERN_NOTICE}`,
        ]}
      />
      <ul className="space-y-3">
        {FLAG_RULE_IDS.map((id) => {
          const rule = FLAG_RULES[id];
          return (
            <li
              key={id}
              className="space-y-2 rounded-2xl border border-line p-4"
            >
              <p className="flex flex-wrap items-center gap-2">
                <Tag tone="review">Pattern</Tag>
                {rule.enabled ? (
                  <TextLink href={hrefOf({ view: "flags", rule: id })}>
                    {rule.title}
                  </TextLink>
                ) : (
                  <span className="font-medium">{rule.title}</span>
                )}
              </p>
              <p className="text-sm">{rule.definition}</p>
              <p className="text-sm font-medium">
                {rule.enabled
                  ? `Found ${countOf(totals.get(id) ?? 0, "time")}.`
                  : `Switched off. ${rule.disabledReason ?? ""}`}
              </p>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The rules that are switched on, as the options of the rule filter. */
const RULE_OPTIONS = FLAG_RULE_IDS.filter((id) => FLAG_RULES[id].enabled).map(
  (id) => ({ id, title: FLAG_RULES[id].title }),
);

/** The years that the patterns carry, newest first, after the option for every year. */
function yearOptionsOf(
  flags: ReadonlyArray<FlagRecord>,
): Array<{ id: string; title: string }> {
  const years = new Set<number>();
  for (let i = 0, len = flags.length; i < len; i++) {
    const year = flags[i]?.year;
    if (year != null) years.add(year);
  }
  const options = [{ id: ALL_YEARS, title: "Every year" }];
  for (const year of [...years].sort((left, right) => right - left)) {
    options.push({ id: String(year), title: String(year) });
  }
  return options;
}

/** The two filters of the list: the rule, which is in the address, and the year. */
function FlagFilters({
  rule,
  year,
  flags,
  onYear,
}: {
  rule: FlagRuleId;
  /** The chosen year as text, or the id of the option for every year. */
  year: string;
  flags: ReadonlyArray<FlagRecord>;
  onYear(year: string): void;
}) {
  const yearOptions = useMemo(() => yearOptionsOf(flags), [flags]);
  function chooseRule(id: string) {
    const next = FLAG_RULE_IDS.find((item) => item === id);
    if (next == null) return;
    window.location.hash = hrefOf({ view: "flags", rule: next });
  }
  return (
    <div className="flex flex-wrap gap-3">
      <Picker
        label="Rule"
        value={rule}
        options={RULE_OPTIONS}
        onChange={chooseRule}
      />
      <Picker
        label="Year"
        value={year}
        options={yearOptions}
        onChange={onYear}
      />
    </div>
  );
}

/** The patterns of one rule, strongest first, with a filter by year. */
function RuleFlags({ rule, meta }: { rule: FlagRuleId; meta: BuildMeta }) {
  const [year, setYear] = useState<string>(ALL_YEARS);
  const [limit, setLimit] = useState(FIRST_FLAGS);
  const list = useResource(`flags:${rule}`, () => loadFlags(rule));
  const retrieved = useMemo(() => retrievedOf(meta), [meta]);
  const info = FLAG_RULES[rule];

  if (list.status === "loading") return <Loading />;
  if (list.status === "error") return <ErrorNote message={list.message} />;
  const chosen = list.data.flags.filter(
    (flag) => year === ALL_YEARS || String(flag.year) === year,
  );
  // With a year chosen, the count is of the loaded patterns of that year.
  const total = year === ALL_YEARS ? list.data.total : chosen.length;
  const shown = chosen.slice(0, limit);
  return (
    <>
      <Answer
        about={info.title}
        question="Which patterns did this rule find?"
        sentences={[
          flagsAnswer(total, Math.min(chosen.length, total)),
          PATTERN_NOTICE,
        ]}
      />
      <p className="text-sm">How the rule works: {info.definition}</p>
      <FlagFilters
        rule={rule}
        year={year}
        flags={list.data.flags}
        onYear={(value) => {
          setYear(value);
          setLimit(FIRST_FLAGS);
        }}
      />
      {shown.map((flag) => (
        <PatternCard
          key={flag.id}
          flag={flag}
          retrieved={retrieved}
          action={
            <Button
              onClick={() => openCase(caseFromFlag(flag, caseContext(meta)))}
            >
              Open a case
            </Button>
          }
        />
      ))}
      {chosen.length > shown.length && (
        <Button onClick={() => setLimit(limit + 50)}>Show more patterns</Button>
      )}
    </>
  );
}

/** The list of patterns: the rules first, then the patterns of one rule. */
export function FlagsScreen({
  rule,
  meta,
}: {
  /** The rule of the address, or `null` for the list of rules. */
  rule: FlagRuleId | null;
  /** The facts about the build. */
  meta: BuildMeta;
}) {
  if (rule == null) return <RuleList />;
  return <RuleFlags key={rule} rule={rule} meta={meta} />;
}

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
