import { type SourceId } from "./evidence";

/** One source of the application, with what the sources page must show for it. */
export interface SourceInfo {
  /** The id that facts carry. */
  id: SourceId;
  /** The name as the screens show it. */
  name: string;
  /** Who holds the original records. */
  origin: string;
  /** Who publishes the copy that the application reads. */
  publisher: string;
  /** Where a reader opens the source. Empty for a person's own addition. */
  url: string;
  /** The licence or terms, as the publisher states them. */
  licence: string;
  /** The credit line, as the publisher asks for it. */
  credit: string;
  /** How the application reads the source: in the build, from the browser, or from the visitor's device. */
  access: "build" | "browser" | "device";
  /** The known problems of the source, each as one sentence. */
  problems: ReadonlyArray<string>;
}

/** Every source of the application, by id. The sources page lists them all. */
export const SOURCES: Readonly<Record<SourceId, SourceInfo>> = {
  philgeps: {
    id: "philgeps",
    name: "PhilGEPS awards",
    origin:
      "Philippine Government Electronic Procurement System (PhilGEPS), quarterly and annual exports",
    publisher: "BetterGov.ph, normalized by csiiiv",
    url: "https://huggingface.co/datasets/bettergovph/philgeps-v2",
    licence: "CC0 1.0",
    credit:
      "PhilGEPS exports normalized by csiiiv (philgeps_data_v2), published by BetterGov.ph",
    access: "build",
    problems: [
      "It holds only the awards that an office posted, so it never shows all of an office's spending.",
      "It has no count of bidders.",
      "It has no official supplier id, so one contractor appears under several spellings.",
      "Some quarters were exported more than once. The build counts each award reference once.",
      "An award with several line items repeats its contract amount on each line. The build counts the amount once.",
      "Some award dates are before 2000 or after 2025. The build treats the year of such an award as unknown.",
      "9,561 rows have a contract amount above the approved budget.",
      "The exports of 2021 hold far fewer awards than the years before and after.",
      "The exports name no currency. Pesos are assumed.",
      "The names of offices in the older exports are cut at 60 characters.",
    ],
  },
  gaa: {
    id: "gaa",
    name: "National budget (GAA)",
    origin: "Department of Budget and Management, General Appropriations Act",
    publisher: "BetterGov.ph",
    url: "https://huggingface.co/datasets/bettergovph/gaa",
    licence: "CC0 1.0",
    credit: "General Appropriations Act dataset, published by BetterGov.ph",
    access: "build",
    problems: [
      "The file holds its amounts in thousand pesos, but its description says pesos. The build multiplies each amount by 1,000.",
      "It covers 2020 to 2026.",
      "A budget line has a programme code, and the spending reports have none, so the spending of one line is unknown.",
    ],
  },
  coa: {
    id: "coa",
    name: "Audit commission's annual financial reports",
    origin: "Commission on Audit, Annual Financial Reports",
    publisher: "BetterGov.ph",
    url: "https://huggingface.co/datasets/bettergovph/coa-audits",
    licence: "CC0 1.0",
    credit:
      "Commission on Audit Annual Financial Reports, extracted and published by BetterGov.ph",
    access: "build",
    problems: [
      "The amounts were read from PDF reports by a program. An amount can differ from the printed report.",
      "The reports state amounts in thousand pesos, so each amount ends in three zeros.",
      "The agencies have no official code in this dataset. The build matches them to the budget by name.",
      "The amount that the budget assigned can include money carried over from the year before, so it can differ from the budget law of that year.",
      "It covers 2016 to 2025 for the four amounts of an agency.",
    ],
  },
  dpwh: {
    id: "dpwh",
    name: "DPWH projects",
    origin: "Department of Public Works and Highways, transparency portal",
    publisher: "BetterGov.ph, collected by csiiiv",
    url: "https://huggingface.co/datasets/bettergovph/dpwh-transparency-data",
    licence: "CC0 1.0",
    credit:
      "DPWH Infrastructure Transparency Dataset, published by BetterGov.ph, collected by csiiiv",
    access: "build",
    problems: [
      "It is a copy from January 2026. The DPWH portal has the current state.",
      "The paid amount is 0 for every contract, so the paid amount of a project is unknown.",
      "The dataset's description says that its collector changed the browser signature of its requests to the DPWH portal.",
      "The contractor is a name with a number in brackets, with no link to PhilGEPS.",
    ],
  },
  "budget-api": {
    id: "budget-api",
    name: "Budget API of BetterGov.ph",
    origin: "Department of Budget and Management, General Appropriations Act",
    publisher: "BetterGov.ph",
    url: "https://budget.bettergov.ph/api/v1",
    licence: "CC BY 4.0",
    credit: "Philippine Budget Data API by BetterGov.ph",
    access: "browser",
    problems: [
      "It is run by volunteers. If it does not answer, the page says so and shows the total that the build saved.",
      "Its documentation says fair-use rate limits may apply, and states no number.",
    ],
  },
  person: {
    id: "person",
    name: "Added by you",
    origin: "A person's own addition to a case file, with a citation",
    publisher: "You",
    url: "",
    licence: "Stays on your device",
    credit: "",
    access: "device",
    problems: [
      "The application does not check an addition. It stays on the device and is never published.",
    ],
  },
};

/** The line that every page and the README state. */
export const INDEPENDENCE_NOTICE =
  "An independent project. Not a government website.";

/** The sentence that every flag carries. */
export const PATTERN_NOTICE = "This pattern does not show wrongdoing.";
