import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { useEffect, useLayoutEffect, useState } from "react";
import {
  caseStore,
  isCaseStored,
  NOT_STORED,
  setCurrentCase,
  today,
} from "../caseActions";
import {
  type AdditionInput,
  CaseAdditions,
  CaseNotes,
  CaseQuestions,
} from "../components/CaseParts";
import { SourceNote } from "../components/facts";
import { TextLink } from "../components/links";
import { Missing } from "../components/Missing";
import {
  Answer,
  Button,
  ErrorNote,
  RecordList,
  Section,
} from "../components/ui";
import { exportCase, exportFileName } from "../lib/caseExport";
import {
  addAddition,
  answerQuestion,
  type CaseFile,
  removeAddition,
  STORAGE_KEY,
  setNotes,
} from "../lib/cases";
import { hrefOf } from "../lib/route";
import { caseAnswer, casesAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

/** The sentence that says where a case file lives: what a person adds stays on that person's device. */
const ON_THIS_DEVICE =
  "A case file stays in the storage of this browser. The site sends no part of it anywhere.";

/** Hands the case file to the visitor as a Markdown file. The browser writes it, and no request leaves the device. */
function download(file: CaseFile, meta: BuildMeta) {
  const blob = new Blob([exportCase(file, meta, today())], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = exportFileName(file);
  anchor.click();
  URL.revokeObjectURL(url);
}

/** The case files of this device, the last changed first. */
export function CasesScreen() {
  const files = caseStore.list();
  return (
    <>
      <Answer
        question="Which case files do you have?"
        sentences={[casesAnswer(files.length), ON_THIS_DEVICE]}
      />
      <RecordList
        empty="Open a case from the page of an office, a contractor, a project or a pattern."
        rows={files.map((file) => ({
          key: file.id,
          href: hrefOf({ view: "case", id: file.id }),
          name: file.title,
          note: `Opened on ${file.created} · changed on ${file.updated}`,
          value: countOf(file.additions.length, "addition"),
        }))}
      />
    </>
  );
}

/** The top of a case file: what it holds, its export, and the way back to the record that it started from. */
function CaseTop({ file, onExport }: { file: CaseFile; onExport(): void }) {
  const open = file.questions.filter((question) => question.answer == null);
  const counts = caseAnswer(
    file.facts.length,
    open.length,
    file.additions.length,
  );
  return (
    <>
      <Answer
        about={file.title}
        question="What does this case file hold?"
        sentences={[counts, ON_THIS_DEVICE]}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={onExport}>
          Export with every source
        </Button>
        <TextLink href={file.subject.href}>
          Open the record: {file.subject.name}
        </TextLink>
      </div>
    </>
  );
}

/** What the records say, each fact with its source one click away, then why a pattern may be normal. */
function CaseFacts({ file }: { file: CaseFile }) {
  return (
    <>
      <Section title="What the records say">
        {file.facts.length === 0 ? (
          <p className="text-sm text-muted">
            No source states a fact about this yet. The open questions say where
            to look.
          </p>
        ) : (
          <ul className="card space-y-3 p-4">
            {file.facts.map((fact) => (
              <li key={fact.text} className="space-y-1">
                <p className="wrap-anywhere">{fact.text}</p>
                <SourceNote
                  source={fact.source}
                  date={fact.retrieved}
                  locator={fact.locator}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
      {file.cautions.length > 0 && (
        <Section title="Why this may be normal">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {file.cautions.map((caution) => (
              <li key={caution}>{caution}</li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

/** Removes a case file from the device after the visitor confirms, then opens the list of case files. */
function deleteCase(id: string) {
  const sure = window.confirm(
    "Delete this case file from this browser? This cannot be undone.",
  );
  if (!sure) return;
  caseStore.remove(id);
  window.location.hash = hrefOf({ view: "cases" });
}

/** The case file on the screen. It follows the changes of other tabs, and `store` keeps a change on the device. */
function useCaseFile(first: CaseFile) {
  const [file, setFile] = useState(first);

  // A pin on another page goes to the case file that the visitor looked at last.
  useEffect(() => setCurrentCase(first.id), [first.id]);

  // Without this, the next letter typed here would store the old notes over the notes of the other tab.
  // A layout effect runs before the page shows. `useEffect` can run later, and a change in between would be missed.
  useLayoutEffect(() => {
    function follow({ key }: StorageEvent) {
      if (key !== STORAGE_KEY) return;
      // A case file that the other tab deleted stays on the screen, so the visitor can still export it.
      setFile((shown) => caseStore.get(shown.id) ?? shown);
    }
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, []);

  // Another tab can add a pin while this page is open, so each change starts from the stored file.
  function latest(): CaseFile {
    return caseStore.get(file.id) ?? file;
  }

  // Every change goes to the storage at once, so closing the tab loses nothing.
  function store(next: CaseFile) {
    caseStore.save(next);
    setFile(next);
  }

  return { file, latest, store };
}

function CasePage({ first, meta }: { first: CaseFile; meta: BuildMeta }) {
  const { file, latest, store } = useCaseFile(first);

  function add(input: AdditionInput): string | null {
    const id = crypto.randomUUID();
    const result = addAddition(latest(), { id, ...input }, today());
    if (!result.ok) return result.message;
    store(result.file);
    return null;
  }

  return (
    <>
      <CaseTop file={file} onExport={() => download(latest(), meta)} />
      {!isCaseStored() && (
        // It stays in view, because the visitor can be typing at the end of the page.
        <div className="sticky top-2 z-10">
          <ErrorNote message={NOT_STORED} />
        </div>
      )}
      {/* What the records say on the left, and what the visitor writes on the right. */}
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-8">
          <CaseFacts file={file} />
          <CaseQuestions
            questions={file.questions}
            onAnswer={(id, answer) =>
              store(answerQuestion(latest(), id, answer, today()))
            }
          />
        </div>
        <div className="min-w-0 space-y-8">
          <CaseAdditions
            additions={file.additions}
            onAdd={add}
            onRemove={(id) => store(removeAddition(latest(), id, today()))}
          />
          <CaseNotes
            notes={file.notes}
            onChange={(notes) => store(setNotes(latest(), notes, today()))}
          />
        </div>
      </div>
      <p className="border-t border-line pt-4">
        <Button onClick={() => deleteCase(file.id)}>
          Delete this case file
        </Button>
      </p>
    </>
  );
}

/** One case file: the facts, the open questions, the visitor's additions and notes, and the export. */
export function CaseScreen({ id, meta }: { id: string; meta: BuildMeta }) {
  const file = caseStore.get(id);
  if (file == null) return <Missing what="case file" />;
  return <CasePage key={id} first={file} meta={meta} />;
}
