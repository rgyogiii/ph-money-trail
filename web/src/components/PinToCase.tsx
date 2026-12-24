import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { useState } from "react";
import { caseContext, currentCase, pinRecord } from "../caseActions";
import { type CaseContext, type CaseFile, holdsRecord } from "../lib/cases";
import { hrefOf } from "../lib/route";
import { Button, TextLink } from "./ui";

/** A context for a record that is only compared. The comparison reads sentences, and no sentence holds these values. */
const COMPARE: CaseContext = { id: "", today: "", retrieved: {} };

/**
 * Adds a record to the current case file without leaving the page. Give it a `key` for each record, because it reads
 * the stored case file once.
 */
export function PinToCase({
  make,
  meta,
}: {
  /** Builds the case file of the record that the button pins. */
  make(context: CaseContext): CaseFile;
  meta: BuildMeta;
}) {
  const [target, setTarget] = useState(currentCase);
  const pinned = target != null && holdsRecord(target, make(COMPARE));
  if (pinned) {
    return (
      <p className="text-sm wrap-anywhere" role="status">
        Pinned to "{target.title}".{" "}
        <TextLink href={hrefOf({ view: "case", id: target.id })}>
          Open the case
        </TextLink>
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <Button onClick={() => setTarget(pinRecord(make(caseContext(meta))))}>
        Pin to case
      </Button>
      <p className="text-sm text-muted wrap-anywhere">
        {target == null
          ? "Starts a new case file in this browser."
          : `Goes to your case "${target.title}".`}
      </p>
    </div>
  );
}
