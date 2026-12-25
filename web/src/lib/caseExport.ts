/** The export of a case file: one Markdown text that names the source of every fact. */
import { type SourceId } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  INDEPENDENCE_NOTICE,
  SOURCES,
} from "@ph-money-trail/pipeline/model/sources";
import {
  type CaseFact,
  type CaseFile,
  type CaseQuestion,
  CONFIDENCE,
} from "./cases";

/** The longest slug of a file name. */
const SLUG_LENGTH = 60;

const PERSON_LINE =
  "- Added by you: your own additions, with the source you named for each. The application did not check them.";

/**
 * Names the file of an exported case.
 * @example
 * exportFileName({ title: "Pattern: Several awards just under ₱1 million", ... })
 * // → "case-pattern-several-awards-just-under-1-million.md"
 */
export function exportFileName(file: CaseFile): string {
  const slug = file.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, SLUG_LENGTH)
    // The cut can end on a hyphen.
    .replace(/-$/, "");
  if (slug === "") return "case-file.md";
  return `case-${slug}.md`;
}

const MARKS = /[\\[\]<>`*_]/g;
const LINE_BREAKS = /[\r\n]+/g;

/**
 * Writes a text from the public files as plain text in Markdown. A name or a title in the data can hold a mark,
 * and an unescaped mark could add a link, an image or HTML to the export. The visitor's own words are not escaped.
 * @example
 * plain("Paid [Luntian](http://example.test)") // → "Paid \\[Luntian\\](http://example.test)"
 */
function plain(text: string): string {
  return text.replace(LINE_BREAKS, " ").replace(MARKS, "\\$&");
}

function factLine(fact: CaseFact): string {
  const name = SOURCES[fact.source].name;
  let source = `Source: ${name}.`;
  if (fact.retrieved !== "") {
    source = `Source: ${name}, retrieved ${fact.retrieved}.`;
  }
  if (fact.locator != null) source += ` ${plain(fact.locator)}`;
  return `- ${plain(fact.text)} (${source})`;
}

/** Writes the lines of the questions, apart for those with and without an answer. */
function questionLines(questions: ReadonlyArray<CaseQuestion>): {
  unanswered: ReadonlyArray<string>;
  answered: ReadonlyArray<string>;
} {
  const unanswered: Array<string> = [];
  const answered: Array<string> = [];
  for (let i = 0, len = questions.length; i < len; i++) {
    const question = questions[i];
    if (question == null) continue;
    const line = `- ${plain(question.text)} ${plain(question.reason)} Where to get it: ${plain(question.whereToGet)}`;
    if (question.answer == null) unanswered.push(line);
    else answered.push(`${line} Your answer: ${question.answer}`);
  }
  return { unanswered, answered };
}

/**
 * Writes the line of one source. `days` holds the retrieval day of each of its facts. The build knows only the
 * fingerprint of the file it read last, so a fact of another day gets no fingerprint.
 */
function sourceLine(
  id: SourceId,
  days: ReadonlySet<string>,
  meta: BuildMeta,
): string {
  const info = SOURCES[id];
  const line = `- ${info.name}: ${info.origin}. Published by ${info.publisher}. Licence: ${info.licence}. ${info.url}`;
  const snapshot = meta.sources[id];
  if (snapshot == null) return line;
  if (!days.has(snapshot.retrieved)) {
    return `${line} The facts come from an older copy of the data, so this export has no fingerprint of its file.`;
  }
  const file = `${line} File ${snapshot.file}, retrieved ${snapshot.retrieved}, SHA-256 ${snapshot.sha256}.`;
  if (days.size === 1) return file;
  return `${file} Facts with another date come from an older copy of the data.`;
}

/**
 * Writes a case file as Markdown. Each fact carries its source, and the last section lists every source once with
 * its licence and the fingerprint of the file the build read. A section with nothing in it is left out.
 */
export function exportCase(
  file: CaseFile,
  meta: BuildMeta,
  today: string,
): string {
  const lines: Array<string> = [
    `# ${plain(file.title)}`,
    "",
    INDEPENDENCE_NOTICE,
    "",
    `Case file from PH Money Trail, exported on ${today}. The data was built on ${meta.built}.`,
  ];
  function section(title: string, items: ReadonlyArray<string>) {
    if (items.length === 0) return;
    lines.push("", `## ${title}`, "", ...items);
  }

  // The retrieval days of the facts of each source, in the order of the facts.
  const used = new Map<SourceId, Set<string>>();
  const facts: Array<string> = [];
  for (let i = 0, len = file.facts.length; i < len; i++) {
    const fact = file.facts[i];
    if (fact == null) continue;
    facts.push(factLine(fact));
    const days = used.get(fact.source);
    if (days == null) used.set(fact.source, new Set([fact.retrieved]));
    else days.add(fact.retrieved);
  }
  section("What the records say", facts);

  const cautions: Array<string> = [];
  for (let i = 0, len = file.cautions.length; i < len; i++) {
    cautions.push(`- ${file.cautions[i]}`);
  }
  section("Why this may be normal", cautions);

  const { unanswered, answered } = questionLines(file.questions);
  section("Open questions", unanswered);
  section("Questions you answered", answered);

  const additions: Array<string> = [];
  for (let i = 0, len = file.additions.length; i < len; i++) {
    const addition = file.additions[i];
    if (addition == null) continue;
    additions.push(
      `- ${addition.text} (Source: ${addition.citation}. Confidence: ${CONFIDENCE[addition.confidence]}. Added ${addition.added}.)`,
    );
  }
  section("What you added", additions);

  if (file.notes.trim() !== "") section("Notes", [file.notes]);

  const sources: Array<string> = [];
  for (const [id, days] of used) sources.push(sourceLine(id, days, meta));
  if (additions.length > 0) sources.push(PERSON_LINE);
  // The heading stays even with no line under it, so a reader sees that the export named its sources.
  lines.push("", "## Sources");
  if (sources.length > 0) lines.push("", ...sources);
  return `${lines.join("\n")}\n`;
}
