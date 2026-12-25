/** The parts that the pages of records share: patterns, links between records and the report link. */
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  type FlagRecord,
  type Link,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { caseContext, openCase, retrievedOf } from "../caseActions";
import { useShowMore } from "../hooks";
import { caseFromFlag } from "../lib/caseBuilders";
import { countOf } from "../lib/words";
import { reportUrl } from "../site";
import { OutLink } from "./links";
import { PatternCard } from "./PatternCard";
import { Button, Section } from "./ui";

/** How many patterns a page shows before "Show all". */
const FIRST_PATTERNS = 3;

/** The patterns of a record. Each card can open a case file. */
export function PatternList({
  flags,
  total,
  meta,
}: {
  /** The patterns that the record carries. */
  flags: ReadonlyArray<FlagRecord>;
  /** The count of all patterns found for the record. */
  total: number;
  meta: BuildMeta;
}) {
  const { limit, list, showMore } = useShowMore<HTMLDivElement>(FIRST_PATTERNS);
  const retrieved = useMemo(() => retrievedOf(meta), [meta]);
  if (flags.length === 0) return null;
  const shown = flags.slice(0, limit);
  return (
    <Section title={`Patterns (${countOf(total, "pattern")})`}>
      <p className="text-sm text-muted">
        A pattern is something a rule found in the records. It is not a finding.
        {total > flags.length &&
          ` This page holds the ${flags.length} newest of them.`}
      </p>
      <div ref={list} className="grid items-start gap-4 lg:grid-cols-2">
        {shown.map((flag) => (
          <PatternCard
            key={flag.id}
            flag={flag}
            retrieved={retrieved}
            action={
              <Button
                onClick={() => openCase(caseFromFlag(flag, caseContext(meta)))}
              >
                Open a case from this pattern
              </Button>
            }
          />
        ))}
      </div>
      {flags.length > shown.length && (
        <Button onClick={() => showMore(flags.length)}>
          Show all {flags.length} patterns
        </Button>
      )}
    </Section>
  );
}

/** How the build linked two records: the method and the score. A link is never shown without them. */
export function LinkNote({ link }: { link: Link }) {
  return (
    <span className="block text-muted">
      Link: {link.method}. Score {link.score.toFixed(2)} of 1.
    </span>
  );
}

/** The link that every record page carries, to report a wrong record. */
export function ReportLink({ kind, id }: { kind: string; id: string }) {
  return (
    <p className="border-t border-line pt-4 text-sm">
      <OutLink href={reportUrl(kind, id)}>
        Report a problem with this record
      </OutLink>
    </p>
  );
}
