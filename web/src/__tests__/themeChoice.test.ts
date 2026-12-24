import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const WEB = join(import.meta.dirname, "..", "..");
const STORAGE_KEY = "ph-money-trail.theme.v1";

type Mode = "light" | "dark";

/** Runs a plain script of the public folder, as a `script` element does. */
function run(file: string) {
  new Function(readFileSync(join(WEB, "public", file), "utf8"))();
}

/** Runs the two scripts in the order of the page. */
function loadPage() {
  run("theme.js");
  run("theme-choice.js");
}

/** Gives the page a system setting, and returns a function that changes it. */
function stubSystem(start: Mode): (next: Mode) => void {
  const listeners: Array<(event: { matches: boolean }) => void> = [];
  const media = {
    matches: start === "dark",
    addEventListener(_type: string, listener: (typeof listeners)[number]) {
      listeners.push(listener);
    },
    addListener(listener: (typeof listeners)[number]) {
      listeners.push(listener);
    },
  };
  vi.stubGlobal("matchMedia", () => media);
  return (next) => {
    media.matches = next === "dark";
    for (let i = 0, len = listeners.length; i < len; i++) {
      listeners[i]?.(media);
    }
  };
}

function mode(): string | undefined {
  return document.documentElement.dataset.theme;
}

function store(value: string | null) {
  if (value == null) window.localStorage.removeItem(STORAGE_KEY);
  else window.localStorage.setItem(STORAGE_KEY, value);
}

function resetPage() {
  delete document.documentElement.dataset.theme;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
}

beforeEach(resetPage);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetPage();
});

describe("the stored mode before the first paint", () => {
  it.each([
    { stored: "dark", system: "light" as const },
    { stored: "light", system: "dark" as const },
  ])(
    "shows the stored $stored mode on a $system system",
    ({ stored, system }) => {
      stubSystem(system);
      store(stored);

      loadPage();

      expect(mode()).toBe(stored);
    },
  );

  it.each(["blue", "Dark", ""])(
    "keeps the mode of the system for the stored value '%s'",
    (stored) => {
      const change = stubSystem("dark");
      store(stored);

      loadPage();
      expect(mode()).toBe("dark");

      change("light");
      expect(mode()).toBe("light");
    },
  );

  it("follows the system when nothing is stored", () => {
    const change = stubSystem("dark");

    loadPage();
    expect(mode()).toBe("dark");

    change("light");
    expect(mode()).toBe("light");
  });

  it.each([
    { asked: "dark", stored: "light" as const },
    { asked: "light", stored: "dark" as const },
  ])(
    "takes ?theme=$asked over the stored $stored mode, also after a change of the system",
    ({ asked, stored }) => {
      const change = stubSystem(stored);
      store(stored);
      window.history.replaceState(null, "", `/?theme=${asked}`);

      loadPage();
      expect(mode()).toBe(asked);

      change("dark");
      change("light");
      expect(mode()).toBe(asked);
    },
  );

  it("takes the stored mode when ?theme names no mode", () => {
    stubSystem("light");
    store("dark");
    window.history.replaceState(null, "", "/?theme=blue");

    loadPage();

    expect(mode()).toBe("dark");
  });

  it.each([
    { atLoad: null, later: "light", expected: "light" },
    { atLoad: "dark", later: "light", expected: "light" },
    { atLoad: "light", later: null, expected: "dark" },
  ])(
    "reads the stored choice again on a change of the system: '$atLoad', then '$later'",
    ({ atLoad, later, expected }) => {
      const change = stubSystem("light");
      store(atLoad);
      loadPage();

      store(later);
      change("dark");

      expect(mode()).toBe(expected);
    },
  );
});

describe("the stored mode in a limited browser", () => {
  it("keeps the mode of the system when the storage refuses a read", () => {
    const change = stubSystem("dark");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("No storage.", "SecurityError");
    });

    expect(loadPage).not.toThrow();
    expect(mode()).toBe("dark");
    expect(() => change("light")).not.toThrow();
    expect(mode()).toBe("light");
  });

  it("raises no error when the browser refuses any use of localStorage", () => {
    const change = stubSystem("dark");
    const original = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("No storage.", "SecurityError");
      },
    });

    try {
      expect(loadPage).not.toThrow();
      expect(mode()).toBe("dark");
      expect(() => change("light")).not.toThrow();
      expect(mode()).toBe("light");
    } finally {
      if (original == null) Reflect.deleteProperty(window, "localStorage");
      else Object.defineProperty(window, "localStorage", original);
    }
  });

  it("sets the stored mode again after a change on a browser with only addListener", () => {
    // Safari before 14 has no `addEventListener` on the result of `matchMedia`.
    const listeners: Array<() => void> = [];
    const media = {
      matches: false,
      addListener(listener: () => void) {
        listeners.push(listener);
      },
    };
    vi.stubGlobal("matchMedia", () => media);
    store("light");

    expect(loadPage).not.toThrow();
    media.matches = true;
    for (let i = 0, len = listeners.length; i < len; i++) listeners[i]?.();

    // One listener of `theme.js` and one of `theme-choice.js`.
    expect(listeners).toHaveLength(2);
    expect(mode()).toBe("light");
  });

  it.each([
    { stored: "dark", expected: "dark" },
    { stored: null, expected: undefined },
  ])(
    "raises no error without matchMedia, with '$stored' stored",
    ({ stored, expected }) => {
      vi.stubGlobal("matchMedia", undefined);
      store(stored);

      expect(loadPage).not.toThrow();
      expect(mode()).toBe(expected);
    },
  );
});

describe("index.html", () => {
  it("loads theme.js, then theme-choice.js, both before the module script", () => {
    const page = new DOMParser().parseFromString(
      readFileSync(join(WEB, "index.html"), "utf8"),
      "text/html",
    );
    const scripts = [...page.querySelectorAll("script")];
    const sources = scripts.map((script) => script.getAttribute("src"));
    const theme = sources.indexOf("./theme.js");
    const choice = sources.indexOf("./theme-choice.js");
    const app = scripts.findIndex((script) => script.type === "module");

    expect(theme).toBeGreaterThanOrEqual(0);
    expect(choice).toBe(theme + 1);
    expect(app).toBeGreaterThan(choice);
    // A plain script with no delay runs before the first paint.
    const script = scripts[choice];
    expect(script?.type).toBe("");
    expect(script?.hasAttribute("defer")).toBe(false);
    expect(script?.hasAttribute("async")).toBe(false);
  });
});
