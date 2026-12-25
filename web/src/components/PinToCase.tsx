import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type ReactNode, useRef, useState } from "react";
import {
  caseContext,
  currentCase,
  isCaseStored,
  NOT_STORED,
  pinRecord,
} from "../caseActions";
import { type CaseContext, type CaseFile, holdsRecord } from "../lib/cases";
import { hrefOf } from "../lib/route";
import { TextLink } from "./links";
import { Button, ErrorNote } from "./ui";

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
  const status = useRef<HTMLParagraphElement>(null);
  const pinned = target != null && holdsRecord(target, make(COMPARE));

  function pin() {
    setTarget(pinRecord(make(caseContext(meta))));
    // The button goes away after the pin, so the focus moves to the text that says where the record went.
    status.current?.focus();
  }

  let result: ReactNode = "Starts a new case file in this browser.";
  if (pinned) {
    result = (
      <>
        Pinned to "{target.title}".{" "}
        <TextLink href={hrefOf({ view: "case", id: target.id })}>
          Open the case
        </TextLink>
      </>
    );
  } else if (target != null) {
    result = `Goes to your case "${target.title}".`;
  }

  return (
    <div className="space-y-1">
      {!pinned && <Button onClick={pin}>Pin to case</Button>}
      {/* A screen reader announces a change only in a status element that was already on the page. */}
      <p
        ref={status}
        role="status"
        tabIndex={-1}
        className={`text-sm wrap-anywhere ${pinned ? "" : "text-muted"}`}
      >
        {result}
      </p>
      {pinned && !isCaseStored() && <ErrorNote message={NOT_STORED} />}
    </div>
  );
}
