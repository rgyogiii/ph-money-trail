import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SourceNote } from "../facts";

afterEach(() => {
  cleanup();
});

describe("the place in the source of a SourceNote", () => {
  it.each([
    {
      label: "that ends with a period",
      locator: "Rule: A sample definition.",
      shown: "Rule: A sample definition.",
    },
    {
      label: "with no period",
      locator: "Page 424 of the report",
      shown: "Page 424 of the report.",
    },
  ])("ends with one period for a place $label", ({ locator, shown }) => {
    render(<SourceNote source="coa" date="" locator={locator} />);

    expect(screen.getByText(shown)).toBeTruthy();
    expect(screen.queryByText(`${shown}.`)).toBeNull();
  });
});
