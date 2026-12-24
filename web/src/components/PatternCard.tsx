import {
  describeFlag,
  FLAG_RULES,
} from "@ph-money-trail/pipeline/flags/definitions";
import { type FlagRecord } from "@ph-money-trail/pipeline/model/records";
import { PATTERN_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { flagSource } from "../lib/cases";
import { hrefOf } from "../lib/route";
import { countOf } from "../lib/words";
import { SourceNote } from "./facts";
import { Tag, TextLink } from "./ui";

/**
 * One pattern that a rule found. It reads in a fixed order: the pattern in one sentence, why it may be normal,
 * then the records. A pattern is not a finding, so the card uses the review colour and never red.
 */
export function PatternCard({
  flag,
  retrieved,
  action,
}: {
  /** The pattern. */
  flag: FlagRecord;
  /** The day the build downloaded each source, by source id. */
  retrieved: Readonly<Record<string, string>>;
  /** The main action of the card: the button that opens a case. */
  action: ReactNode;
}) {
  const rule = FLAG_RULES[flag.rule];
  const source = flagSource(flag.rule);
  return (
    <article
      className="space-y-3 rounded-2xl border border-review bg-review-tint p-4"
      data-testid="pattern"
    >
      <p className="flex flex-wrap items-center gap-2">
        <Tag tone="review">Pattern</Tag>
        <span className="text-sm font-semibold">{rule.title}</span>
      </p>
      <p className="font-medium wrap-anywhere">{describeFlag(flag)}</p>
      <div className="space-y-1 text-sm">
        <h3 className="font-semibold">Why this may be normal</h3>
        <ul className="list-disc space-y-1 pl-5">
          {rule.innocent.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <p className="font-semibold">{PATTERN_NOTICE}</p>
      </div>
      <details className="text-sm">
        <summary className="font-medium text-accent underline">
          The {countOf(flag.recordCount, "record")} the rule used
        </summary>
        <div className="mt-2 space-y-2 rounded-xl bg-surface p-3">
          <p className="wrap-anywhere">
            {flag.records.join(", ")}
            {flag.recordCount > flag.records.length && ", and more"}
          </p>
          <p className="text-muted">How the rule works: {rule.definition}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <TextLink
              href={hrefOf({
                view: "office",
                id: flag.officeId,
                year: flag.year,
              })}
            >
              {flag.officeName}
            </TextLink>
            {flag.contractorId != null && flag.contractorName != null && (
              <TextLink
                href={hrefOf({ view: "contractor", id: flag.contractorId })}
              >
                {flag.contractorName}
              </TextLink>
            )}
          </p>
        </div>
      </details>
      <SourceNote
        source={source}
        date={retrieved[source] ?? ""}
        method={`Rule "${rule.title}"`}
      />
      <div>{action}</div>
    </article>
  );
}
