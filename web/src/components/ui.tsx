/** The small parts that the screens share. Every colour, font and radius comes from the theme. */
import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { hrefOf } from "../lib/route";
import { AnswerText, Question } from "./Question";

// Each kind has a border, so a button is as high as a dropdown beside it.
const BUTTON_BASE =
  "inline-block rounded-xl border px-4 py-2 text-sm font-medium disabled:opacity-40";

const BUTTON_STYLES = {
  // The focus ring takes the text colour, and snow does not show on a light page.
  primary:
    "border-transparent bg-cobalt text-snow hover:bg-cobalt/90 focus-visible:outline-accent",
  secondary: "border-line bg-card text-ink hover:bg-panel",
} as const;

/** The look of a button. A screen has one primary button at most: its main action. */
export type ButtonVariant = keyof typeof BUTTON_STYLES;

/** A button. It does not submit a form unless `type` says so. */
export function Button({
  variant = "secondary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      {...props}
      className={`${BUTTON_BASE} ${BUTTON_STYLES[variant]}`}
    />
  );
}

/** A button that picks one record among several. The picked one has a border in the accent colour. */
export function SelectButton({
  selected,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  const look = selected ? "border-accent" : "border-transparent";
  return (
    <button
      type="button"
      {...props}
      aria-pressed={selected}
      // A column keeps the content at the top when a taller neighbour stretches the button.
      className={`flex h-full w-full flex-col rounded-xl border p-3 text-left hover:bg-panel ${look}`}
    />
  );
}

/** A link that looks like a button, for an action that opens another screen. */
export function ButtonLink({
  variant = "secondary",
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant }) {
  return (
    <a {...props} className={`${BUTTON_BASE} ${BUTTON_STYLES[variant]}`}>
      {children}
    </a>
  );
}

/** A link inside text. */
export function TextLink({
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...props} className="font-medium text-accent underline">
      {children}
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
      className="font-medium text-accent underline"
    >
      {children}
    </a>
  );
}

/**
 * The top of a screen: the one question the screen answers, then the answer in one or two sentences.
 * The details follow below it. A record page has key figures too, so it uses `RecordHead`.
 */
export function Answer({
  question,
  about,
  sentences,
}: {
  /** The question, which is the title of the screen. */
  question: string;
  /** The record the question is about, when the screen is about one. */
  about?: string | null;
  /** The answer, from fixed templates. */
  sentences: ReadonlyArray<string>;
}) {
  return (
    // The page is wide, and a line of text is easier to read when it is short.
    <header className="max-w-3xl space-y-3 text-lg">
      <Question about={about} question={question} />
      <AnswerText sentences={sentences} />
    </header>
  );
}

/** A titled part of a screen. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** A word in a small box. The word names the state, so the colour is never the only sign. */
export function Tag({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "review";
  children: ReactNode;
}) {
  let colours = "border-line bg-card";
  // The status colour is the border: as text on its tint it is under 4.5:1.
  if (tone === "review") colours = "border-review bg-review-tint";
  return (
    <span
      className={`inline-block rounded-lg border px-1.5 py-0.5 text-xs font-semibold text-ink ${colours}`}
    >
      {children}
    </span>
  );
}

/** The words while a screen loads its data. */
export function Loading() {
  return (
    <p className="text-muted" role="status">
      Loading the records…
    </p>
  );
}

/** An error of the application itself. Only this note uses the red colour. */
export function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-stop bg-stop-tint p-3 text-sm text-ink"
    >
      {message}
    </p>
  );
}

/** The words when an address names a record that the data does not hold. */
export function Missing({ what }: { what: string }) {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">No {what} has this address</h1>
      <p className="text-muted">
        The record may have a new address after a new build of the data.
      </p>
      <ButtonLink href={hrefOf({ view: "start", query: "" })}>
        Go to the start
      </ButtonLink>
    </div>
  );
}

/** A list of links to records, each with a value on the right. It is a card, or plain rows inside another card. */
export function RecordList({
  rows,
  empty,
  inCard = false,
}: {
  /** The rows, in their order. */
  rows: ReadonlyArray<{
    /** A stable key. */
    key: string;
    /** The address of the record, or `null` for a row with no page. */
    href: string | null;
    /** The name of the record. */
    name: string;
    /** A second line under the name. */
    note?: string | null;
    /** The value on the right. */
    value?: string | null;
  }>;
  /** The words when the list has no rows. */
  empty: string;
  /** Whether the list stands inside a card already. */
  inCard?: boolean;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  const box = inCard ? "border-y border-line" : "card px-4 py-1";
  return (
    <ul className={`divide-y divide-line ${box}`}>
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-sm"
        >
          <div className="min-w-0 wrap-anywhere">
            {row.href == null ? (
              <span className="font-medium">{row.name}</span>
            ) : (
              <TextLink href={row.href}>{row.name}</TextLink>
            )}
            {row.note != null && <p className="text-muted">{row.note}</p>}
          </div>
          {row.value != null && (
            <span className="shrink-0 font-medium">{row.value}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
