import { INDEPENDENCE_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { hrefOf, type Route } from "../lib/route";
import { REPO_URL, SITE_NAME } from "../site";
import { useTheme } from "../theme";
import { OutLink, TextLink } from "./links";
import { SearchBox } from "./SearchBox";
import { ThemeSwitch } from "./ThemeSwitch";

/** The links of the navigation. `views` names the page of a link and the pages below it. */
const NAV = [
  {
    title: "Home",
    href: hrefOf({ view: "start", query: "" }),
    views: ["start", "budget"],
  },
  {
    title: "Patterns",
    href: hrefOf({ view: "flags", rule: null }),
    views: ["flags"],
  },
  {
    title: "Case files",
    href: hrefOf({ view: "cases" }),
    views: ["cases", "case"],
  },
  {
    title: "Sources and credits",
    href: hrefOf({ view: "sources" }),
    views: ["sources"],
  },
] as const satisfies ReadonlyArray<{
  title: string;
  href: string;
  views: ReadonlyArray<Route["view"]>;
}>;

/** The fixed links below the name. The line under a link marks the open page, as it does under a tab of a record. */
function Navigation({ route }: { route: Route }) {
  // The route of a search has the view of the start page, but it shows results, so no link is marked.
  const isSearch = route.view === "start" && route.query !== "";
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-x-5">
      {NAV.map(({ title, href, views }) => {
        let current: "page" | "true" | undefined;
        let look = "border-transparent text-muted hover:text-ink";
        if (!isSearch && views.some((view) => view === route.view)) {
          // A page below the link, such as one rule, is in its section but is not the page of the link.
          current = hrefOf(route) === href ? "page" : "true";
          look = "border-accent text-ink";
        }
        return (
          <a
            key={href}
            href={href}
            aria-current={current}
            className={`border-b-2 py-2 text-sm font-medium ${look}`}
          >
            {title}
          </a>
        );
      })}
    </nav>
  );
}

/** The end of every screen: what the amounts are, who published the data, and the code. */
function Footer() {
  return (
    <footer className="space-y-2 border-t border-line py-6 text-sm text-muted">
      <p>
        Every amount comes from a public record. A missing value is shown as
        unknown, never as zero.
      </p>
      <p>
        The data comes from public records that the volunteers of{" "}
        <OutLink href="https://bettergov.ph">BetterGov.ph</OutLink> collected,
        cleaned and published. BetterGov.ph did not review this project and does
        not endorse it.
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <TextLink href={hrefOf({ view: "sources" })}>
          Sources and credits
        </TextLink>
        <OutLink href={REPO_URL}>Code and rule definitions</OutLink>
      </p>
    </footer>
  );
}

/**
 * The frame of every screen. The first row of the header has the name, the search and the switch for the dark mode. The
 * second row has the fixed links and the notice. The footer has the credit.
 */
export function Frame({
  route,
  children,
}: {
  /** The route of the screen. The search box holds the words of a route that has them. */
  route: Route;
  children: ReactNode;
}) {
  const theme = useTheme();
  const query = route.view === "start" ? route.query : "";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 sm:px-6">
      <header className="space-y-2 border-b border-line pt-4">
        {/* On a phone the search takes a row of its own below the name and the switch. */}
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={hrefOf({ view: "start", query: "" })}
            className="inline-flex items-center gap-2 text-lg font-semibold"
          >
            <img
              src={theme === "dark" ? "./logo-dark.png" : "./logo-light.png"}
              alt=""
              aria-hidden="true"
              className="size-9 shrink-0 object-contain"
            />
            <span>{SITE_NAME}</span>
          </a>
          <div className="max-sm:order-last max-sm:w-full sm:ml-auto sm:max-w-md sm:grow">
            {/* The frame stays while the screens change, so the key gives each address a closed box with its own words. */}
            <SearchBox key={hrefOf(route)} query={query} />
          </div>
          <div className="max-sm:ml-auto">
            <ThemeSwitch />
          </div>
        </div>
        {/* The line of the open page lies on the line below the header. */}
        <div className="-mb-px flex flex-wrap items-center justify-between gap-x-6">
          <Navigation route={route} />
          <p className="py-2 text-xs text-muted">{INDEPENDENCE_NOTICE}</p>
        </div>
      </header>
      {/* A new page gives the focus to the main part. A ring around the whole page would tell nothing. */}
      <main tabIndex={-1} className="grow space-y-8 py-8 outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
