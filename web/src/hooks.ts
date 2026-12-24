import { type ContractorSearchRow } from "@ph-money-trail/pipeline/model/files";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { loadContractorIndex, loadContractorShard } from "./data/load";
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
