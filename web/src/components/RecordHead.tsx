import { type ReactNode } from "react";
import { type KeyFigure } from "../lib/keyFigures";
import { TextButton, TextLink } from "./links";
import { AnswerText, Question } from "./Question";
import { showTab } from "./Tabs";

function FigureLink({ link }: { link: NonNullable<KeyFigure["link"]> }) {
  if ("href" in link) return <TextLink href={link.href}>{link.title}</TextLink>;
  return (
    <TextButton onClick={() => showTab(link.tab)}>{link.title}</TextButton>
  );
}

function Figure({ figure }: { figure: KeyFigure }) {
  const { label, value, note, link } = figure;
  return (
    // On a phone the figures stand in pairs, and the last one of an odd count takes the whole row.
    <li className="card min-w-0 p-3 last:odd:col-span-2 sm:p-4 sm:last:odd:col-span-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <p className="font-medium text-muted">{label}</p>
        {link != null && <FigureLink link={link} />}
      </div>
      <p className="text-xl font-semibold sm:text-2xl lg:text-3xl">{value}</p>
      {note != null && (
        <p className="text-sm text-muted wrap-anywhere">{note}</p>
      )}
    </li>
  );
}

/** The top of a page about money: the question, the key figures at a glance, then the answer in words. */
export function RecordHead({
  about = null,
  question,
  figures,
  sentences,
  action,
  links = null,
}: {
  /** The record the question is about, or `null`. */
  about?: string | null;
  question: string;
  /** Three or four figures. */
  figures: ReadonlyArray<KeyFigure>;
  /** The answer, from fixed templates. */
  sentences: ReadonlyArray<string>;
  /** The year picker and the main action of the page. */
  action: ReactNode;
  /** A row of links between the question and the figures. */
  links?: ReactNode;
}) {
  const columns = figures.length === 3 ? "sm:grid-cols-3" : "lg:grid-cols-4";
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <header className="max-w-3xl space-y-3">
          <Question about={about} question={question} />
        </header>
        {action}
      </div>
      {links}
      <ul
        aria-label="Key figures"
        className={`grid grid-cols-2 gap-3 sm:gap-4 ${columns}`}
      >
        {figures.map((figure) => (
          <Figure key={figure.label} figure={figure} />
        ))}
      </ul>
      <div className="max-w-4xl">
        <AnswerText sentences={sentences} />
      </div>
    </div>
  );
}
