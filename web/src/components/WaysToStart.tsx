import { hrefOf } from "../lib/route";
import { TextLink } from "./links";
import { ButtonLink } from "./ui";

/** The kinds of record that a visitor can start from. */
const KINDS = [
  { title: "Offices", href: hrefOf({ view: "find", kind: "office" }) },
  { title: "Places", href: hrefOf({ view: "places" }) },
  { title: "Contractors", href: hrefOf({ view: "find", kind: "contractor" }) },
  { title: "Projects", href: hrefOf({ view: "projects" }) },
] as const;

/** The row of links at the top of the start page: the four kinds of record, then the guide for a new visitor. */
export function WaysToStart() {
  return (
    <nav
      aria-label="Ways to start"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm"
    >
      {/* The four links do not fit on one line of a phone, so they stand in pairs there. */}
      <div className="grid w-full grid-cols-2 gap-2 text-center sm:flex sm:w-auto">
        {KINDS.map(({ title, href }) => (
          <ButtonLink key={href} href={href}>
            {title}
          </ButtonLink>
        ))}
      </div>
      <TextLink href={hrefOf({ view: "guide" })}>
        New here? How to follow the money
      </TextLink>
    </nav>
  );
}
