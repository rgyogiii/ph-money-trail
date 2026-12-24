import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { hrefOf } from "../lib/route";
import { MIN_QUERY } from "../lib/search";
import { Suggestions } from "./Suggestions";
import { Button } from "./ui";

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
  // The focus is on the button, where the arrow keys have no meaning.
  if (index === -1) return;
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

/** The text field of the search, with its hidden label. */
function SearchField({
  text,
  large,
  onType,
}: {
  text: string;
  large: boolean;
  onType(text: string): void;
}) {
  const look = large
    ? "rounded-2xl px-3 py-3 sm:px-4 sm:text-lg"
    : "rounded-xl px-3 py-2";
  return (
    <>
      <label htmlFor="search" className="sr-only">
        Name of an office or a contractor
      </label>
      <input
        id="search"
        type="search"
        value={text}
        onChange={(event) => onType(event.target.value)}
        // The large letters leave room for fewer words on a phone. The label has the full name in both sizes.
        placeholder={
          large ? "Office or contractor" : "Name of an office or a contractor"
        }
        // The browser's own list of earlier words would cover the suggestions.
        autoComplete={large ? "off" : undefined}
        className={`min-w-0 grow border border-line bg-surface text-ink ${look}`}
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

  return (
    <div
      ref={panel}
      id={PANEL_ID}
      className="absolute inset-x-0 top-full z-10 mt-2"
    >
      <Suggestions query={query} onStay={onClose} />
    </div>
  );
}

/**
 * The search for an office or a contractor. It opens the results on the start screen.
 * The large box is the main action of the start screen, and it suggests names while the visitor types.
 */
export function SearchBox({
  query,
  large = false,
}: {
  /** The words in the box at first. */
  query: string;
  large?: boolean;
}) {
  const [text, setText] = useState(query);
  // Only typing or the down arrow opens the suggestions, so they never cover the results of an address.
  const [open, setOpen] = useState(false);
  const showing = large && open && text.trim().length >= MIN_QUERY;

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
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <SearchField
          text={text}
          large={large}
          onType={(next) => {
            setText(next);
            setOpen(true);
          }}
        />
        <Button type="submit" variant={large ? "primary" : "secondary"}>
          Search
        </Button>
      </form>
      {showing && <Panel query={text} onClose={() => setOpen(false)} />}
    </search>
  );
}
