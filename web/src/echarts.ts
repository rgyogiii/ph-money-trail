/**
 * The chart library. It is large, so `Chart` loads this module only when a page shows a chart.
 * It registers only the parts that the charts use, which keeps the rest of the library out of the build.
 */
import {
  BarChart,
  type BarSeriesOption,
  LineChart,
  type LineSeriesOption,
  ScatterChart,
  type ScatterSeriesOption,
} from "echarts/charts";
import {
  GridComponent,
  type GridComponentOption,
  MarkLineComponent,
  type MarkLineComponentOption,
  TooltipComponent,
  type TooltipComponentOption,
} from "echarts/components";
import { type ComposeOption, init, use } from "echarts/core";
import { LabelLayout } from "echarts/features";
import { SVGRenderer } from "echarts/renderers";

use([
  BarChart,
  LineChart,
  ScatterChart,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
  // Without it, the library ignores `labelLayout` with no error, and labels print over each other.
  LabelLayout,
  SVGRenderer,
]);

/** What a chart draws. */
export type ChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | ScatterSeriesOption
  | GridComponentOption
  | MarkLineComponentOption
  | TooltipComponentOption
>;

/** A chart on the page. */
export interface ChartHandle {
  /** Draws something else in the same place. */
  update(option: ChartOption): void;
  /** Fits the chart to its element. */
  resize(): void;
  /** Removes the chart. */
  stop(): void;
}

/**
 * Draws a chart inside an element.
 * The SVG renderer passes colours such as `var(--color-ink)` on to the page, so the charts follow the light and the
 * dark mode without a new drawing.
 */
export function startChart(
  element: HTMLElement,
  option: ChartOption,
  /** Receives the index of the clicked point, or `null` for a chart with nothing to open. */
  onPick: ((index: number) => void) | null,
): ChartHandle {
  const chart = init(element, null, { renderer: "svg" });
  chart.setOption(option);
  if (onPick != null) {
    chart.on("click", ({ dataIndex }) => onPick(dataIndex));
  }
  return {
    update: (next) => chart.setOption(next, { notMerge: true }),
    resize: () => chart.resize(),
    stop: () => chart.dispose(),
  };
}
