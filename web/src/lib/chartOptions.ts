/** What each chart draws. Every colour is a variable of the theme, so a chart follows the light and the dark mode. */
import {
  formatPercent,
  formatPesos,
} from "@ph-money-trail/pipeline/model/format";
import {
  groupOfShare,
  SHARE_GROUPS,
  type ShareSpread,
} from "@ph-money-trail/pipeline/model/shares";
import { type MoneyTrend, type MoneyYear } from "./moneyTrend";
import { type DepartmentComparison, type DepartmentPoint } from "./whereToLook";
import { paidWords } from "./words";

/**
 * What a chart draws. An import at the top of a file, even one of only a type, would load the chart library with every
 * page. This form leaves nothing behind in the build.
 */
export type ChartOption = import("../echarts").ChartOption;

const COLOURS = {
  accent: "var(--color-accent)",
  card: "var(--color-card)",
  ink: "var(--color-ink)",
  line: "var(--color-line)",
  muted: "var(--color-muted)",
  /** The bars that only give context. */
  quiet: "color-mix(in srgb, var(--color-muted) 40%, var(--color-card))",
} as const;

const FONT = '"Mona Sans Variable", system-ui, sans-serif';

/** How many of the largest dots have a name beside them. The tooltip names every dot. */
const NAMED_DOTS = 5;

/** How many years fit side by side below the narrowest chart. */
const YEAR_LABELS = 6;

/** The grid keeps the words of the axes inside the chart. */
const GRID = {
  left: 4,
  right: 20,
  top: 28,
  bottom: 4,
  outerBoundsMode: "same",
  outerBoundsContain: "all",
} as const;

const BASE = {
  // The answer stands in the title, so nothing has to move to be seen.
  animation: false,
  textStyle: { fontFamily: FONT },
} as const;

const AXIS_LINE = {
  axisTick: { show: false },
  axisLine: { lineStyle: { color: COLOURS.line } },
  splitLine: { show: false },
} as const;

const VALUE_AXIS = {
  type: "value",
  splitNumber: 4,
  axisTick: { show: false },
  axisLine: { show: false },
  splitLine: { lineStyle: { color: COLOURS.line } },
} as const;

const TOOLTIP = {
  confine: true,
  backgroundColor: COLOURS.card,
  borderColor: COLOURS.line,
  textStyle: { color: COLOURS.ink, fontSize: 13 },
  extraCssText: "max-width: 18rem; white-space: normal;",
} as const;

/** Makes the box of a tooltip. It writes text and no HTML, because the names come from the data. */
function tooltipBox(lines: ReadonlyArray<string>): HTMLElement {
  const box = document.createElement("div");
  for (const [index, line] of lines.entries()) {
    const row = document.createElement("div");
    row.textContent = line;
    if (index === 0) row.style.fontWeight = "600";
    box.append(row);
  }
  return box;
}

/** Reads which point a tooltip is about. A tooltip of a whole year receives a list with one entry for each line. */
function indexOf(params: unknown): number {
  const first: unknown = Array.isArray(params) ? params[0] : params;
  if (typeof first !== "object" || first == null) return -1;
  if (!("dataIndex" in first)) return -1;
  return typeof first.dataIndex === "number" ? first.dataIndex : -1;
}

/** A dashed line at the typical share, with its value. */
function typicalLine(typical: number) {
  return {
    silent: true,
    symbol: "none",
    lineStyle: { type: "dashed" as const, color: COLOURS.muted },
    label: {
      formatter: `Typical: ${formatPercent(typical)}`,
      color: COLOURS.muted,
    },
    data: [{ xAxis: typical }],
  };
}

function shareAxis(title: string, min: number, max: number) {
  return {
    type: "value",
    min,
    max,
    ...AXIS_LINE,
    name: title,
    nameLocation: "middle",
    nameGap: 28,
    nameTextStyle: { color: COLOURS.muted },
    axisLabel: {
      color: COLOURS.muted,
      hideOverlap: true,
      formatter: (value: number) => `${Math.round(value * 100)}%`,
    },
  } as const;
}

/** The look of one dot. The first one is the finding of the title, so it is larger and has the accent colour. */
function dotOf({ short, share, unpaid }: DepartmentPoint, index: number) {
  const isFirst = index === 0;
  return {
    value: [share, unpaid],
    symbolSize: isFirst ? 16 : 11,
    itemStyle: {
      color: isFirst ? COLOURS.accent : COLOURS.muted,
      borderColor: COLOURS.card,
      borderWidth: 2,
    },
    label: {
      show: index < NAMED_DOTS,
      formatter: short,
      position: isFirst ? ("right" as const) : ("top" as const),
      color: COLOURS.ink,
      fontWeight: isFirst ? 600 : 400,
    },
  };
}

/** One dot for each department: to the left it paid out a smaller share, and higher up it left more pesos unpaid. */
export function dotOption({
  points,
  typical,
}: DepartmentComparison): ChartOption {
  let smallest = 1;
  let largest = 1;
  for (const { share } of points) {
    smallest = Math.min(smallest, share);
    largest = Math.max(largest, share);
  }
  return {
    ...BASE,
    grid: GRID,
    tooltip: {
      ...TOOLTIP,
      trigger: "item",
      formatter: (params) => {
        const point = points[indexOf(params)];
        if (point == null) return "";
        return tooltipBox([
          point.name,
          paidWords(point.share),
          `${formatPesos(point.unpaid)} not paid out`,
        ]);
      },
    },
    xAxis: shareAxis(
      "Share of the assigned money that was paid out",
      Math.floor(smallest * 10) / 10,
      Math.ceil(largest * 10) / 10,
    ),
    yAxis: {
      ...VALUE_AXIS,
      axisLabel: { color: COLOURS.muted, formatter: formatPesos },
    },
    series: {
      type: "scatter",
      labelLayout: { hideOverlap: true },
      markLine: typicalLine(typical),
      // Without its own colours, a dot under the mouse vanishes: the library cannot lighten a CSS variable.
      emphasis: {
        scale: 1.4,
        itemStyle: { color: COLOURS.accent, borderColor: COLOURS.card },
      },
      data: points.map(dotOf),
    },
  };
}

/** The look of one line: its dots have a ring in the colour of the card. */
function lineLook(color: string) {
  return {
    type: "line",
    // The upper line adds the unpaid money to the paid money, so the area between the two lines is the gap.
    stack: "money",
    stackStrategy: "all",
    symbol: "circle",
    symbolSize: 8,
    lineStyle: { width: 2, color },
    itemStyle: { color, borderColor: COLOURS.card, borderWidth: 2 },
    emphasis: { disabled: true },
    // The two names at the end of the lines meet when a year is almost fully paid.
    labelLayout: { moveOverlap: "shiftY" },
  } as const;
}

function trendTooltip({ year, assigned, paid }: MoneyYear): HTMLElement {
  if (assigned == null && paid == null) {
    return tooltipBox([`${year}`, "Unknown"]);
  }
  return tooltipBox([
    `${year}`,
    `Assigned: ${assigned == null ? "Unknown" : formatPesos(assigned)}`,
    `Paid out: ${paid == null ? "Unknown" : formatPesos(paid)}`,
  ]);
}

/** The two lines, and clear bars as high as the chart, so a click anywhere above a year opens it. */
function trendSeries(rows: ReadonlyArray<MoneyYear>): ChartOption["series"] {
  const gaps = rows.map(({ assigned, paid }) =>
    assigned == null || paid == null ? null : assigned - paid,
  );
  return [
    {
      ...lineLook(COLOURS.accent),
      data: rows.map((row) => row.paid),
      endLabel: { show: true, formatter: "Paid out", color: COLOURS.ink },
    },
    {
      ...lineLook(COLOURS.muted),
      data: gaps,
      areaStyle: { color: COLOURS.accent, opacity: 0.1 },
      endLabel: { show: true, formatter: "Assigned", color: COLOURS.ink },
    },
    {
      type: "bar",
      data: rows.map((row) => row.assigned),
      barWidth: "100%",
      // More pixels than any chart is high. The chart cuts the bars at its edge.
      barMinHeight: 1000,
      itemStyle: { opacity: 0 },
      emphasis: { disabled: true },
    },
  ];
}

/** The assigned and the paid money by year, with the gap between them shaded. */
export function trendOption(
  { rows }: MoneyTrend,
  /** The year that the page shows. Its label is bold. */
  shown: number,
): ChartOption {
  const shownIndex = shown - (rows[0]?.year ?? shown);
  const step = Math.ceil(rows.length / YEAR_LABELS);
  return {
    ...BASE,
    grid: { ...GRID, top: 12, right: 72 },
    tooltip: {
      ...TOOLTIP,
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: COLOURS.muted } },
      formatter: (params) => {
        const row = rows[indexOf(params)];
        return row == null ? "" : trendTooltip(row);
      },
    },
    xAxis: {
      type: "category",
      data: rows.map((row) => `${row.year}`),
      ...AXIS_LINE,
      axisLabel: {
        color: COLOURS.muted,
        // Counts from the shown year, so its label always stands on the axis.
        interval: (index: number) => (index - shownIndex) % step === 0,
        formatter: (year: string) =>
          year === `${shown}` ? `{shown|${year}}` : year,
        rich: { shown: { color: COLOURS.ink, fontWeight: 600 } },
      },
    },
    yAxis: {
      ...VALUE_AXIS,
      axisLabel: { color: COLOURS.muted, formatter: formatPesos },
    },
    series: trendSeries(rows),
  };
}

/** How many offices have a share in each group. The group of this office has the accent colour. */
export function spreadOption(
  { groups, typical }: ShareSpread,
  /** The share of this office. */
  own: number,
  words: {
    /** What the share is, for the axis. */
    axis: string;
    /** The plural of what a bar counts, for example "agencies". */
    nouns: string;
  },
): ChartOption {
  const ownGroup = groupOfShare(own);
  const width = 1 / SHARE_GROUPS;
  return {
    ...BASE,
    grid: GRID,
    tooltip: {
      ...TOOLTIP,
      trigger: "item",
      formatter: (params) => {
        const index = indexOf(params);
        const count = groups[index];
        if (count == null) return "";
        const from = Math.round(index * width * 100);
        // The last bar also holds shares above 100%.
        let range = `${from}% or more`;
        if (index < SHARE_GROUPS - 1) {
          range = `${from}% to ${from + Math.round(width * 100)}%`;
        }
        return tooltipBox([range, `Number of ${words.nouns}: ${count}`]);
      },
    },
    xAxis: { ...shareAxis(words.axis, 0, 1), interval: 0.5 },
    yAxis: {
      ...VALUE_AXIS,
      minInterval: 1,
      axisLabel: { color: COLOURS.muted },
    },
    series: {
      type: "bar",
      cursor: "default",
      barWidth: "88%",
      emphasis: { disabled: true },
      markLine: typicalLine(typical),
      data: groups.map((count, index) => ({
        value: [(index + 0.5) * width, count],
        itemStyle: {
          color: index === ownGroup ? COLOURS.accent : COLOURS.quiet,
          borderRadius: [4, 4, 0, 0],
        },
      })),
    },
  };
}
