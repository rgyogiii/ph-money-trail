import { describe, expect, it } from "vitest";
import { hrefOf, parseRoute, type Route } from "../route";

const TABLE: Array<{ hash: string; route: Route }> = [
  { hash: "", route: { view: "start", query: "" } },
  { hash: "#", route: { view: "start", query: "" } },
  { hash: "#/", route: { view: "start", query: "" } },
  {
    hash: "#/search/luntian%20builders",
    route: { view: "start", query: "luntian builders" },
  },
  { hash: "#/search", route: { view: "start", query: "" } },
  { hash: "#/offices", route: { view: "find", kind: "office" } },
  { hash: "#/contractors", route: { view: "find", kind: "contractor" } },
  {
    hash: "#/office/a-07-001",
    route: { view: "office", id: "a-07-001", year: null },
  },
  {
    hash: "#/office/a-07-001/2024",
    route: { view: "office", id: "a-07-001", year: 2024 },
  },
  {
    hash: "#/contractor/c-0123456789",
    route: { view: "contractor", id: "c-0123456789" },
  },
  { hash: "#/places", route: { view: "places" } },
  {
    hash: "#/place/p-region-x-example-province",
    route: { view: "place", id: "p-region-x-example-province" },
  },
  { hash: "#/projects", route: { view: "projects" } },
  {
    hash: "#/projects/Example%202nd%20DEO",
    route: { view: "project-office", name: "Example 2nd DEO" },
  },
  { hash: "#/project/21AB0123", route: { view: "project", id: "21AB0123" } },
  { hash: "#/no-awards", route: { view: "no-awards" } },
  { hash: "#/patterns", route: { view: "flags", rule: null } },
  {
    hash: "#/patterns/split-awards",
    route: { view: "flags", rule: "split-awards" },
  },
  {
    hash: "#/graph/office/a-07-001",
    route: { view: "graph", kind: "office", id: "a-07-001", year: null },
  },
  {
    hash: "#/graph/office/a-07-001/2024",
    route: { view: "graph", kind: "office", id: "a-07-001", year: 2024 },
  },
  {
    hash: "#/graph/contractor/c-0123456789",
    route: {
      view: "graph",
      kind: "contractor",
      id: "c-0123456789",
      year: null,
    },
  },
  { hash: "#/cases", route: { view: "cases" } },
  { hash: "#/case/abc-123", route: { view: "case", id: "abc-123" } },
  { hash: "#/sources", route: { view: "sources" } },
  { hash: "#/departments", route: { view: "departments", year: null } },
  { hash: "#/departments/2024", route: { view: "departments", year: 2024 } },
  { hash: "#/how-to-follow-the-money", route: { view: "guide" } },
  { hash: "#/budget/2023", route: { view: "budget", year: 2023 } },
  {
    hash: "#/department/07/2024",
    route: { view: "department", id: "07", year: 2024 },
  },
  {
    hash: "#/department/07",
    route: { view: "department", id: "07", year: null },
  },
  {
    hash: "#/department/01-funds/2024",
    route: { view: "department", id: "01-funds", year: 2024 },
  },
  {
    hash: "#/contractor/c-1/from/a-18-001/2024",
    route: {
      view: "contractor",
      id: "c-1",
      from: { id: "a-18-001", year: 2024 },
    },
  },
  {
    hash: "#/contractor/c-1/from/a-18-001",
    route: {
      view: "contractor",
      id: "c-1",
      from: { id: "a-18-001", year: null },
    },
  },
];

describe("parseRoute", () => {
  it.each(TABLE)("reads the hash '$hash'", ({ hash, route }) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it.each([
    "#/office/a-07-001/20x4",
    "#/office/a-07-001/24",
    "#/office",
    "#/patterns/not-a-rule",
    "#/graph/place/p-x",
    "#/nothing",
    "#/sources/extra",
    "#/contractor/c-1/extra",
    "#/office/%E0%A4%A",
    "#/budget",
    "#/budget/abc",
    "#/department/07/2024/extra",
    "#/contractor/c-1/from",
    "#/contractor/c-1/to/a-18-001",
    "#/contractor/c-1/from/a-18-001/2024/extra",
    "#/departments/20x4",
    "#/departments/2024/x",
    "#/how-to-follow-the-money/x",
  ])("shows the not-found view for '%s'", (hash: string) => {
    expect(parseRoute(hash)).toEqual({ view: "not-found" });
  });

  it("gives a contractor with no origin no 'from' key", () => {
    expect(parseRoute("#/contractor/c-1")).toStrictEqual({
      view: "contractor",
      id: "c-1",
    });
  });
});

describe("hrefOf", () => {
  it.each<{ route: Route; href: string }>([
    { route: { view: "start", query: "" }, href: "#/" },
    {
      route: { view: "start", query: "luntian builders" },
      href: "#/search/luntian%20builders",
    },
    {
      route: { view: "office", id: "a-07-001", year: 2024 },
      href: "#/office/a-07-001/2024",
    },
    {
      route: { view: "office", id: "a-07-001", year: null },
      href: "#/office/a-07-001",
    },
    {
      route: { view: "project-office", name: "Example 2nd DEO" },
      href: "#/projects/Example%202nd%20DEO",
    },
    { route: { view: "flags", rule: null }, href: "#/patterns" },
    {
      route: { view: "flags", rule: "short-notice" },
      href: "#/patterns/short-notice",
    },
    { route: { view: "find", kind: "contractor" }, href: "#/contractors" },
    { route: { view: "not-found" }, href: "#/" },
    { route: { view: "budget", year: 2023 }, href: "#/budget/2023" },
    { route: { view: "departments", year: null }, href: "#/departments" },
    { route: { view: "departments", year: 2024 }, href: "#/departments/2024" },
    { route: { view: "guide" }, href: "#/how-to-follow-the-money" },
    {
      route: { view: "department", id: "07", year: 2024 },
      href: "#/department/07/2024",
    },
    {
      route: { view: "department", id: "07", year: null },
      href: "#/department/07",
    },
    { route: { view: "contractor", id: "c-1" }, href: "#/contractor/c-1" },
    {
      route: {
        view: "contractor",
        id: "c-1",
        from: { id: "a-18-001", year: 2024 },
      },
      href: "#/contractor/c-1/from/a-18-001/2024",
    },
    {
      route: {
        view: "contractor",
        id: "c-1",
        from: { id: "a-18-001", year: null },
      },
      href: "#/contractor/c-1/from/a-18-001",
    },
  ])("writes the link $href", ({ route, href }) => {
    expect(hrefOf(route)).toBe(href);
  });

  it.each(TABLE)(
    "writes a link that reads back as the route of '$hash'",
    ({ route }) => {
      expect(parseRoute(hrefOf(route))).toEqual(route);
    },
  );

  it.each<{ label: string; route: Route }>([
    {
      label: "an office name with a slash",
      route: { view: "project-office", name: "A/B Office" },
    },
    {
      label: "a search with a slash and a percent sign",
      route: { view: "start", query: "a/b 50%" },
    },
  ])("keeps $label through the link", ({ route }) => {
    expect(parseRoute(hrefOf(route))).toEqual(route);
  });
});
