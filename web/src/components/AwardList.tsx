import { UNKNOWN_REASONS } from "@ph-money-trail/pipeline/model/evidence";
import { formatPesosExact } from "@ph-money-trail/pipeline/model/format";
import { type AwardRow } from "@ph-money-trail/pipeline/model/records";
import { useShowMore } from "../hooks";
import { pesosOrUnknown } from "../lib/keyFigures";
import { hrefOf, type RouteOrigin } from "../lib/route";
import { countOf } from "../lib/words";
import { UnknownNote } from "./facts";
import { InlineNameLink } from "./links";
import { Button } from "./ui";

/** How many awards a list shows first, and how many each "Show more" adds. */
const STEPS = { first: 25, more: 100 } as const;

/** An office that gave an award. */
interface AwardOffice {
  id: string;
  name: string;
}

/** The reference and the exact figures of one award, which the list keeps one click away. */
function AwardDetails({ row }: { row: AwardRow }) {
  const [ref, , , , amount, budget, , publishedDate, closingDate, mode] = row;
  return (
    <details className="text-muted">
      <summary className="font-medium text-accent underline">Details</summary>
      <p className="mt-1 wrap-anywhere">
        PhilGEPS award reference {ref}.{" "}
        {amount != null && `Contract amount ${formatPesosExact(amount)}. `}
        {budget != null && `Approved budget ${formatPesosExact(budget)}. `}
        {mode != null && `Mode: ${mode}. `}
        {publishedDate != null && `Notice published ${publishedDate}. `}
        {closingDate != null && `Notice closed ${closingDate}.`}
      </p>
    </details>
  );
}

/** The address of a contractor, with the office page that leads to it when there is one. */
function contractorHref(id: string, origin: RouteOrigin | null): string {
  if (origin == null) return hrefOf({ view: "contractor", id });
  return hrefOf({ view: "contractor", id, from: origin });
}

function AwardItem({
  row,
  from,
  origin,
}: {
  row: AwardRow;
  from: AwardOffice | null;
  origin: RouteOrigin | null;
}) {
  const [, title, contractorId, contractorName, amount, , awardDate] = row;
  return (
    <li className="space-y-1 py-2 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="min-w-0 font-medium wrap-anywhere">
          {title ?? "? No title in the record"}
        </span>
        <span className="shrink-0 font-medium">{pesosOrUnknown(amount)}</span>
      </div>
      <p className="text-muted wrap-anywhere">
        {contractorId != null && contractorName != null ? (
          <InlineNameLink href={contractorHref(contractorId, origin)}>
            {contractorName}
          </InlineNameLink>
        ) : (
          (contractorName ?? "? No contractor in the record")
        )}
        {awardDate != null && ` · ${awardDate}`}
        {from != null && (
          <>
            {" · "}
            <InlineNameLink
              href={hrefOf({ view: "office", id: from.id, year: null })}
            >
              {from.name}
            </InlineNameLink>
          </>
        )}
      </p>
      <AwardDetails row={row} />
    </li>
  );
}

/** A list of awards: title, contractor, amount and date, with the reference and the exact amount one click away. */
export function AwardList({
  rows,
  office = null,
  origin = null,
}: {
  rows: ReadonlyArray<AwardRow>;
  /** For the awards of several offices: the office of each row, by index. */
  office?: ReadonlyArray<AwardOffice> | null;
  /** For the awards on an office page: that office and its year, so a contractor page can lead back to it. */
  origin?: RouteOrigin | null;
}) {
  const { limit, list, showMore } = useShowMore<HTMLUListElement>(STEPS.first);
  if (rows.length === 0) {
    return <p className="text-sm text-muted">No award to show.</p>;
  }
  const shown = rows.slice(0, limit);
  return (
    <div className="space-y-3">
      <ul ref={list} className="card divide-y divide-line px-4 py-1">
        {shown.map((row, index) => (
          <AwardItem
            key={row[0]}
            row={row}
            from={office?.[index] ?? null}
            origin={origin}
          />
        ))}
      </ul>
      {rows.length > shown.length && (
        <Button onClick={() => showMore(limit + STEPS.more)}>
          Show more of the {countOf(rows.length, "award")}
        </Button>
      )}
      <UnknownNote
        label="the number of bidders of each award"
        unknown={UNKNOWN_REASONS.bidders}
      />
    </div>
  );
}
