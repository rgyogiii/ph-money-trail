/** The two halves of the top of a screen. A record page puts its key figures between them. */
import { usePageTitle } from "../hooks";

/** The one question that a screen answers, which is its title. The browser tab has the name of the record. */
export function Question({
  question,
  about = null,
}: {
  question: string;
  /** The record the question is about, when the screen is about one. */
  about?: string | null;
}) {
  usePageTitle(about ?? question);
  return (
    <>
      {about != null && (
        <p className="text-sm font-medium text-muted wrap-anywhere">{about}</p>
      )}
      {/* The title of a search repeats what a person typed, which can be one very long word. */}
      <h1 className="text-2xl font-semibold wrap-break-word sm:text-3xl">
        {question}
      </h1>
    </>
  );
}

/** The answer in one or two sentences, from fixed templates. It takes its text size from the element around it. */
export function AnswerText({
  sentences,
}: {
  sentences: ReadonlyArray<string>;
}) {
  return (
    <p className="wrap-anywhere" data-testid="answer">
      {sentences.join(" ")}
    </p>
  );
}
