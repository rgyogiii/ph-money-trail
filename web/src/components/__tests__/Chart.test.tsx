import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ChartHandle, type ChartOption } from "../../echarts";
import { Chart } from "../Chart";

type OnPick = ((index: number) => void) | null;

const echarts = vi.hoisted(() => ({
  startChart:
    vi.fn<
      (element: HTMLElement, option: object, onPick: OnPick) => ChartHandle
    >(),
}));

vi.mock("../../echarts", () => ({ startChart: echarts.startChart }));

const LABEL = "Bar chart of sample figures";
const FIRST: ChartOption = { series: { type: "bar", data: [1] } };
const SECOND: ChartOption = { series: { type: "bar", data: [2] } };

const handle = {
  update: vi.fn<ChartHandle["update"]>(),
  resize: vi.fn<ChartHandle["resize"]>(),
  stop: vi.fn<ChartHandle["stop"]>(),
};

beforeEach(() => {
  vi.clearAllMocks();
  echarts.startChart.mockReturnValue(handle);
});

afterEach(() => {
  cleanup();
});

/** Lets the chart library arrive. */
async function libraryArrives() {
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

async function chartStarts() {
  await waitFor(() => expect(echarts.startChart).toHaveBeenCalledTimes(1));
}

/** The click handler that the chart received. */
function givenPick(): OnPick | undefined {
  return echarts.startChart.mock.calls[0]?.[2];
}

describe("Chart", () => {
  it("updates the chart with a new option", async () => {
    const view = render(<Chart label={LABEL} option={FIRST} />);
    await chartStarts();
    expect(handle.update).not.toHaveBeenCalled();

    view.rerender(<Chart label={LABEL} option={SECOND} />);

    expect(handle.update).toHaveBeenCalledTimes(1);
    expect(handle.update).toHaveBeenCalledWith(SECOND);
    expect(echarts.startChart).toHaveBeenCalledTimes(1);
  });

  it("draws the newest option when it changes before the library arrives", async () => {
    const view = render(<Chart label={LABEL} option={FIRST} />);
    view.rerender(<Chart label={LABEL} option={SECOND} />);

    await chartStarts();

    expect(echarts.startChart.mock.calls[0]?.[1]).toBe(SECOND);
  });

  it("starts no chart after an unmount before the library arrives", async () => {
    const view = render(<Chart label={LABEL} option={FIRST} />);

    view.unmount();
    await libraryArrives();

    expect(echarts.startChart).not.toHaveBeenCalled();
  });

  it("leaves a stopped chart alone when the window changes size", async () => {
    const view = render(<Chart label={LABEL} option={FIRST} />);
    await chartStarts();

    view.unmount();
    window.dispatchEvent(new Event("resize"));

    expect(handle.stop).toHaveBeenCalledTimes(1);
    expect(handle.resize).not.toHaveBeenCalled();
  });

  it("takes no click without a handler", async () => {
    render(<Chart label={LABEL} option={FIRST} />);
    await chartStarts();

    expect(givenPick()).toBeNull();
  });

  it("gives a click to the handler of the latest render", async () => {
    const first = vi.fn<(index: number) => void>();
    const second = vi.fn<(index: number) => void>();
    const view = render(<Chart label={LABEL} option={FIRST} onPick={first} />);
    await chartStarts();
    view.rerender(<Chart label={LABEL} option={FIRST} onPick={second} />);

    act(() => givenPick()?.(3));

    expect(second).toHaveBeenCalledWith(3);
    expect(first).not.toHaveBeenCalled();
  });
});
