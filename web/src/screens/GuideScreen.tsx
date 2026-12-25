import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { type OfficeRecord } from "@ph-money-trail/pipeline/model/records";
import { useMemo } from "react";
import { retrievedOf } from "../caseActions";
import { TrailSteps } from "../components/TrailSteps";
import {
  Answer,
  ButtonLink,
  ErrorNote,
  Loading,
  Section,
} from "../components/ui";
import { loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { officeAnswer } from "../lib/sentences";
import { trailOf } from "../lib/trail";

/** One office and year: the two sentences of its page, then its five steps as a small map. */
function ExampleTrail({
  office,
  year,
  meta,
}: {
  office: OfficeRecord;
  year: number;
  meta: BuildMeta;
}) {
  const steps = useMemo(
    () => trailOf(office, year, retrievedOf(meta)),
    [office, year, meta],
  );
  return (
    <Section title="One real example">
      <div className="card space-y-5 p-4 sm:p-5">
        <p data-testid="example" className="max-w-3xl">
          {officeAnswer(office, year).join(" ")}
        </p>
        <TrailSteps
          steps={steps}
          label="The five steps of the example"
          wrap={(_, content) => (
            <div className="border border-transparent p-3">{content}</div>
          )}
        />
        <ButtonLink href={hrefOf({ view: "office", id: office.id, year })}>
          Follow this money
        </ButtonLink>
      </div>
    </Section>
  );
}

/** The real example that the build picked. A build without one shows nothing here. */
function Example({ meta }: { meta: BuildMeta }) {
  const example = meta.example;
  const office = useResource(`example:${example?.officeId}`, async () => {
    if (example == null) return null;
    return loadOffice(example.officeId);
  });
  if (example == null) return null;
  if (office.status === "loading") return <Loading />;
  if (office.status === "error") return <ErrorNote message={office.message} />;
  if (office.data == null) return null;
  return <ExampleTrail office={office.data} year={example.year} meta={meta} />;
}

/** The page for a new visitor: the five steps of public money, with one real example. */
export function GuideScreen({ meta }: { meta: BuildMeta }) {
  return (
    <>
      <Answer
        question="How do you follow the money?"
        sentences={[
          "Every office page follows public money in five steps: assigned, released, spent, who got it and what it built.",
          "A step with no public record shows as unknown.",
        ]}
      />
      <Example meta={meta} />
    </>
  );
}
