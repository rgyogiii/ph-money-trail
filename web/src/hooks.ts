import { type ContractorSearchRow } from "@ph-money-trail/pipeline/model/files";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { loadContractorIndex, loadContractorShard } from "./data/load";
import { type MapShape } from "./lib/budgetMap";
import { parseRoute, type Route } from "./lib/route";
import { pickShard } from "./lib/search";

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

/** Loads the contractors that a query can match, largest first. The index names the one file that they are in. */
export function useContractorRows(
  query: string,
): Resource<Array<ContractorSearchRow>> {
  const index = useResource("contractor-index", loadContractorIndex);
  let shard: string | null = null;
  if (index.status === "ready") shard = pickShard(query, index.data.stop);
  // The key names the file and not the query, so one more letter of a word does not show the loading words again.
  const rows = useResource(`contractor-shard:${shard}`, async () =>
    shard == null ? [] : loadContractorShard(shard),
  );
  return index.status === "ready" ? rows : index;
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
 */
export function useTopOfNewPage(route: Route): void {
  const page = pageOf(route);
  const shown = useRef(page);

  useLayoutEffect(() => {
    const isNewPage = shown.current !== page;
    shown.current = page;
    // The history keeps this mark with the visit, so Back and Forward find it and a link does not.
    if (window.history.state != null) return;
    window.history.replaceState({ visited: true }, "");
    if (isNewPage) document.documentElement.scrollTop = 0;
    // The whole route is needed: a change of only the year also adds a visit that needs its mark.
  }, [route, page]);
}
