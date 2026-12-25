import { usePageTitle } from "../hooks";
import { hrefOf } from "../lib/route";
import { ButtonLink } from "./ui";

/** The words when an address names a record that the data does not hold. */
export function Missing({ what }: { what: string }) {
  const title = `No ${what} has this address`;
  usePageTitle(title);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted">
        The record may have a new address after a new build of the data.
      </p>
      <ButtonLink href={hrefOf({ view: "start", query: "" })}>
        Go to the start
      </ButtonLink>
    </div>
  );
}
