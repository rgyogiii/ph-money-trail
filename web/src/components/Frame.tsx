import { INDEPENDENCE_NOTICE } from "@ph-money-trail/pipeline/model/sources";
import { type ReactNode } from "react";
import { hrefOf, type Route } from "../lib/route";
import { REPO_URL, SITE_NAME } from "../site";
import { SearchBox } from "./SearchBox";
import { OutLink, TextLink } from "./ui";

const NAV = [
  { title: "Patterns", href: hrefOf({ view: "flags", rule: null }) },
  { title: "Case files", href: hrefOf({ view: "cases" }) },
  { title: "Sources and credits", href: hrefOf({ view: "sources" }) },
] as const;

/** The frame of every screen: the name, the search, the independence notice, the three fixed links and the footer. */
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
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <a
            href={hrefOf({ view: "start", query: "" })}
            className="text-lg font-semibold"
          >
            {SITE_NAME}
          </a>
          <div className="order-last w-full md:order-none md:w-auto md:max-w-lg md:grow">
            {/* The frame stays while the screens change, so the key gives each address a closed box with its own words. */}
            <SearchBox key={hrefOf(route)} query={query} />
          </div>
          <nav aria-label="Main" className="flex flex-wrap gap-x-4 gap-y-1">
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
        </div>
        <p className="text-sm font-medium text-muted">{INDEPENDENCE_NOTICE}</p>
      </header>
      <main className="grow space-y-8 py-8">{children}</main>
      <footer className="space-y-2 border-t border-line py-6 text-sm text-muted">
        <p>{INDEPENDENCE_NOTICE}</p>
        <p>
          Every amount comes from a public record. A missing value is shown as
          unknown, never as zero.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <TextLink href={hrefOf({ view: "sources" })}>
            Sources and credits
          </TextLink>
          <OutLink href={REPO_URL}>Code and rule definitions</OutLink>
        </p>
      </footer>
    </div>
  );
}
