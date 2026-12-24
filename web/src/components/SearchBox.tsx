import { type FormEvent, useState } from "react";
import { hrefOf } from "../lib/route";
import { Button, type ButtonVariant } from "./ui";

/** The search for an office or a contractor. It opens the results on the start screen. */
export function SearchBox({
  query,
  variant,
}: {
  /** The words in the box at first. */
  query: string;
  /** The look of the button: primary only where the search is the main action of the screen. */
  variant: ButtonVariant;
}) {
  const [text, setText] = useState(query);
  function submit(event: FormEvent) {
    event.preventDefault();
    window.location.hash = hrefOf({ view: "start", query: text.trim() });
  }
  return (
    <search>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <label htmlFor="search" className="sr-only">
          Name of an office or a contractor
        </label>
        <input
          id="search"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Name of an office or a contractor"
          className="min-w-0 grow rounded-xl border border-line bg-surface px-3 py-2 text-ink"
        />
        <Button type="submit" variant={variant}>
          Search
        </Button>
      </form>
    </search>
  );
}
