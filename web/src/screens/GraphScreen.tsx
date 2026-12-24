import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  Answer,
  ErrorNote,
  Loading,
  Missing,
  RecordList,
  Section,
  TextLink,
} from "../components/ui";
import { loadContractor, loadOffice } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { graphAnswer } from "../lib/sentences";
import { defaultYear } from "../lib/trail";
import { countOf } from "../lib/words";

/** How many linked records the graph draws. More lines than this cannot be told apart. */
const MAX_NODES = 12;

/** The sizes of the drawing, in pixels. The width follows the screen, so the horizontal places are percentages. */
const SIZES = { row: 34, top: 24, minLine: 1, maxLine: 10, label: 26 } as const;

/** One record that the graph links to its centre. */
interface GraphNode {
  /** The record's id. */
  id: string;
  /** The record's name. */
  name: string;
  /** The address of the record's page. */
  href: string;
  /** The sum of the awards behind the link. */
  total: number;
  /** The count of the awards behind the link. */
  count: number;
}

/** What the graph screen draws. */
interface GraphData {
  /** The name of the record in the centre. */
  name: string;
  /** The address of the centre's page. */
  href: string;
  /** The year of the links, or `null` for every year. */
  year: number | null;
  /** The linked records, largest first. */
  nodes: Array<GraphNode>;
}

async function loadGraph(
  kind: "office" | "contractor",
  id: string,
  year: number | null,
): Promise<GraphData | null> {
  if (kind === "contractor") {
    const contractor = await loadContractor(id);
    if (contractor == null) return null;
    return {
      name: contractor.name,
      href: hrefOf({ view: "contractor", id }),
      year: null,
      nodes: contractor.offices.slice(0, MAX_NODES).map((office) => ({
        id: office.id,
        name: office.name,
        href: hrefOf({ view: "office", id: office.id, year: null }),
        total: office.total,
        count: office.count,
      })),
    };
  }
  const office = await loadOffice(id);
  if (office == null) return null;
  const shown = year ?? defaultYear(office);
  const entry = office.years.find((item) => item.year === shown) ?? null;
  const top = entry?.awards?.top ?? [];
  return {
    name: office.name,
    href: hrefOf({ view: "office", id, year: shown }),
    year: shown,
    nodes: top.slice(0, MAX_NODES).map((share) => ({
      id: share.id,
      name: share.name,
      href: hrefOf({ view: "contractor", id: share.id }),
      total: share.total,
      count: share.count,
    })),
  };
}

function shortName(name: string): string {
  if (name.length <= SIZES.label) return name;
  return `${name.slice(0, SIZES.label - 1)}…`;
}

/** The drawing: the record on the left, its linked records on the right, and a line as thick as the sum between them. */
function Drawing({ data, label }: { data: GraphData; label: string }) {
  const height = SIZES.top * 2 + data.nodes.length * SIZES.row;
  const middle = height / 2;
  const largest = data.nodes[0]?.total ?? 0;
  return (
    <svg
      role="img"
      aria-label={label}
      width="100%"
      height={height}
      className="block"
    >
      {data.nodes.map((node, index) => {
        const y = SIZES.top + index * SIZES.row + SIZES.row / 2;
        const share = largest > 0 ? node.total / largest : 0;
        const width = SIZES.minLine + share * (SIZES.maxLine - SIZES.minLine);
        return (
          <g key={node.id}>
            <title>{`${node.name}: ${formatPesos(node.total)}, ${countOf(node.count, "award")}`}</title>
            <line
              x1="6%"
              y1={middle}
              x2="40%"
              y2={y}
              className="stroke-accent"
              strokeOpacity={0.35}
              strokeWidth={width}
              strokeLinecap="round"
            />
            <circle cx="40%" cy={y} r={4} className="fill-accent" />
            <text x="40%" dx={10} y={y} dy={4} className="fill-ink text-xs">
              {shortName(node.name)}
            </text>
          </g>
        );
      })}
      <circle cx="6%" cy={middle} r={9} className="fill-ink" />
    </svg>
  );
}

/** The graph of one record. A visitor opens it from the record's page, never as a first screen. */
export function GraphScreen({
  kind,
  id,
  year,
}: {
  /** The kind of the record in the centre. */
  kind: "office" | "contractor";
  /** The id of the record in the centre. */
  id: string;
  /** For an office: the year of the address, or `null`. */
  year: number | null;
}) {
  const graph = useResource(`graph:${kind}:${id}:${year}`, () =>
    loadGraph(kind, id, year),
  );
  if (graph.status === "loading") return <Loading />;
  if (graph.status === "error") return <ErrorNote message={graph.message} />;
  const data = graph.data;
  if (data == null) return <Missing what={kind} />;
  const sentence = graphAnswer(data.name, kind, data.nodes.length, data.year);
  const others = kind === "office" ? "contractors" : "offices";
  return (
    <>
      <Answer
        about={data.name}
        question={`Which ${others} is this ${kind} linked to?`}
        sentences={[
          sentence,
          "A thicker line is a larger sum. A line shows awards in the records and nothing else.",
        ]}
      />
      <p className="text-sm">
        <TextLink href={data.href}>Back to the page of this {kind}</TextLink>
      </p>
      {data.nodes.length > 0 && (
        <div className="rounded-2xl border border-line p-3">
          <p className="pb-1 text-xs font-semibold wrap-anywhere">
            {data.name}
          </p>
          <Drawing data={data} label={sentence} />
        </div>
      )}
      <Section title="The same links as a list">
        <RecordList
          empty="The records hold no link to show."
          rows={data.nodes.map((node) => ({
            key: node.id,
            href: node.href,
            name: node.name,
            note: countOf(node.count, "award"),
            value: formatPesos(node.total),
          }))}
        />
      </Section>
    </>
  );
}
