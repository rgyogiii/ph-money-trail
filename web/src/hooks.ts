import { type ContractorSearchRow } from "@ph-money-trail/pipeline/model/files";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { loadContractorIndex, loadContractorShard } from "./data/load";
import { type MapShape } from "./lib/budgetMap";
import { parseRoute, type Route } from "./lib/route";
import { isTooCommon, pickShard } from "./lib/search";
import { SITE_NAME } from "./site";

/** A value that loads. */
export type Resource<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

/**
 * Loads a value for a key, and loads it again when the key changes.
 * The result remembers its key, so an old value never shows under a new key.
 */
export function useResource<T>(
  key: string,
  load: () => Promise<T>,
): Resource<T> {
  const [loaded, setLoaded] = useState<{
    key: string;
    resource: Resource<T>;
  } | null>(null);

  // `load` is new on every render, so a ref holds it and the key alone says when to load again.
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let current = true;
    latest.current().then(
      (data) => {
        if (current) setLoaded({ key, resource: { status: "ready", data } });
      },
      (error: unknown) => {
        const message = error instanceof Error ? error.message : "Load failed.";
        if (current) {
          setLoaded({ key, resource: { status: "error", message } });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [key]);

  return loaded?.key === key ? loaded.resource : { status: "loading" };
}

/** The contractors that a query can match. */
export interface ContractorRows {
  /** The rows of the file that the query picks, largest first. */
  rows: Resource<Array<ContractorSearchRow>>;
  /** Whether the file holds only a part of the matches, because every word of the query is very common. */
  isPartial: boolean;
}

/** Loads the contractors that a query can match. The index names the one file that they are in. */
export function useContractorRows(query: string): ContractorRows {
  const index = useResource("contractor-index", loadContractorIndex);
  let shard: string | null = null;
  let isPartial = false;
  if (index.status === "ready") {
    shard = pickShard(query, index.data.stop);
    isPartial = isTooCommon(query, index.data.stop);
  }
  // The key names the file and not the query, so one more letter of a word does not show the loading words again.
  const rows = useResource(`contractor-shard:${shard}`, async () =>
    shard == null ? [] : loadContractorShard(shard),
  );
  return { rows: index.status === "ready" ? rows : index, isPartial };
}

/** Names the browser tab after the page, so a visitor with several tabs can tell them apart. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | ${SITE_NAME}`;
  }, [title]);
}

/**
 * The state of a list with a "Show more" button. The button can go away after a click, so `showMore` moves the focus
 * to the first control of the first new row. Give `list` to the element that holds the rows. `reset` makes the list
 * short again, for example for other search words.
 */
export function useShowMore<T extends HTMLElement>(first: number) {
  const [limit, setLimit] = useState(first);
  const list = useRef<T>(null);

  function showMore(next: number) {
    // The new rows must be on the page before one of them can take the focus.
    flushSync(() => setLimit(next));
    list.current?.children[limit]
      ?.querySelector<HTMLElement>("a, button, summary")
      ?.focus();
  }

  function reset() {
    setLimit(first);
  }

  return { limit, list, showMore, reset };
}

/**
 * A part of a page that opens with a click and stays open for this visit. The history keeps the choice with the visit,
 * so the part is open again on Back, on Forward and after a reload. A link to the page starts a new visit, and the
 * part is closed there.
 */
export function useOpenForVisit(part: string): {
  isOpen: boolean;
  open(): void;
} {
  const [isOpen, setIsOpen] = useState(
    () => window.history.state?.[part] === true,
  );

  function open() {
    // The state also holds the mark of `useTopOfNewPage`, so the new value joins it and does not replace it.
    window.history.replaceState({ ...window.history.state, [part]: true }, "");
    setIsOpen(true);
  }

  return { isOpen, open };
}

function followHash(change: () => void): () => void {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

/** The screen that the address names. The hash of the address holds it, so the site needs no server routes. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(followHash, () => window.location.hash);
  return useMemo(() => parseRoute(hash), [hash]);
}

function followWidth(change: () => void): () => void {
  window.addEventListener("resize", change);
  return () => window.removeEventListener("resize", change);
}

/** The shape at the width of the window. The two limits are the breakpoints `lg` and `sm` of Tailwind. */
function shapeOfWindow(): MapShape {
  if (window.innerWidth >= 1024) return "wide";
  return window.innerWidth >= 640 ? "medium" : "tall";
}

/** The shape of the budget map that fits the window. It changes when the width of the window passes a limit. */
export function useMapShape(): MapShape {
  return useSyncExternalStore(followWidth, shapeOfWindow);
}

/**
 * The page that a route shows. A change of only the year or the search text stays on the same page, and so does a
 * change from one rule to another.
 */
function pageOf(route: Route): string {
  // The start screen with the budget of a picked year is still the start screen.
  if (route.view === "budget") return "start";
  let page: string = route.view;
  if ("kind" in route) page += `:${route.kind}`;
  if ("id" in route) page += `:${route.id}`;
  if ("name" in route) page += `:${route.name}`;
  // The list of the rules and the patterns of one rule are two pages with one view.
  if (route.view === "flags" && route.rule != null) page += ":rule";
  return page;
}

/**
 * Starts a page at its top when a link opens it. A browser keeps the scroll position when only the hash changes, so a
 * page whose data is already loaded would open partway down. On Back and Forward, the position of the browser stays.
 * The focus goes to the main part, so a keyboard or a screen reader goes on there and not at the old link.
 */
export function useTopOfNewPage(route: Route): void {
  const page = pageOf(route);
  const shown = useRef({ page, route });

  useLayoutEffect(() => {
    const isNewPage = shown.current.page !== page;
    const isNewRoute = shown.current.route !== route;
    shown.current = { page, route };
    // The new page sets its own title once its data is there. Until then, the name of the old page would be wrong.
    if (isNewPage) document.title = SITE_NAME;
    // The body has the focus when the element that had it is gone, as the search box is after a search.
    const isLost = document.activeElement === document.body;
    if (isNewPage || (isNewRoute && isLost)) {
      document
        .querySelector<HTMLElement>("main")
        ?.focus({ preventScroll: true });
    }
    // The history keeps this mark with the visit, so Back and Forward find it and a link does not.
    if (window.history.state != null) return;
    window.history.replaceState({ visited: true }, "");
    if (isNewPage) document.documentElement.scrollTop = 0;
    // The whole route is needed: a change of only the year also adds a visit that needs its mark.
  }, [route, page]);
}
