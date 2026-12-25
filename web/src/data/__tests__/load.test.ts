import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NO_DATA =
  "The data did not load. Check your connection and load the page again.";

const META = {
  buckets: {
    offices: 1,
    contractors: 1,
    awards: 1,
    projects: 1,
    projectLists: 1,
  },
};

const OFFICE_ID = "o-0000000001";
const OFFICE = { id: OFFICE_ID, name: "Example Town Water Office" };
const BUNDLE = { [OFFICE_ID]: OFFICE };

function answer(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Replaces `fetch`: `meta.json` always loads, and each request of another file gets the next answer of the list.
 * It returns the addresses of those other requests.
 */
function serve(...answers: Array<Response | Error>): Array<string> {
  const asked: Array<string> = [];
  const queue = [...answers];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("data/meta.json")) return answer(META);
      asked.push(url);
      const next = queue.shift();
      if (next == null) throw new Error(`no answer for ${url}`);
      // An error in the list is a request with no answer, as `fetch` rejects with no connection.
      if (next instanceof Error) throw next;
      return next;
    }),
  );
  return asked;
}

/** The error of a request that fails, or `null` when it gives a value. */
function failureOf(request: Promise<unknown>): Promise<unknown> {
  return request.then(
    () => null,
    (error: unknown) => error,
  );
}

/** A loader with an empty request cache. */
function loader() {
  return import("../load");
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("an entry of a bundle", () => {
  it("is the record of its id", async () => {
    serve(answer(BUNDLE));
    const { loadOffice } = await loader();

    await expect(loadOffice(OFFICE_ID)).resolves.toEqual(OFFICE);
  });

  it.each([
    { name: "loadOffice", id: "constructor" },
    { name: "loadContractor", id: "toString" },
    { name: "loadProject", id: "hasOwnProperty" },
  ] as const)(
    "is null for $name of $id, which is no key of the bundle",
    async ({ name, id }) => {
      serve(answer({}));
      const load = await loader();

      await expect(load[name](id)).resolves.toBeNull();
    },
  );

  it("is null when the bundle does not exist", async () => {
    serve(answer({}, 404));
    const { loadOffice } = await loader();

    await expect(loadOffice(OFFICE_ID)).resolves.toBeNull();
  });
});

describe("a server error", () => {
  it.each([500, 503])(
    "of status %i rejects, and the next call asks for the file again",
    async (status) => {
      const asked = serve(answer({}, status), answer(BUNDLE));
      const { loadOffice } = await loader();

      const error = await failureOf(loadOffice(OFFICE_ID));

      expect(error).toBeInstanceOf(Error);
      expect(error).toHaveProperty("message", NO_DATA);
      await expect(loadOffice(OFFICE_ID)).resolves.toEqual(OFFICE);
      expect(asked).toHaveLength(2);
    },
  );

  it("is not kept for a file that every build writes", async () => {
    const asked = serve(answer({}, 500), answer([]));
    const { loadPlaces } = await loader();

    const error = await failureOf(loadPlaces());

    expect(error).toHaveProperty("message", NO_DATA);
    await expect(loadPlaces()).resolves.toEqual([]);
    expect(asked).toHaveLength(2);
  });

  it("rejects for a file of the contractor search too", async () => {
    serve(answer({}, 500));
    const { loadContractorShard } = await loader();

    const error = await failureOf(loadContractorShard("l"));

    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty("message", NO_DATA);
  });
});

/** An answer that stops in the middle of its JSON. */
function cutAnswer(): Response {
  return new Response('{"o-0000000001":', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("a request that gives no data", () => {
  it.each<{ label: string; failed: () => Response | Error }>([
    { label: "has no connection", failed: () => new TypeError("Failed") },
    { label: "has a cut body", failed: cutAnswer },
  ])(
    "rejects with the words for no data when it $label, and asks again",
    async ({ failed }) => {
      const asked = serve(failed(), answer(BUNDLE));
      const { loadOffice } = await loader();

      const error = await failureOf(loadOffice(OFFICE_ID));

      expect(error).toBeInstanceOf(Error);
      expect(error).toHaveProperty("message", NO_DATA);
      await expect(loadOffice(OFFICE_ID)).resolves.toEqual(OFFICE);
      expect(asked).toHaveLength(2);
    },
  );
});
