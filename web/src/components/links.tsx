/** The links of the application. Each kind ends with its own icon, so a visitor sees that it is a link and where it goes. */
import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

/** The drawings at the end of a link, in a box of 24 by 24. */
const ICONS = {
  /** Another page of the site. */
  inside: "M5 12h14M13 6l6 6-6 6",
  /** Another site, in a new tab. */
  outside: "M7 17 17 7M8 7h9v9",
  /** A place further down on the same page. */
  below: "M12 5v14M6 13l6 6 6-6",
  /** The page of a named record. */
  record: "m9 6 6 6-6 6",
} as const;

const TEXT_LOOK = "font-medium text-accent underline";

/** The icon after the last word. It always stays on the line of that word. */
function LinkIcon({ kind }: { kind: keyof typeof ICONS }) {
  return (
    // U+2060 is a character with no width that allows no line break before it, so the span sticks to the last word.
    // An icon with no such span would stand on the next line when the words fill their line.
    <span
      aria-hidden="true"
      className="relative pl-[1.2em] whitespace-nowrap before:content-['\2060']"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute top-1/2 right-0 size-[1em] -translate-y-1/2 fill-none stroke-current stroke-2"
      >
        <path d={ICONS[kind]} />
      </svg>
    </span>
  );
}

/** A link inside text, to another page of the site. */
export function TextLink({
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...props} className={TEXT_LOOK}>
      {children}
      <LinkIcon kind="inside" />
    </a>
  );
}

/** A link to a page outside the application. It opens in a new tab and passes no referrer. */
export function OutLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className={TEXT_LOOK}
    >
      {children}
      <LinkIcon kind="outside" />
    </a>
  );
}

/** A button that looks like a link, for a place further down on the same page. */
export function TextButton({
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...props} className={TEXT_LOOK}>
      {children}
      <LinkIcon kind="below" />
    </button>
  );
}

/** The name of a record in a row or a card that also holds other links or buttons, so the link covers only the name. */
export function InlineNameLink({
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...props} className="font-medium text-ink hover:text-accent">
      {children}
      <LinkIcon kind="record" />
    </a>
  );
}

/**
 * The name of a record in a list or a card. The link covers its row, so the row needs the class `relative`.
 * Its focus ring goes around the row and not around the name.
 */
export function NameLink({
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...props}
      className="font-medium outline-none after:absolute after:inset-0 after:rounded-xl hover:text-accent focus-visible:after:outline-2 focus-visible:after:outline-ink"
    >
      {children}
      <LinkIcon kind="record" />
    </a>
  );
}
