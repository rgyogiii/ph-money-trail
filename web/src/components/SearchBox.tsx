import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { loadEarly, loadOfficeSearch } from "../data/load";
import { hrefOf } from "../lib/route";
import { MIN_QUERY } from "../lib/search";
import { Suggestions } from "./Suggestions";

/** The id of the box with the suggestions, below the text field. */
const PANEL_ID = "suggestions";

/** Safari does not focus a clicked link, so the field would lose the focus and close the list before the click. */
function keepFocus(event: MouseEvent) {
  const { target } = event;
  if (target instanceof Element && target.closest(`#${PANEL_ID}`) != null) {
    event.preventDefault();
  }
}

/** Moves the focus one place down or up: the text field, then each suggested link. */
function moveFocus(event: KeyboardEvent, step: 1 | -1) {
  const stops = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("input, a"),
  ];
  const index = stops.findIndex((stop) => stop.matches(":focus"));
  event.preventDefault();
  stops[Math.min(Math.max(index + step, 0), stops.length - 1)]?.focus();
}

/** Puts the focus in the text field and keeps its words. A browser empties a search field on Escape. */
function returnToField(event: KeyboardEvent) {
  event.preventDefault();
  event.currentTarget.querySelector("input")?.focus();
}

/**
 * Tells whether the focus goes to another part of the page. A switch to another window or tab also takes the focus,
 * but the browser gives it back to the same element later, so that element must stay.
 */
function leavesSearch(event: FocusEvent): boolean {
  if (!document.hasFocus()) return false;
  return !event.currentTarget.contains(event.relatedTarget);
}

/** The text field of the search, with its hidden label and its icon. */
function SearchField({
  text,
  onType,
}: {
  text: string;
  onType(text: string): void;
}) {
  return (
    <>
      <label htmlFor="search" className="sr-only">
        Name of an office or a contractor
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 fill-none stroke-muted stroke-2"
      >
        <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5" />
      </svg>
      <input
        id="search"
        type="search"
        // The Enter key opens the results, and a phone writes "Search" on that key.
        enterKeyHint="search"
        value={text}
        onChange={(event) => onType(event.target.value)}
        // The list of offices is a large file, so it starts to load before the first letter.
        onFocus={() => loadEarly(loadOfficeSearch)}
        // The full name of the field does not fit on a phone. The label has it.
        placeholder="Office or contractor"
        // The browser's own list of earlier words would cover the suggestions.
        autoComplete="off"
        className="w-full rounded-xl border border-line bg-card py-2 pr-3 pl-10 text-ink"
      />
    </>
  );
}

/**
 * The box with the suggestions, over the page. It closes when the focus lands outside the search.
 * A blur does not tell this after a switch to another window: a visitor can come back to another part of the page.
 */
function Panel({ query, onClose }: { query: string; onClose(): void }) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function follow({ target }: globalThis.FocusEvent) {
      const search = panel.current?.closest("search");
      if (target instanceof Node && search?.contains(target) === false) {
        onClose();
      }
    }
    document.addEventListener("focusin", follow);
    return () => document.removeEventListener("focusin", follow);
  }, [onClose]);

  // The followed link goes away with the box, so the field takes the focus from it.
  function stay() {
    panel.current?.closest("search")?.querySelector("input")?.focus();
    onClose();
  }

  return (
    <div
      ref={panel}
      id={PANEL_ID}
      // Two lists side by side need more room than the field has. The search stands at the right, so they grow to the left.
      className="absolute inset-x-0 top-full z-20 mt-2 lg:left-auto lg:w-[42rem]"
    >
      <Suggestions query={query} onStay={stay} />
    </div>
  );
}

/**
 * The search for an office or a contractor. It suggests names while the visitor types, and it opens the results on the
 * start screen.
 */
export function SearchBox({
  query,
}: {
  /** The words in the box at first. */
  query: string;
}) {
  const [text, setText] = useState(query);
  // Only typing or the down arrow opens the suggestions, so they never cover the results of an address.
  const [open, setOpen] = useState(false);
  const showing = open && text.trim().length >= MIN_QUERY;

  function submit(event: FormEvent) {
    event.preventDefault();
    setOpen(false);
    window.location.hash = hrefOf({ view: "start", query: text.trim() });
  }

  function handleKey(event: KeyboardEvent) {
    if (!showing) {
      if (event.key === "ArrowDown") setOpen(true);
    } else if (event.key === "ArrowDown") moveFocus(event, 1);
    else if (event.key === "ArrowUp") moveFocus(event, -1);
    else if (event.key === "Escape") {
      setOpen(false);
      returnToField(event);
    }
  }

  return (
    <search
      className="relative block"
      onKeyDown={handleKey}
      onMouseDown={keepFocus}
      onBlur={(event) => {
        if (leavesSearch(event)) setOpen(false);
      }}
    >
      <form onSubmit={submit} className="relative">
        <SearchField
          text={text}
          onType={(next) => {
            setText(next);
            setOpen(true);
          }}
        />
      </form>
      {showing && <Panel query={text} onClose={() => setOpen(false)} />}
    </search>
  );
}
