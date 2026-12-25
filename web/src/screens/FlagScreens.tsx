import { FLAG_RULES } from "@ph-money-trail/pipeline/flags/definitions";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  FLAG_RULE_IDS,
  type FlagRecord,
  type FlagRuleId,
} from "@ph-money-trail/pipeline/model/records";
import { PATTERN_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { useMemo, useState } from "react";
import { caseContext, openCase, retrievedOf } from "../caseActions";
import { NameLink } from "../components/links";
import { PatternCard } from "../components/PatternCard";
import { Picker } from "../components/Picker";
import { Answer, Button, ErrorNote, Loading, Tag } from "../components/ui";
import { loadFlagIndex, loadFlags } from "../data/load";
import { useResource, useShowMore } from "../hooks";
import { caseFromFlag } from "../lib/caseBuilders";
import { hrefOf } from "../lib/route";
import { flagsAnswer, flagsOfYearAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

/** How many patterns the list shows before "Show more". */
const FIRST_FLAGS = 20;

const ALL_YEARS = "all";

/** The patterns while the list of a rule loads. A constant keeps one object for every render. */
const NO_FLAGS: ReadonlyArray<FlagRecord> = [];

/** The rules that are switched on, as the options of the rule filter. */
const RULE_OPTIONS = FLAG_RULE_IDS.filter((id) => FLAG_RULES[id].enabled).map(
  (id) => ({ id, title: FLAG_RULES[id].title }),
);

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
          `${countOf(RULE_OPTIONS.length, "rule")} read the records, and they found ${countOf(all, "pattern")}. A pattern is something to look at, not a finding: ${PATTERN_NOTICE}`,
        ]}
      />
      <ul className="grid gap-4 lg:grid-cols-2">
        {FLAG_RULE_IDS.map((id) => {
          const rule = FLAG_RULES[id];
          let look = "card space-y-2 p-4";
          let title = <span className="font-medium">{rule.title}</span>;
          if (rule.enabled) {
            look =
              "card relative space-y-2 p-4 focus-within:bg-panel hover:bg-panel";
            title = (
              <NameLink href={hrefOf({ view: "flags", rule: id })}>
                {rule.title}
              </NameLink>
            );
          }
          return (
            <li key={id} className={look}>
              <p className="flex flex-wrap items-center gap-2">
                <Tag tone="review">Pattern</Tag>
                {title}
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

/** Says how many patterns the list has. `total` counts all of them, and the file holds only the strongest of many. */
function answerOf(
  total: number,
  held: number,
  chosen: number,
  year: string,
): string {
  if (year === ALL_YEARS) return flagsAnswer(total, Math.min(held, total));
  // A count by year is a count of the patterns that the file holds.
  if (total > held) return flagsOfYearAnswer(chosen, held, total, year);
  return flagsAnswer(chosen, chosen);
}

/** The cards of the patterns, the first ones at first. */
function FlagCards({
  flags,
  meta,
}: {
  flags: ReadonlyArray<FlagRecord>;
  meta: BuildMeta;
}) {
  const { limit, list, showMore } = useShowMore<HTMLDivElement>(FIRST_FLAGS);
  const retrieved = useMemo(() => retrievedOf(meta), [meta]);
  return (
    <>
      <div ref={list} className="grid items-start gap-4 lg:grid-cols-2">
        {flags.slice(0, limit).map((flag) => (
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
      </div>
      {flags.length > limit && (
        <Button onClick={() => showMore(limit + 50)}>Show more patterns</Button>
      )}
    </>
  );
}

/** The patterns of one rule, strongest first, with a filter by year. The filters stay while another rule loads. */
function RuleFlags({ rule, meta }: { rule: FlagRuleId; meta: BuildMeta }) {
  const [picked, setPicked] = useState({ rule, year: ALL_YEARS });
  // Another rule starts with every year. A `key` would do the same, but it would take the focus from the rule picker.
  if (picked.rule !== rule) setPicked({ rule, year: ALL_YEARS });
  const { year } = picked;
  const list = useResource(`flags:${rule}`, () => loadFlags(rule));
  const info = FLAG_RULES[rule];

  const held = list.status === "ready" ? list.data.flags : NO_FLAGS;
  const chosen = held.filter(
    (flag) => year === ALL_YEARS || String(flag.year) === year,
  );
  const sentences: Array<string> = [PATTERN_NOTICE];
  if (list.status === "ready") {
    sentences.unshift(
      answerOf(list.data.total, held.length, chosen.length, year),
    );
  }
  return (
    <>
      <Answer
        about={info.title}
        question="Which patterns did this rule find?"
        sentences={sentences}
      />
      <p className="max-w-3xl text-sm">How the rule works: {info.definition}</p>
      <FlagFilters
        rule={rule}
        year={year}
        flags={held}
        onYear={(value) => setPicked({ rule, year: value })}
      />
      {list.status === "loading" && <Loading />}
      {list.status === "error" && <ErrorNote message={list.message} />}
      {list.status === "ready" && (
        <FlagCards key={`${rule}:${year}`} flags={chosen} meta={meta} />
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
  // A rule that is switched off has no page of patterns: the list of rules says that it is off.
  if (rule == null || !FLAG_RULES[rule].enabled) return <RuleList />;
  return <RuleFlags rule={rule} meta={meta} />;
}
