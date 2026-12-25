import { type BuildMeta } from "@ph-money-trail/pipeline/model/files";
import { Frame } from "./components/Frame";
import { Missing } from "./components/Missing";
import { ErrorNote, Loading } from "./components/ui";
import { loadEarly, loadMeta, loadOverview } from "./data/load";
import { useResource, useRoute, useTopOfNewPage } from "./hooks";
import { type Route } from "./lib/route";
import { MIN_QUERY } from "./lib/search";
import { CaseScreen, CasesScreen } from "./screens/CaseScreens";
import { ContractorScreen } from "./screens/ContractorScreen";
import { DepartmentScreen } from "./screens/DepartmentScreen";
import { DepartmentsScreen } from "./screens/DepartmentsScreen";
import { FindScreen } from "./screens/FindScreen";
import { FlagsScreen } from "./screens/FlagScreens";
import {
  ContractorGraphScreen,
  OfficeGraphScreen,
} from "./screens/GraphScreen";
import { GuideScreen } from "./screens/GuideScreen";
import { NoAwardsScreen } from "./screens/NoAwardsScreen";
import { OfficeScreen } from "./screens/OfficeScreen";
import { PlaceScreen, PlacesScreen } from "./screens/PlaceScreens";
import { ProjectScreen } from "./screens/ProjectScreen";
import { ProjectOfficeScreen, ProjectsScreen } from "./screens/ProjectScreens";
import { SourcesScreen } from "./screens/SourcesScreen";
import { StartScreen } from "./screens/StartScreen";

/** The screen of a route. Every screen gets the facts about the build that it needs. */
function Screen({ route, meta }: { route: Route; meta: BuildMeta }) {
  switch (route.view) {
    case "start":
      return <StartScreen meta={meta} query={route.query} year={null} />;
    case "budget":
      return <StartScreen meta={meta} query="" year={route.year} />;
    case "departments":
      return <DepartmentsScreen year={route.year} meta={meta} />;
    case "department":
      return <DepartmentScreen id={route.id} year={route.year} meta={meta} />;
    case "find":
      return <FindScreen key={route.kind} kind={route.kind} />;
    case "office":
      return <OfficeScreen id={route.id} year={route.year} meta={meta} />;
    case "contractor":
      return (
        <ContractorScreen
          id={route.id}
          origin={route.from ?? null}
          meta={meta}
        />
      );
    case "places":
      return <PlacesScreen />;
    case "place":
      return <PlaceScreen key={route.id} id={route.id} />;
    case "projects":
      return <ProjectsScreen />;
    case "project-office":
      return <ProjectOfficeScreen key={route.name} name={route.name} />;
    case "project":
      return <ProjectScreen id={route.id} meta={meta} />;
    case "no-awards":
      return <NoAwardsScreen />;
    case "flags":
      return <FlagsScreen rule={route.rule} meta={meta} />;
    case "graph":
      if (route.kind === "contractor") {
        return <ContractorGraphScreen id={route.id} meta={meta} />;
      }
      return <OfficeGraphScreen id={route.id} year={route.year} meta={meta} />;
    case "cases":
      return <CasesScreen />;
    case "case":
      return <CaseScreen id={route.id} meta={meta} />;
    case "sources":
      return <SourcesScreen meta={meta} />;
    case "guide":
      return <GuideScreen meta={meta} />;
    case "not-found":
      return <Missing what="page" />;
  }
}

/** Whether the screen of a route starts with the budget. A search shows its results in place of it. */
function showsBudget(route: Route): boolean {
  if (route.view === "start") return route.query.trim().length < MIN_QUERY;
  return route.view === "budget" || route.view === "departments";
}

/** Loads the facts about the build. A visit that starts at the budget asks for that file at the same time. */
function loadFirst(route: Route): Promise<BuildMeta> {
  if (showsBudget(route)) loadEarly(loadOverview);
  return loadMeta();
}

/** The application: the frame, and inside it the screen that the address names. */
export function App() {
  const route = useRoute();
  useTopOfNewPage(route);
  const meta = useResource("meta", () => loadFirst(route));
  return (
    <Frame route={route}>
      {meta.status === "loading" && <Loading />}
      {meta.status === "error" && <ErrorNote message={meta.message} />}
      {meta.status === "ready" && <Screen route={route} meta={meta.data} />}
    </Frame>
  );
}
