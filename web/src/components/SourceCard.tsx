import {
  type BuildMeta,
  type SourceSnapshot,
} from "@ph-money-trail/pipeline/model/files";
import { type SourceInfo } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { formatDay } from "../lib/words";
import { OutLink } from "./links";

const ACCESS: Readonly<Record<SourceInfo["access"], string>> = {
  build: "The build reads a downloaded copy of the whole file.",
  browser: "Your browser asks the service when you press a button.",
  device: "It stays in the storage of your browser.",
};

const SIZE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** Writes the size of a file, for example `79707700 → "79.7 MB"`. */
function sizeOf(bytes: number): string {
  if (bytes < 1e6) return `${SIZE.format(bytes / 1e3)} KB`;
  if (bytes < 1e9) return `${SIZE.format(bytes / 1e6)} MB`;
  return `${SIZE.format(bytes / 1e9)} GB`;
}

/** One line of the description of a source: the term at the left, or above its value on a phone. */
function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted max-sm:not-first:mt-2">{term}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </>
  );
}

/** The copy that the build read. Its checksum lets a reader prove that they have the same file. */
function Copy({ snapshot }: { snapshot: SourceSnapshot }) {
  return (
    <>
      {snapshot.file} ({sizeOf(snapshot.bytes)}), downloaded on{" "}
      {formatDay(snapshot.retrieved)}
      <details className="mt-1">
        <summary className="font-medium text-accent underline">
          Checksum of the copy
        </summary>
        <p className="mt-1 text-muted">SHA-256 {snapshot.sha256}</p>
      </details>
    </>
  );
}

/** One source: who made it, how the site reads it, and its known problems. */
export function SourceCard({
  info,
  meta,
}: {
  info: SourceInfo;
  meta: BuildMeta;
}) {
  const snapshot = meta.sources[info.id] ?? null;
  return (
    // The cards stand in columns, and a card must not break at the end of one.
    <li className="card mb-4 break-inside-avoid space-y-4 p-5 text-sm">
      <h3 className="text-base font-semibold">{info.name}</h3>
      <dl className="grid gap-x-4 sm:grid-cols-[9.5rem_1fr] sm:gap-y-2">
        <Row term="Origin">{info.origin}</Row>
        <Row term="Published by">{info.publisher}</Row>
        <Row term="Licence">{info.licence}</Row>
        {info.credit !== "" && <Row term="Credit">{info.credit}</Row>}
        <Row term="How the site reads it">{ACCESS[info.access]}</Row>
        {snapshot != null && (
          <Row term="Copy used">
            <Copy snapshot={snapshot} />
          </Row>
        )}
      </dl>
      {info.problems.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-medium">Known problems</h4>
          <ul className="list-disc space-y-1.5 pl-5">
            {info.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      {info.url !== "" && (
        <p>
          <OutLink href={info.url}>Open the source</OutLink>
        </p>
      )}
    </li>
  );
}
