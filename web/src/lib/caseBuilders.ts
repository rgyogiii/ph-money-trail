/**
 * Opens a case file from a record. Every fact is a sentence from a fixed template with its source, and every value
 * that the records do not state becomes an open question.
 */
import {
  describeFlag,
  FLAG_RULES,
} from "@ph-money-trail/pipeline/flags/definitions";
import {
  type Fact,
  isUnknown,
  UNKNOWN_REASONS,
  type Unknown,
  type UnknownReason,
} from "@ph-money-trail/pipeline/model/evidence";
import { formatPesosExact } from "@ph-money-trail/pipeline/model/format";
import {
  type ContractorRecord,
  type FlagRecord,
  type OfficeRecord,
  type ProjectRecord,
} from "@ph-money-trail/pipeline/model/records";
import { PATTERN_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import {
  type CaseContext,
  type CaseFact,
  type CaseFile,
  type CaseQuestion,
  flagSource,
} from "./cases";
import { CONTRACTOR_STEPS, type ContractorPart, partOf } from "./contractorMap";
import { hrefOf } from "./route";
import { projectAnswer } from "./sentences";
import { type TrailStep, type TrailStepId, trailOf } from "./trail";
import { countOf } from "./words";

/** A question before it gets its id. */
interface Asked {
  text: string;
  reason: string;
  whereToGet: string;
}

function ask(text: string, key: UnknownReason): Asked {
  return { text, ...UNKNOWN_REASONS[key] };
}

function numbered(asked: ReadonlyArray<Asked>): Array<CaseQuestion> {
  const questions: Array<CaseQuestion> = [];
  for (let i = 0, len = asked.length; i < len; i++) {
    const item = asked[i];
    if (item != null)
      questions.push({ id: `q-${i + 1}`, ...item, answer: null });
  }
  return questions;
}

function newCase(
  context: CaseContext,
  parts: Pick<
    CaseFile,
    "title" | "subject" | "facts" | "cautions" | "questions"
  >,
): CaseFile {
  return {
    id: context.id,
    created: context.today,
    updated: context.today,
    ...parts,
    additions: [],
    notes: "",
  };
}

function flagQuestions(flag: FlagRecord): Array<Asked> {
  const asked: Array<Asked> = [];
  const owner = flag.contractorName;
  switch (flag.rule) {
    case "low-spending":
      asked.push(
        ask("Which budget lines were not spent?", "budgetLineSpending"),
      );
      break;
    case "year-end-rush":
      asked.push(
        ask("How much did the office commit in each quarter?", "quarterly"),
      );
      break;
    case "complete-not-finished":
      asked.push(ask("How much has DPWH paid for the project?", "projectPaid"));
      break;
    case "many-projects":
      asked.push(
        ask("How much has DPWH paid for each project?", "projectPaid"),
      );
      if (owner != null) asked.push(ask(`Who owns ${owner}?`, "owners"));
      break;
    default:
      asked.push(ask("How many bidders did each award have?", "bidders"));
      if (owner != null) asked.push(ask(`Who owns ${owner}?`, "owners"));
  }
  return asked;
}

/** Opens a case file from a pattern: the pattern's sentence, the records the rule used, and why it may be normal. */
export function caseFromFlag(flag: FlagRecord, context: CaseContext): CaseFile {
  const rule = FLAG_RULES[flag.rule];
  const source = flagSource(flag.rule);
  const retrieved = context.retrieved[source] ?? "";
  const facts: Array<CaseFact> = [
    {
      text: describeFlag(flag),
      source,
      retrieved,
      locator: `Rule: ${rule.definition}`,
    },
  ];
  if (flag.records.length > 0) {
    const more = flag.recordCount > flag.records.length ? ", and more." : ".";
    facts.push({
      text: `The rule used ${countOf(flag.recordCount, "record")}: ${flag.records.join(", ")}${more}`,
      source,
      retrieved,
      locator: null,
    });
  }
  return newCase(context, {
    title: `Pattern: ${rule.title}`,
    subject: {
      kind: "flag",
      id: flag.id,
      name: flag.officeName,
      href: hrefOf({ view: "office", id: flag.officeId, year: flag.year }),
    },
    facts,
    cautions: [PATTERN_NOTICE, ...rule.innocent],
    questions: numbered(flagQuestions(flag)),
  });
}

/** The sentence of one step of the trail, with the exact amount. */
function stepSentence(
  step: TrailStepId,
  name: string,
  year: number,
  value: number,
): string {
  const amount = formatPesosExact(value);
  switch (step) {
    case "assigned":
      return `${name} was assigned ${amount} in ${year}.`;
    case "released":
      return `${amount} was released to ${name} in ${year}.`;
    case "spent":
      return `${name} paid out ${amount} in ${year}.`;
    case "who":
      return `${name} posted awards worth ${amount} on PhilGEPS in ${year}.`;
    case "built":
      return `DPWH lists projects with contract costs of ${amount} for the ${year} programme.`;
  }
}

function stepFact(
  step: TrailStepId,
  office: OfficeRecord,
  year: number,
  amount: Fact<number>,
): CaseFact {
  return {
    text: stepSentence(step, office.name, year, amount.value),
    source: amount.source,
    retrieved: amount.date,
    locator: amount.locator,
  };
}

/** One case file can ask about several offices, so the question names the office and the year. */
function stepAsked(
  question: string,
  office: OfficeRecord,
  year: number,
  amount: Unknown,
): Asked {
  return {
    text: `${office.name}, ${year}: ${question}`,
    reason: amount.reason,
    whereToGet: amount.whereToGet,
  };
}

function officeCase(
  office: OfficeRecord,
  year: number,
  context: CaseContext,
  facts: Array<CaseFact>,
  asked: ReadonlyArray<Asked>,
): CaseFile {
  return newCase(context, {
    title: `${office.name}, ${year}`,
    subject: {
      kind: "office",
      id: office.id,
      name: office.name,
      href: hrefOf({ view: "office", id: office.id, year }),
    },
    facts,
    cautions: [],
    questions: numbered(asked),
  });
}

/** Opens a case file from an office's trail of one year: each known step is a fact, each unknown step a question. */
export function caseFromOffice(
  office: OfficeRecord,
  year: number,
  context: CaseContext,
): CaseFile {
  const steps = trailOf(office, year, context.retrieved);
  const facts: Array<CaseFact> = [];
  const asked: Array<Asked> = [];
  for (let i = 0, len = steps.length; i < len; i++) {
    const step = steps[i];
    if (step == null) continue;
    const amount = step.amount;
    if (isUnknown(amount)) {
      asked.push(stepAsked(step.question, office, year, amount));
    } else {
      facts.push(stepFact(step.id, office, year, amount));
    }
  }
  return officeCase(office, year, context, facts, asked);
}

/** Opens a case file from one step of an office's trail: one fact, or one question when the amount is unknown. */
export function caseFromStep(
  office: OfficeRecord,
  year: number,
  step: TrailStep,
  context: CaseContext,
): CaseFile {
  const amount = step.amount;
  if (isUnknown(amount)) {
    const asked = stepAsked(step.question, office, year, amount);
    return officeCase(office, year, context, [], [asked]);
  }
  const fact = stepFact(step.id, office, year, amount);
  return officeCase(office, year, context, [fact], []);
}

/** A case file with some parts of a contractor's record: a known amount is a fact, an unknown one a question. */
function contractorCase(
  contractor: ContractorRecord,
  parts: ReadonlyArray<ContractorPart>,
  more: ReadonlyArray<Asked>,
  context: CaseContext,
): CaseFile {
  const { id, name } = contractor;
  const facts: Array<CaseFact> = [];
  const asked: Array<Asked> = [];
  for (let i = 0, len = parts.length; i < len; i++) {
    const part = parts[i];
    // DPWH lists no project for most contractors, so the part has no amount to state or to ask for.
    if (part?.amount == null) continue;
    const { amount, fact, link } = part;
    if (isUnknown(amount)) {
      const { reason, whereToGet } = amount;
      asked.push({ text: part.asked, reason, whereToGet });
    } else if (fact != null) {
      facts.push({
        text: fact,
        source: amount.source,
        retrieved: amount.date,
        locator: link == null ? null : `Link: ${link.method}`,
      });
    }
  }
  return newCase(context, {
    title: name,
    subject: {
      kind: "contractor",
      id,
      name,
      href: hrefOf({ view: "contractor", id }),
    },
    facts,
    cautions: [],
    questions: numbered([...asked, ...more]),
  });
}

/** Opens a case file from a contractor: its awards, its DPWH projects, and the two things the records never say. */
export function caseFromContractor(
  contractor: ContractorRecord,
  context: CaseContext,
): CaseFile {
  const parts: Array<ContractorPart> = [];
  for (const id of CONTRACTOR_STEPS) {
    const part = partOf(contractor, { kind: "step", id }, context.retrieved);
    if (part != null) parts.push(part);
  }
  // One case file can hold several contractors, so every text names its contractor.
  const text = `How many bidders did each award of ${contractor.name} have?`;
  return contractorCase(contractor, parts, [ask(text, "bidders")], context);
}

/** Opens a case file from one part of a contractor's record: one fact, or one question for an unknown amount. */
export function caseFromContractorPart(
  contractor: ContractorRecord,
  part: ContractorPart,
  context: CaseContext,
): CaseFile {
  return contractorCase(contractor, [part], [], context);
}

/** Opens a case file from a DPWH project. */
export function caseFromProject(
  project: ProjectRecord,
  context: CaseContext,
): CaseFile {
  const retrieved = context.retrieved.dpwh ?? "";
  const locator = `Contract ${project.id}`;
  const facts: Array<CaseFact> = [];
  const sentences = projectAnswer(project);
  for (let i = 0, len = sentences.length; i < len; i++) {
    const text = sentences[i];
    if (text != null) facts.push({ text, source: "dpwh", retrieved, locator });
  }
  return newCase(context, {
    title: `Project ${project.id}`,
    subject: {
      kind: "project",
      id: project.id,
      name: project.description,
      href: hrefOf({ view: "project", id: project.id }),
    },
    facts,
    cautions: [],
    questions: numbered([
      ask("How much has DPWH paid for the project?", "projectPaid"),
    ]),
  });
}
