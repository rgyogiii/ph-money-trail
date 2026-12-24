/**
 * The case file: what a visitor collects about one record. It holds the facts with their sources, the unknowns as
 * open questions, and the visitor's own additions. A case file stays in the browser's storage on the visitor's
 * device and is never sent anywhere.
 */
import { type SourceId } from "@ph-money-trail/pipeline/model/evidence";
import { type FlagRuleId } from "@ph-money-trail/pipeline/model/records";

/** The key of the browser storage that holds every case file. */
export const STORAGE_KEY = "ph-money-trail.cases.v1";

/** How sure a visitor is of an addition, with the words a screen shows. */
export const CONFIDENCE = {
  confirmed: "Confirmed by a document",
  likely: "Likely, not confirmed",
  unverified: "Not checked",
} as const;

/** The key of one level of confidence. */
export type Confidence = keyof typeof CONFIDENCE;

/** One fact of a case file: a sentence from a fixed template, with its source. */
export interface CaseFact {
  /** The sentence. */
  text: string;
  /** The source that states the fact. */
  source: SourceId;
  /** The day the build downloaded the source, or `""` when unknown. */
  retrieved: string;
  /** The place in the source, or the rule or link behind the fact. */
  locator: string | null;
}

/** One unknown of a case file, as a question the visitor can answer. */
export interface CaseQuestion {
  /** The id inside the case file. */
  id: string;
  /** The question. */
  text: string;
  /** Why the records do not answer it. */
  reason: string;
  /** Where a person can get the answer. */
  whereToGet: string;
  /** The visitor's answer. */
  answer: string | null;
}

/** One addition of the visitor. It needs a citation, so a reader can check it. */
export interface CaseAddition {
  /** The id inside the case file. */
  id: string;
  /** What the visitor found. */
  text: string;
  /** The source the visitor names. */
  citation: string;
  /** How sure the visitor is. */
  confidence: Confidence;
  /** The day of the addition. */
  added: string;
}

/** The record a case file is about. */
export interface CaseSubject {
  /** The kind of record. */
  kind: "office" | "contractor" | "project" | "flag";
  /** The record's id. */
  id: string;
  /** The record's name. */
  name: string;
  /** The address of the record's screen. */
  href: string;
}

/** One case file. */
export interface CaseFile {
  /** The id. */
  id: string;
  /** The title. */
  title: string;
  /** The day it was opened. */
  created: string;
  /** The day of the last change. */
  updated: string;
  /** The record it is about. */
  subject: CaseSubject;
  /** What the records say. */
  facts: Array<CaseFact>;
  /** For a pattern: the notice and the ordinary reasons for it. */
  cautions: Array<string>;
  /** What the records do not say. */
  questions: Array<CaseQuestion>;
  /** What the visitor added. */
  additions: Array<CaseAddition>;
  /** The visitor's notes. */
  notes: string;
}

/** What a builder needs besides the record. */
export interface CaseContext {
  /** The id of the new case file. */
  id: string;
  /** Today, as `YYYY-MM-DD`. */
  today: string;
  /** The day the build downloaded each source, by source id. */
  retrieved: Readonly<Record<string, string>>;
}

const RULE_SOURCES: Readonly<Record<FlagRuleId, SourceId>> = {
  "low-spending": "coa",
  "year-end-rush": "coa",
  "contractor-share": "philgeps",
  "split-awards": "philgeps",
  "short-notice": "philgeps",
  "amount-at-budget": "philgeps",
  "complete-not-finished": "dpwh",
  "many-projects": "dpwh",
};

/** The source whose records a flag rule reads. */
export function flagSource(rule: FlagRuleId): SourceId {
  return RULE_SOURCES[rule];
}

/** A changed case file, or the message that says why the change was refused. */
export type CaseResult =
  { ok: true; file: CaseFile } | { ok: false; message: string };

/** Adds what the visitor found. An addition without a source is refused, because a reader could not check it. */
export function addAddition(
  file: CaseFile,
  input: { id: string; text: string; citation: string; confidence: Confidence },
  today: string,
): CaseResult {
  const text = input.text.trim();
  const citation = input.citation.trim();
  if (text === "") return { ok: false, message: "Write what you found." };
  if (citation === "") {
    return {
      ok: false,
      message: "Name the source, so a reader can check it.",
    };
  }
  const addition: CaseAddition = {
    id: input.id,
    text,
    citation,
    confidence: input.confidence,
    added: today,
  };
  return {
    ok: true,
    file: { ...file, additions: [...file.additions, addition], updated: today },
  };
}

/** Removes one addition. */
export function removeAddition(
  file: CaseFile,
  additionId: string,
  today: string,
): CaseFile {
  return {
    ...file,
    additions: file.additions.filter((item) => item.id !== additionId),
    updated: today,
  };
}

/** Stores the visitor's answer to an open question. An empty answer opens the question again. */
export function answerQuestion(
  file: CaseFile,
  questionId: string,
  answer: string,
  today: string,
): CaseFile {
  const trimmed = answer.trim();
  const questions = file.questions.map((question) => {
    if (question.id !== questionId) return question;
    return { ...question, answer: trimmed === "" ? null : trimmed };
  });
  return { ...file, questions, updated: today };
}

/**
 * Adds what the records say about another record to a case file. A sentence that the file already holds is not added
 * again, so its source and the visitor's answer stay as they are.
 */
export function addRecord(
  file: CaseFile,
  record: CaseFile,
  today: string,
): CaseFile {
  const facts = [...file.facts];
  const factTexts = new Set(facts.map((fact) => fact.text));
  for (const fact of record.facts) {
    if (factTexts.has(fact.text)) continue;
    factTexts.add(fact.text);
    facts.push(fact);
  }

  const questions = [...file.questions];
  const questionTexts = new Set(questions.map((question) => question.text));
  for (const question of record.questions) {
    if (questionTexts.has(question.text)) continue;
    questionTexts.add(question.text);
    // No question is ever removed from a file, so the next number is free.
    questions.push({ ...question, id: `q-${questions.length + 1}` });
  }

  const cautions = [...new Set([...file.cautions, ...record.cautions])];
  return { ...file, facts, questions, cautions, updated: today };
}

/** Tells whether a case file already holds every fact and every question of a record. */
export function holdsRecord(file: CaseFile, record: CaseFile): boolean {
  const facts = new Set(file.facts.map((fact) => fact.text));
  const questions = new Set(file.questions.map((question) => question.text));
  return (
    record.facts.every((fact) => facts.has(fact.text)) &&
    record.questions.every((question) => questions.has(question.text))
  );
}

/** Replaces the visitor's notes. */
export function setNotes(
  file: CaseFile,
  notes: string,
  today: string,
): CaseFile {
  return { ...file, notes, updated: today };
}

/** The part of browser storage that the case files use. */
export interface CaseStorage {
  /** Reads a stored text. */
  getItem(key: string): string | null;
  /** Stores a text. */
  setItem(key: string, value: string): void;
}

/** The case files of one device. */
export interface CaseStore {
  /** Every case file, the last changed first. */
  list(): Array<CaseFile>;
  /** One case file, or `null`. */
  get(id: string): CaseFile | null;
  /** Adds a case file, or replaces the one with the same id. */
  save(file: CaseFile): void;
  /** Removes a case file. */
  remove(id: string): void;
}

/** Checks the shape of a stored entry. Another program, or an older version, can have written the storage. */
function isCaseFile(value: unknown): value is CaseFile {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.title === "string" &&
    typeof entry.created === "string" &&
    typeof entry.updated === "string" &&
    typeof entry.notes === "string" &&
    typeof entry.subject === "object" &&
    entry.subject !== null &&
    Array.isArray(entry.facts) &&
    Array.isArray(entry.questions) &&
    Array.isArray(entry.additions) &&
    Array.isArray(entry.cautions)
  );
}

/** Makes the store of case files on top of a storage such as `localStorage`. Bad stored text reads as no case files. */
export function createCaseStore(storage: CaseStorage): CaseStore {
  function read(): Array<CaseFile> {
    const text = storage.getItem(STORAGE_KEY);
    if (text == null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Text that is not JSON holds no case file.
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const files: Array<CaseFile> = [];
    for (let i = 0, len = parsed.length; i < len; i++) {
      const entry: unknown = parsed[i];
      if (isCaseFile(entry)) files.push(entry);
    }
    return files;
  }

  function write(files: ReadonlyArray<CaseFile>) {
    storage.setItem(STORAGE_KEY, JSON.stringify(files));
  }

  return {
    list() {
      // `sort` is stable, so files changed on the same day keep their stored order.
      return read().sort((left, right) => {
        if (left.updated === right.updated) return 0;
        return left.updated < right.updated ? 1 : -1;
      });
    },
    get(id) {
      return read().find((file) => file.id === id) ?? null;
    },
    save(file) {
      const files = read();
      const index = files.findIndex((item) => item.id === file.id);
      if (index === -1) files.push(file);
      else files[index] = file;
      write(files);
    },
    remove(id) {
      const files = read();
      const kept = files.filter((file) => file.id !== id);
      if (kept.length !== files.length) write(kept);
    },
  };
}
