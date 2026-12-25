import { INDEPENDENCE_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { hrefOf, type Route } from "../lib/route";
import { REPO_URL, SITE_NAME } from "../site";
import { SearchBox } from "./SearchBox";
import { ThemeSwitch } from "./ThemeSwitch";
import { OutLink, TextLink } from "./ui";

const NAV = [
  { title: "Patterns", href: hrefOf({ view: "flags", rule: null }) },
  { title: "Case files", href: hrefOf({ view: "cases" }) },
  { title: "Sources and credits", href: hrefOf({ view: "sources" }) },
] as const;

/** The end of every screen: what the amounts are, who published the data, and the code. */
function Footer() {
  return (
    <footer className="space-y-2 border-t border-line py-6 text-sm text-muted">
      <p>{INDEPENDENCE_NOTICE}</p>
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
 * The frame of every screen. The header has the name and the three fixed links at the left, and the search and the
 * switch for the dark mode at the right. The footer has the credit.
 */
export function Frame({
  route,
  children,
}: {
  /** The route of the screen. The search box holds the words of a route that has them. */
  route: Route;
  children: ReactNode;
}) {
  const query = route.view === "start" ? route.query : "";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 sm:px-6">
      <header className="space-y-2 border-b border-line py-4">
        {/* On a wide screen everything stands in one row. On a small one the links and the search go below the name. */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <a
            href={hrefOf({ view: "start", query: "" })}
            className="text-lg font-semibold"
          >
            {SITE_NAME}
          </a>
          <nav
            aria-label="Main"
            className="flex flex-wrap gap-x-4 gap-y-1 max-sm:order-1 max-sm:w-full"
          >
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-muted underline hover:text-ink"
              >
                {item.title}
              </a>
            ))}
          </nav>
          <div className="max-lg:order-last max-lg:w-full lg:ml-auto lg:max-w-md lg:grow">
            {/* The frame stays while the screens change, so the key gives each address a closed box with its own words. */}
            <SearchBox key={hrefOf(route)} query={query} />
          </div>
          <div className="max-lg:ml-auto lg:-ml-3">
            <ThemeSwitch />
          </div>
        </div>
        <p className="text-sm font-medium text-muted">{INDEPENDENCE_NOTICE}</p>
      </header>
      {/* A new page gives the focus to the main part. A ring around the whole page would tell nothing. */}
      <main tabIndex={-1} className="grow space-y-8 py-8 outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
