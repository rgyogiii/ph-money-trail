/** How a screen shows a fact with its source, and a value that no source states. */
import {
  type Fact,
  isUnknown,
  type Known,
  type SourceId,
  type Unknown,
} from "@ph-money-trail/pipeline/model/evidence";
import {
  formatPesos,
  formatPesosExact,
} from "@ph-money-trail/pipeline/model/format";
import { type Link } from "@ph-money-trail/pipeline/model/records";
import { SOURCES } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { hrefOf } from "../lib/route";
import { ended, formatDay } from "../lib/words";
import { OutLink, TextLink } from "./links";

/** Where a fact comes from: one click opens the source, the day of retrieval, the place in the source and the method. */
export function SourceNote({
  source,
  date,
  locator = null,
  method = null,
  link = null,
  open = false,
}: {
  source: SourceId;
  /** The day the build downloaded the source. */
  date: string;
  /** The place in the source, for example a page. */
  locator?: string | null;
  /** How the build computed the value, when it did. */
  method?: string | null;
  /** How the build linked two records, when the fact rests on a link. */
  link?: Link | null;
  /** Shows the source at first, for a fact that the visitor already asked about. */
  open?: boolean;
}) {
  const info = SOURCES[source];
  return (
    <details className="text-sm" open={open}>
      <summary className="font-medium text-accent underline">Source</summary>
      <div className="mt-2 space-y-1 rounded-2xl bg-panel p-3 text-muted">
        <p>
          <span className="font-medium text-ink">{info.name}.</span>{" "}
          {info.origin}. Published by {info.publisher}.
        </p>
        {date !== "" && <p>Retrieved on {formatDay(date)}.</p>}
        {/* A place that is a definition is a sentence with its own period. */}
        {locator != null && <p>{ended(locator)}</p>}
        {method != null && <p>How it was computed: {method}.</p>}
        {link != null && (
          <p>
            How the records were linked: {link.method}. Score{" "}
            {link.score.toFixed(2)} of 1.
          </p>
        )}
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {info.url !== "" && (
            <OutLink href={info.url}>Open the source</OutLink>
          )}
          <TextLink href={hrefOf({ view: "sources" })}>
            Known problems of this source
          </TextLink>
        </p>
      </div>
    </details>
  );
}

/**
 * A value that no source states. It looks the same on every screen: a question mark, the missing fact, the reason
 * and where to get it.
 */
export function UnknownNote({
  label,
  unknown,
}: {
  /** The missing fact, in a few words. */
  label: string;
  /** The reason and where to get the value. */
  unknown: Pick<Unknown, "reason" | "whereToGet">;
}) {
  return (
    <div
      className="card flex gap-3 border-dashed p-4 text-sm text-muted"
      data-testid="unknown"
    >
      <span aria-hidden="true" className="text-xl font-semibold leading-none">
        ?
      </span>
      <div className="space-y-1">
        <p className="font-semibold">Unknown: {label}</p>
        <p>{unknown.reason}</p>
        <p>Where to get it: {unknown.whereToGet}</p>
      </div>
    </div>
  );
}

/** An amount in plain words, with the exact figure and the source. */
export function AmountFact({ fact }: { fact: Fact<number> }) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-3xl font-semibold">{formatPesos(fact.value)}</p>
        <p className="text-sm text-muted wrap-anywhere">
          Exact figure: {formatPesosExact(fact.value)}
        </p>
      </div>
      <SourceNote
        source={fact.source}
        date={fact.date}
        locator={fact.locator}
        method={fact.method}
        open
      />
    </div>
  );
}

/** An amount, or the unknown note when no source states it. */
export function KnownAmount({
  label,
  amount,
}: {
  /** What the amount is, for the unknown note. */
  label: string;
  amount: Known<number>;
}) {
  if (isUnknown(amount)) return <UnknownNote label={label} unknown={amount} />;
  return <AmountFact fact={amount} />;
}

/** The card with the details of a record: rows of `Detail`. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="card divide-y divide-line px-4 py-1">{children}</dl>;
}

/** A row of label and value, for the details of a record. */
export function Detail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2 text-sm sm:grid-cols-[12rem_1fr]">
      <dt className="font-medium text-muted">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  );
}

/** The words for a value that a record leaves empty. */
export function NotStated({ by }: { by: string }) {
  return <span className="text-muted">? Not stated by {by}</span>;
}
