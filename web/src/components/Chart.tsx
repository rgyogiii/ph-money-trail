import { useEffect, useRef, useState } from "react";
import { type ChartOption } from "../lib/chartOptions";

// Not an import at the top: that would load the chart library with every page.
type ChartHandle = import("../echarts").ChartHandle;

/** A chart with a name for screen readers. The page beside it states the same figures as text or as links. */
export function Chart({
  label,
  option,
  onPick = null,
}: {
  /** What the chart shows, in one sentence. */
  label: string;
  /** What to draw. A new object draws again, so it comes from `useMemo`. */
  option: ChartOption;
  /** Receives the index of the clicked point. A chart either always or never has it. */
  onPick?: ((index: number) => void) | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<ChartHandle | null>(null);
  const [failed, setFailed] = useState(false);

  // The library arrives after the first render, so refs hold what to draw and what a click does by then.
  const latest = useRef({ option, onPick });
  latest.current = { option, onPick };

  useEffect(() => {
    let current = true;
    async function start() {
      try {
        const { startChart } = await import("../echarts");
        if (!current || box.current == null) return;
        const pick =
          latest.current.onPick == null
            ? null
            : (index: number) => latest.current.onPick?.(index);
        chart.current = startChart(box.current, latest.current.option, pick);
      } catch {
        // The words in place of the chart tell the visitor, and the rest of the page works without it.
        if (current) setFailed(true);
      }
    }
    function resize() {
      chart.current?.resize();
    }
    start();
    window.addEventListener("resize", resize);
    return () => {
      current = false;
      window.removeEventListener("resize", resize);
      chart.current?.stop();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.update(option);
  }, [option]);

  if (failed) {
    return (
      <p className="text-sm text-muted">
        The chart did not load. The figures are in the text.
      </p>
    );
  }
  // The height is fixed, so the page does not move when the library arrives.
  return (
    <div ref={box} role="img" aria-label={label} className="h-64 sm:h-72" />
  );
}
