import { type ShareSpread } from "@ph-money-trail/pipeline/model/shares";
import { describe, expect, it } from "vitest";
import { dotOption, spreadOption, trendOption } from "../chartOptions";
import { type MoneyTrend, type MoneyYear } from "../moneyTrend";
import {
  type DepartmentComparison,
  type DepartmentPoint,
} from "../whereToLook";

const BILLION = 1_000_000_000;
const ACCENT = "var(--color-accent)";
const MARKUP = "<img src=x onerror=alert(1)>";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != null;
}

function isFunction(
  value: unknown,
): value is (...args: Array<unknown>) => unknown {
  return typeof value === "function";
}

/** Reads a value deep inside an option. A list is read with a number. */
function read(value: unknown, ...path: Array<string | number>): unknown {
  let current = value;
  for (const key of path) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
}

function listAt(
  value: unknown,
  ...path: Array<string | number>
): Array<unknown> {
  const found = read(value, ...path);
  if (!Array.isArray(found)) throw new Error(`no list at ${path.join(".")}`);
  return found;
}

/** One series of an option, which holds one series or a list of them. */
function seriesOf(option: unknown, index = 0): unknown {
  const series = read(option, "series");
  const all: Array<unknown> = Array.isArray(series) ? series : [series];
  return all[index];
}

function call(
  option: unknown,
  path: Array<string>,
  argument: unknown,
): unknown {
  const formatter = read(option, ...path);
  if (!isFunction(formatter)) {
    throw new Error(`no function at ${path.join(".")}`);
  }
  return formatter(argument);
}

function tooltip(option: unknown, params: unknown): unknown {
  return call(option, ["tooltip", "formatter"], params);
}

function box(option: unknown, params: unknown): HTMLElement {
  const result = tooltip(option, params);
  if (!(result instanceof HTMLElement)) throw new Error("no tooltip element");
  return result;
}

function point(
  index: number,
  changes: Partial<DepartmentPoint> = {},
): DepartmentPoint {
  return {
    id: `0${index}`,
    name: `Department of Example ${index}`,
    short: `E${index}`,
    href: `#/department/0${index}/2024`,
    share: 0.5,
    unpaid: (10 - index) * BILLION,
    ...changes,
  };
}

function departments(
  points: Array<DepartmentPoint>,
  typical = 0.75,
): DepartmentComparison {
  return { points, typical, unpaid: 20 * BILLION, leftOut: 0 };
}

function sharing(...shares: Array<number>): DepartmentComparison {
  return departments(shares.map((share, i) => point(i, { share })));
}

function moneyYear(
  year: number,
  assigned: number | null,
  paid: number | null,
): MoneyYear {
  const pesos = (value: number | null) =>
    value == null ? null : value * BILLION;
  return { year, assigned: pesos(assigned), paid: pesos(paid) };
}

function trendOf(...rows: Array<MoneyYear>): MoneyTrend {
  return { rows, title: "Sample title" };
}

/** 2023 is not known. */
const TREND = trendOf(
  moneyYear(2022, 10, 9),
  moneyYear(2023, null, null),
  moneyYear(2024, 20, 12),
);

const SPREAD: ShareSpread = {
  typical: 0.55,
  count: 45,
  groups: [1, 0, 2, 3, 4, 14, 6, 7, 5, 3],
};

const WORDS = { axis: "Share paid out", nouns: "agencies" };

describe("dotOption", () => {
  it("draws one dot for each point, in the order of the points", () => {
    const option = dotOption(
      departments([
        point(0, { share: 0.4, unpaid: 60 }),
        point(1, { share: 0.9, unpaid: 30 }),
        point(2, { share: 0.6, unpaid: 20 }),
      ]),
    );

    expect(read(seriesOf(option), "type")).toBe("scatter");
    expect(
      listAt(seriesOf(option), "data").map((item) => read(item, "value")),
    ).toEqual([
      [0.4, 60],
      [0.9, 30],
      [0.6, 20],
    ]);
  });

  it.each([
    { shares: [0.43, 0.8, 0.9], min: 0.4, max: 1 },
    { shares: [0.4, 0.8, 0.9], min: 0.4, max: 1 },
    { shares: [0.07, 0.8, 0.9], min: 0, max: 1 },
    { shares: [0.62, 0.8, 1], min: 0.6, max: 1 },
    { shares: [0.62, 0.8, 1.03], min: 0.6, max: 1.1 },
    { shares: [0.62, 0.8, 1.1], min: 0.6, max: 1.1 },
  ])("runs the share axis from $min to $max for $shares", (sample) => {
    const option = dotOption(sharing(...sample.shares));

    expect(read(option, "xAxis", "min")).toBeCloseTo(sample.min);
    expect(read(option, "xAxis", "max")).toBeCloseTo(sample.max);
  });

  it("names only the first five dots, with their short names", () => {
    const points = [0, 1, 2, 3, 4, 5, 6].map((i) => point(i));

    const data = listAt(seriesOf(dotOption(departments(points))), "data");

    expect(data.map((item) => read(item, "label", "show"))).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(
      data.slice(0, 5).map((item) => read(item, "label", "formatter")),
    ).toEqual(["E0", "E1", "E2", "E3", "E4"]);
  });

  it("puts a dashed line at the typical share", () => {
    const option = dotOption(departments([point(0), point(1), point(2)]));
    const line = read(seriesOf(option), "markLine");

    expect(read(line, "data", 0, "xAxis")).toBe(0.75);
    expect(read(line, "lineStyle", "type")).toBe("dashed");
    expect(read(line, "label", "formatter")).toBe("Typical: 75%");
  });

  it("tells the name and the amounts of a dot", () => {
    const option = dotOption(
      departments([
        point(0),
        point(1, { share: 0.53, unpaid: 8 * BILLION }),
        point(2),
      ]),
    );

    const text = box(option, { dataIndex: 1 }).textContent;

    expect(text).toContain("Department of Example 1");
    expect(text).toContain("53% paid out");
    expect(text).toContain("₱8 billion not paid out");
  });

  it("writes a name with markup as text", () => {
    const option = dotOption(departments([point(0, { name: MARKUP })]));

    const shown = box(option, { dataIndex: 0 });

    expect(shown.textContent).toContain(MARKUP);
    expect(shown.querySelector("img")).toBeNull();
  });

  it.each([-1, 3])("has no tooltip for the index %i", (dataIndex) => {
    const option = dotOption(departments([point(0), point(1), point(2)]));

    expect(tooltip(option, { dataIndex })).toBe("");
  });
});

describe("trendOption", () => {
  function dataOf(trend: MoneyTrend, series: number): Array<unknown> {
    return listAt(seriesOf(trendOption(trend, 2024), series), "data");
  }

  it("stacks the unpaid money on the paid money", () => {
    const option = trendOption(TREND, 2024);
    const stack = read(seriesOf(option, 0), "stack");

    expect(dataOf(TREND, 0)).toEqual([9 * BILLION, null, 12 * BILLION]);
    expect(dataOf(TREND, 1)).toEqual([1 * BILLION, null, 8 * BILLION]);
    expect(typeof stack).toBe("string");
    expect(read(seriesOf(option, 1), "stack")).toBe(stack);
  });

  it("keeps a known amount of 0 apart from an unknown year", () => {
    const trend = trendOf(moneyYear(2023, 10, 0), moneyYear(2024, 20, 20));

    expect(dataOf(trend, 0)).toEqual([0, 20 * BILLION]);
    expect(dataOf(trend, 1)).toEqual([10 * BILLION, 0]);
  });

  it("gives a negative second value when more was paid than assigned", () => {
    const trend = trendOf(moneyYear(2023, 10, 12), moneyYear(2024, 20, 15));

    expect(dataOf(trend, 1)).toEqual([-2 * BILLION, 5 * BILLION]);
    // By default the library stacks a negative value apart from the positive one below it.
    expect(read(seriesOf(trendOption(trend, 2024), 1), "stackStrategy")).toBe(
      "all",
    );
  });

  /** 2020 has only an assigned amount, and 2021 has only a paid amount. */
  const PARTIAL = trendOf(
    { year: 2020, assigned: 158_000_000, paid: null },
    { year: 2021, assigned: null, paid: 158_000_000 },
  );

  it("draws the known amount of a year and no gap without both", () => {
    expect(dataOf(PARTIAL, 0)).toEqual([null, 158_000_000]);
    expect(dataOf(PARTIAL, 1)).toEqual([null, null]);
    expect(dataOf(PARTIAL, 2)).toEqual([158_000_000, null]);
  });

  it.each([
    {
      dataIndex: 0,
      year: "2020",
      assigned: "Assigned: ₱158 million",
      paid: "Paid out: Unknown",
    },
    {
      dataIndex: 1,
      year: "2021",
      assigned: "Assigned: Unknown",
      paid: "Paid out: ₱158 million",
    },
  ])("tells the one known amount of $year", (sample) => {
    const option = trendOption(PARTIAL, 2021);

    const text = box(option, [{ dataIndex: sample.dataIndex }]).textContent;

    expect(text).toContain(sample.year);
    expect(text).toContain(sample.assigned);
    expect(text).toContain(sample.paid);
  });

  it.each([
    { line: "paid", series: 0 },
    { line: "assigned", series: 1 },
  ])("moves the label of the $line line clear of the other", ({ series }) => {
    const option = trendOption(TREND, 2024);

    expect(read(seriesOf(option, series), "labelLayout")).toEqual({
      moveOverlap: "shiftY",
    });
  });

  it.each([
    { shown: 2024, labels: ["2022", "2023", "{shown|2024}"] },
    { shown: 2022, labels: ["{shown|2022}", "2023", "2024"] },
    { shown: 2019, labels: ["2022", "2023", "2024"] },
  ])("marks only the year $shown on the axis", ({ shown, labels }) => {
    const option = trendOption(TREND, shown);

    expect(
      listAt(option, "xAxis", "data").map((year) =>
        call(option, ["xAxis", "axisLabel", "formatter"], year),
      ),
    ).toEqual(labels);
  });

  /** One known row for each year from the first one. */
  function yearsFrom(first: number, count: number): MoneyTrend {
    return trendOf(
      ...Array.from({ length: count }, (_, i) => moneyYear(first + i, 10, 9)),
    );
  }

  it.each([
    {
      first: 2016,
      count: 10,
      shown: 2024,
      labels: ["2016", "2018", "2020", "2022", "2024"],
    },
    {
      first: 2016,
      count: 10,
      shown: 2025,
      labels: ["2017", "2019", "2021", "2023", "2025"],
    },
    {
      first: 2020,
      count: 6,
      shown: 2024,
      labels: ["2020", "2021", "2022", "2023", "2024", "2025"],
    },
    {
      first: 2019,
      count: 7,
      shown: 2024,
      labels: ["2020", "2022", "2024"],
    },
    {
      first: 2014,
      count: 12,
      shown: 2025,
      labels: ["2015", "2017", "2019", "2021", "2023", "2025"],
    },
    {
      first: 2013,
      count: 13,
      shown: 2020,
      labels: ["2014", "2017", "2020", "2023"],
    },
  ])("labels $labels of $count years with $shown shown", (sample) => {
    const option = trendOption(
      yearsFrom(sample.first, sample.count),
      sample.shown,
    );

    const labelled = listAt(option, "xAxis", "data").filter(
      (_, index) =>
        call(option, ["xAxis", "axisLabel", "interval"], index) === true,
    );

    expect(labelled).toEqual(sample.labels);
  });

  it("tells the amounts of a year", () => {
    const text = box(trendOption(TREND, 2024), [{ dataIndex: 0 }]).textContent;

    expect(text).toContain("2022");
    expect(text).toContain("Assigned: ₱10 billion");
    expect(text).toContain("Paid out: ₱9 billion");
  });

  it("says that a year is unknown", () => {
    const text = box(trendOption(TREND, 2024), [{ dataIndex: 1 }]).textContent;

    expect(text).toContain("2023");
    expect(text).toContain("Unknown");
    expect(text).not.toContain("₱");
  });

  it.each([-1, 3])("has no tooltip for the index %i", (dataIndex) => {
    expect(tooltip(trendOption(TREND, 2024), [{ dataIndex }])).toBe("");
  });
});

describe("spreadOption", () => {
  it("draws ten bars in the middle of their groups", () => {
    const data = listAt(seriesOf(spreadOption(SPREAD, 0.53, WORDS)), "data");

    expect(data).toHaveLength(10);
    SPREAD.groups.forEach((count, i) => {
      expect(read(data[i], "value", 0)).toBeCloseTo((i + 0.5) / 10);
      expect(read(data[i], "value", 1)).toBe(count);
    });
  });

  it.each([
    { own: 0, group: 0 },
    { own: 0.099, group: 0 },
    { own: 0.1, group: 1 },
    { own: 0.53, group: 5 },
    { own: 0.9, group: 9 },
    { own: 1, group: 9 },
    { own: 1.4, group: 9 },
  ])("colours only bar $group for a share of $own", ({ own, group }) => {
    const data = listAt(seriesOf(spreadOption(SPREAD, own, WORDS)), "data");

    const accented = data.flatMap((item, i) =>
      read(item, "itemStyle", "color") === ACCENT ? [i] : [],
    );

    expect(accented).toEqual([group]);
  });

  it.each([
    { index: 5, range: "50% to 60%", count: "Number of agencies: 14" },
    { index: 0, range: "0% to 10%", count: "Number of agencies: 1" },
    { index: 1, range: "10% to 20%", count: "Number of agencies: 0" },
    { index: 8, range: "80% to 90%", count: "Number of agencies: 5" },
    { index: 9, range: "90% or more", count: "Number of agencies: 3" },
  ])("tells the range and the count of bar $index", (sample) => {
    const option = spreadOption(SPREAD, 0.53, WORDS);

    const text = box(option, { dataIndex: sample.index }).textContent;

    expect(text).toContain(sample.range);
    expect(text).toContain(sample.count);
  });

  it.each([-1, 10])("has no tooltip for the index %i", (dataIndex) => {
    expect(tooltip(spreadOption(SPREAD, 0.53, WORDS), { dataIndex })).toBe("");
  });
});

/** Every value of a property with a colour in its name, at any depth. */
function coloursIn(value: unknown): Array<unknown> {
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    /color$/i.test(key) ? [child] : coloursIn(child),
  );
}

describe("the colours of the charts", () => {
  const THEMED =
    /^(var\(--[\w-]+\)|color-mix\(in srgb, var\(--[\w-]+\)( \d+%)?, var\(--[\w-]+\)( \d+%)?\))$/;

  it.each([
    {
      chart: "dot chart",
      option: dotOption(departments([point(0), point(1), point(2)])),
    },
    { chart: "trend", option: trendOption(TREND, 2024) },
    { chart: "spread", option: spreadOption(SPREAD, 0.53, WORDS) },
  ])("are variables of the theme in the $chart", ({ option }) => {
    const colours = coloursIn(option);

    expect(colours.length).toBeGreaterThan(0);
    for (const colour of colours) expect(colour).toMatch(THEMED);
  });
});
