/** The parts of a card that compares an office with others: the words, and the bars. */
import { type OverviewFile } from "@ph-money-trail/pipeline/model/files";
import { type ShareSpread } from "@ph-money-trail/pipeline/model/shares";
import { type ReactNode, useMemo } from "react";
import { loadOverview } from "../data/load";
import { useResource } from "../hooks";
import { spreadOption } from "../lib/chartOptions";
import { Chart } from "./Chart";
import { StandOutCard } from "./StandOutCard";

/** The bars of a comparison, and what they mean. */
export function SpreadChart({
  spread,
  own,
  label,
  axis,
  nouns,
}: {
  spread: ShareSpread;
  /** The share of this office. */
  own: number;
  label: string;
  /** What the share is, for the axis. */
  axis: string;
  /** The plural of what a bar counts. */
  nouns: string;
}) {
  const option = useMemo(
    () => spreadOption(spread, own, { axis, nouns }),
    [spread, own, axis, nouns],
  );
  return (
    <>
      <Chart label={label} option={option} />
      <p className="text-sm text-muted">
        A higher bar is more {nouns}. The coloured bar holds this office.
      </p>
    </>
  );
}

/** What a card shows of its comparison. */
export interface Comparison {
  /** One or two sentences that name what is typical. */
  text: string;
  chart: ReactNode;
}

/** A card that compares the office. Its title needs only the office, and the rest waits for the overview. */
export function CompareCard({
  title,
  tooFew,
  compare,
}: {
  title: string;
  /** The words when there is too little to compare the office with. */
  tooFew: string;
  compare(file: OverviewFile): Comparison | null;
}) {
  const overview = useResource("overview", loadOverview);
  let comparison: Comparison | null = null;
  let text = tooFew;
  if (overview.status === "loading") text = "Loading the comparison…";
  // The page works without the comparison, so a failed load shows words and no alert.
  if (overview.status === "error") text = "The comparison did not load.";
  if (overview.status === "ready") {
    comparison = compare(overview.data);
    text = comparison?.text ?? tooFew;
  }
  return (
    <StandOutCard title={title} text={text}>
      {comparison?.chart}
    </StandOutCard>
  );
}
