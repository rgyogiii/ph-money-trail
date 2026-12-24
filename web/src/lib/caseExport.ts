/** The export of a case file: one Markdown text that names the source of every fact. */
import { type SourceId } from "@ph-money-trail/pipeline/model/evidence";
import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import {
  INDEPENDENCE_NOTICE,
  SOURCES,
} from "@ph-money-trail/pipeline/model/sources";
import { type CaseFact, type CaseFile, CONFIDENCE } from "./cases";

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

function sourceLine(id: SourceId, meta: BuildMeta): string {
  const info = SOURCES[id];
  let line = `- ${info.name}: ${info.origin}. Published by ${info.publisher}. Licence: ${info.licence}. ${info.url}`;
  const snapshot = meta.sources[id];
  if (snapshot != null) {
    line += ` File ${snapshot.file}, retrieved ${snapshot.retrieved}, SHA-256 ${snapshot.sha256}.`;
  }
  return line;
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

  const used: Array<SourceId> = [];
  const facts: Array<string> = [];
  for (let i = 0, len = file.facts.length; i < len; i++) {
    const fact = file.facts[i];
    if (fact == null) continue;
    facts.push(factLine(fact));
    if (!used.includes(fact.source)) used.push(fact.source);
  }
  section("What the records say", facts);

  const cautions: Array<string> = [];
  for (let i = 0, len = file.cautions.length; i < len; i++) {
    cautions.push(`- ${file.cautions[i]}`);
  }
  section("Why this may be normal", cautions);

  const questions: Array<string> = [];
  for (let i = 0, len = file.questions.length; i < len; i++) {
    const question = file.questions[i];
    if (question == null) continue;
    let line = `- ${plain(question.text)} ${plain(question.reason)} Where to get it: ${plain(question.whereToGet)}`;
    if (question.answer != null) line += ` Your answer: ${question.answer}`;
    questions.push(line);
  }
  section("Open questions", questions);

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
  for (let i = 0, len = used.length; i < len; i++) {
    const id = used[i];
    if (id != null) sources.push(sourceLine(id, meta));
  }
  if (additions.length > 0) sources.push(PERSON_LINE);
  // The heading stays even with no line under it, so a reader sees that the export named its sources.
  lines.push("", "## Sources");
  if (sources.length > 0) lines.push("", ...sources);
  return `${lines.join("\n")}\n`;
}
