/** The parts of a case file's screen that the visitor edits: the open questions, the additions and the notes. */
import { type FormEvent, useRef, useState } from "react";
import {
  type CaseAddition,
  type CaseQuestion,
  CONFIDENCE,
  type Confidence,
} from "../lib/cases";
import { Picker } from "./Picker";
import { Button, Section } from "./ui";

/** The classes of a text field of a case file. */
const CASE_FIELD =
  "w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink";

const CONFIDENCE_OPTIONS = [
  { id: "confirmed", title: CONFIDENCE.confirmed },
  { id: "likely", title: CONFIDENCE.likely },
  { id: "unverified", title: CONFIDENCE.unverified },
] as const satisfies ReadonlyArray<{ id: Confidence; title: string }>;

/** What the visitor types into the form for one addition. */
export interface AdditionInput {
  text: string;
  citation: string;
  confidence: Confidence;
}

/** One open question, with the visitor's answer. */
function Question({
  question,
  onSave,
}: {
  question: CaseQuestion;
  onSave(answer: string): void;
}) {
  // Another tab can answer the question too, so the field shows the stored answer until the visitor types here.
  const [draft, setDraft] = useState<string | null>(null);
  const stored = question.answer ?? "";
  const text = draft ?? stored;
  const saved = stored === text.trim();
  return (
    <li className="card space-y-2 border-dashed p-4">
      <p className="font-medium">
        <span aria-hidden="true">? </span>
        {question.text}
      </p>
      <p className="text-sm text-muted">{question.reason}</p>
      <p className="text-sm text-muted">
        Where to get it: {question.whereToGet}
      </p>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Your answer</span>
        <textarea
          className={CASE_FIELD}
          rows={2}
          value={text}
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      {/* A disabled button loses the focus, so the button stays enabled and does nothing after the save. */}
      <Button
        aria-disabled={saved}
        onClick={() => {
          if (saved) return;
          onSave(text);
          setDraft(null);
        }}
      >
        {saved ? "Saved" : "Save the answer"}
      </Button>
    </li>
  );
}

/** The unknowns of the record, as questions the visitor can answer. */
export function CaseQuestions({
  questions,
  onAnswer,
}: {
  questions: ReadonlyArray<CaseQuestion>;
  onAnswer(questionId: string, answer: string): void;
}) {
  if (questions.length === 0) return null;
  return (
    <Section title="Open questions">
      <p className="text-sm text-muted">
        The records do not answer these. Each one says where to get the answer.
      </p>
      <ul className="space-y-3">
        {questions.map((question) => (
          <Question
            key={question.id}
            question={question}
            onSave={(answer) => onAnswer(question.id, answer)}
          />
        ))}
      </ul>
    </Section>
  );
}

/** The form for one addition. It shows the message when the case file refuses the addition. */
function AdditionForm({
  onAdd,
}: {
  /** Adds the addition. Returns the message of a refusal, or `null`. */
  onAdd(input: AdditionInput): string | null;
}) {
  const [text, setText] = useState("");
  const [citation, setCitation] = useState("");
  const [confidence, setConfidence] = useState<Confidence>("unverified");
  const [message, setMessage] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const refused = onAdd({ text, citation, confidence });
    setMessage(refused);
    if (refused != null) return;
    setText("");
    setCitation("");
    setConfidence("unverified");
  }

  function choose(id: string) {
    const next = CONFIDENCE_OPTIONS.find((option) => option.id === id);
    if (next != null) setConfidence(next.id);
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">What you found</span>
        <textarea
          className={CASE_FIELD}
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">
          Its source: a document, a page or an address
        </span>
        <input
          className={CASE_FIELD}
          value={citation}
          onChange={(event) => setCitation(event.target.value)}
        />
      </label>
      <Picker
        label="How sure you are"
        value={confidence}
        options={CONFIDENCE_OPTIONS}
        onChange={choose}
      />
      {message != null && (
        <p role="alert" className="text-sm font-medium">
          {message}
        </p>
      )}
      <Button type="submit">Add to the case file</Button>
    </form>
  );
}

/** The visitor's free notes. Each keystroke goes to the case file. */
export function CaseNotes({
  notes,
  onChange,
}: {
  notes: string;
  onChange(notes: string): void;
}) {
  return (
    <Section title="Notes">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">
          Your notes. The export marks them as yours.
        </span>
        <textarea
          className={CASE_FIELD}
          rows={5}
          value={notes}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </Section>
  );
}

function Addition({
  addition,
  onRemove,
}: {
  addition: CaseAddition;
  onRemove(): void;
}) {
  return (
    <li className="card space-y-1 p-4 text-sm">
      <p className="wrap-anywhere">{addition.text}</p>
      <p className="text-muted wrap-anywhere">Source: {addition.citation}</p>
      <p className="text-muted">
        {CONFIDENCE[addition.confidence]} · added on {addition.added}
      </p>
      <Button onClick={onRemove}>Remove</Button>
    </li>
  );
}

/** What the visitor added, each with its source and confidence, and the form for the next addition. */
export function CaseAdditions({
  additions,
  onAdd,
  onRemove,
}: {
  additions: ReadonlyArray<CaseAddition>;
  /** Adds an addition. Returns the message of a refusal, or `null`. */
  onAdd(input: AdditionInput): string | null;
  onRemove(additionId: string): void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  // The pressed button goes away with its addition, so the heading of the list takes the focus.
  function remove(id: string) {
    onRemove(id);
    heading.current?.focus();
  }

  return (
    <Section title="What you added" headingRef={heading}>
      {additions.length === 0 && (
        <p className="text-sm text-muted">
          You have added nothing yet. Each addition needs its source, so a
          reader can check it.
        </p>
      )}
      <ul className="space-y-3">
        {additions.map((addition) => (
          <Addition
            key={addition.id}
            addition={addition}
            onRemove={() => remove(addition.id)}
          />
        ))}
      </ul>
      <AdditionForm onAdd={onAdd} />
    </Section>
  );
}
