import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  InlineNameLink,
  NameLink,
  OutLink,
  TextButton,
  TextLink,
} from "../components/links";
import * as ui from "../components/ui";

afterEach(() => {
  cleanup();
});

/** Asserts that the last element of the link is a decorative icon. */
function expectIconAtEnd(link: HTMLElement) {
  const last = link.lastElementChild;
  expect(last?.getAttribute("aria-hidden")).toBe("true");
  expect(last?.querySelectorAll("svg")).toHaveLength(1);
}

/** The shape of the icon of a link: the `d` of each of its paths. */
function iconShape(link: HTMLElement): string {
  return [...link.querySelectorAll("svg path")]
    .map((path) => path.getAttribute("d") ?? "")
    .join(" ");
}

describe("TextLink", () => {
  it("ends with a decorative icon and keeps its text as its name", () => {
    render(<TextLink href="#/sources">Sample words</TextLink>);

    const link = screen.getByRole("link", { name: "Sample words" });
    expect(link.getAttribute("href")).toBe("#/sources");
    expectIconAtEnd(link);
  });

  it("passes the other properties of an anchor to the link", () => {
    const onClick = vi.fn();
    render(
      <TextLink href="#/sources" aria-current="page" onClick={onClick}>
        Sample words
      </TextLink>,
    );
    const link = screen.getByRole("link", { name: "Sample words" });

    fireEvent.click(link);

    expect(link.getAttribute("aria-current")).toBe("page");
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("OutLink", () => {
  it("opens a new tab with no referrer and ends with a decorative icon", () => {
    render(<OutLink href="https://example.com">Sample words</OutLink>);

    const link = screen.getByRole("link", { name: "Sample words" });
    expect(link.getAttribute("href")).toBe("https://example.com");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noreferrer noopener");
    expectIconAtEnd(link);
  });

  it("has another icon than a link inside the site", () => {
    render(
      <>
        <TextLink href="#/sources">Inside</TextLink>
        <OutLink href="https://example.com">Outside</OutLink>
      </>,
    );

    const inside = iconShape(screen.getByRole("link", { name: "Inside" }));
    const outside = iconShape(screen.getByRole("link", { name: "Outside" }));

    expect(inside).not.toBe("");
    expect(outside).not.toBe("");
    expect(outside).not.toBe(inside);
  });
});

describe("NameLink", () => {
  it("ends with a decorative icon, keeps its name and has no underline", () => {
    render(<NameLink href="#/office/a-00-001">Sample Office</NameLink>);

    const link = screen.getByRole("link", { name: "Sample Office" });
    expect(link.getAttribute("href")).toBe("#/office/a-00-001");
    expectIconAtEnd(link);
    expect(link.classList.contains("underline")).toBe(false);
  });
});

describe("InlineNameLink", () => {
  it("ends with a decorative icon, keeps its name and has no underline", () => {
    render(
      <InlineNameLink href="#/office/a-00-001">Sample Office</InlineNameLink>,
    );

    const link = screen.getByRole("link", { name: "Sample Office" });
    expect(link.getAttribute("href")).toBe("#/office/a-00-001");
    expectIconAtEnd(link);
    expect(link.classList.contains("underline")).toBe(false);
  });

  it("calls onClick when it is clicked", () => {
    const onClick = vi.fn();
    render(
      <InlineNameLink href="#/office/a-00-001" onClick={onClick}>
        Sample Office
      </InlineNameLink>,
    );

    fireEvent.click(screen.getByRole("link", { name: "Sample Office" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("has the icon of a name link and not the icon of a link inside text", () => {
    render(
      <>
        <InlineNameLink href="#/office/a-00-001">Inline</InlineNameLink>
        <NameLink href="#/office/a-00-001">Row</NameLink>
        <TextLink href="#/sources">Text</TextLink>
      </>,
    );

    const inline = iconShape(screen.getByRole("link", { name: "Inline" }));
    const row = iconShape(screen.getByRole("link", { name: "Row" }));
    const text = iconShape(screen.getByRole("link", { name: "Text" }));

    expect(inline).not.toBe("");
    expect(inline).toBe(row);
    expect(inline).not.toBe(text);
  });
});

describe("TextButton", () => {
  it("is a plain button that ends with a decorative icon and keeps its text as its name", () => {
    render(<TextButton>Sample words</TextButton>);

    const button = screen.getByRole("button", { name: "Sample words" });
    expect(button.getAttribute("type")).toBe("button");
    expectIconAtEnd(button);
  });

  it("calls onClick when it is clicked", () => {
    const onClick = vi.fn();
    render(<TextButton onClick={onClick}>Sample words</TextButton>);

    fireEvent.click(screen.getByRole("button", { name: "Sample words" }));

    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("the shared parts of ui", () => {
  it.each(["TextLink", "OutLink"])("no longer export %s", (name) => {
    expect(Object.keys(ui)).not.toContain(name);
  });
});
