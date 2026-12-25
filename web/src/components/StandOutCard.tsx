import { type ReactNode } from "react";

/** A card with one finding: the finding as its title, a text that puts it in context, then its chart. */
export function StandOutCard({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  /** The chart or the list, and what stands below it. */
  children: ReactNode;
}) {
  return (
    // The rows of neighbours share their heights, so the charts stand on one line under titles of any length.
    <div className="card row-span-3 grid min-w-0 grid-rows-subgrid gap-y-3 p-4 sm:p-5">
      <h3 className="text-lg font-semibold wrap-anywhere">{title}</h3>
      <p className="text-sm text-muted">{text}</p>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  );
}
