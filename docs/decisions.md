# Decisions

This file records what phase 0 of the plan checked on 2026-12-24, and each decision that followed.
A decision that differs from the plan says so, with the reason.

No term that phase 0 read forbids the planned use. The build went on.

## Result of each check

| Check | Result |
|---|---|
| GitHub push protection for a public repository | Free. Secret scanning and push protection run on public repositories with no licence. The repository setting is off by default, so it must be turned on in the settings. Push protection for the user's own pushes is on by default. Source: `docs.github.com`, the pages "GitHub security features" and "Push protection". |
| Budget data: pesos or thousand pesos | Thousand pesos. See "Units". |
| COMPASS terms of use | None found. The site shows the links Overview, Dev and Glossary, and no terms page. The application links to COMPASS and reads no data from it. |
| COMPASS API | It needs a key that starts with `dbm_live_`. The documentation states a limit of 120 requests a minute for each key. It does not say how to get a key. |
| PhilGEPS open data portal terms | Not readable. The page shows a "Terms and Conditions" link and a "Privacy Notice" link, and both returned "404 Page Not Found". The page shows a disclaimer: the PhilGEPS team is not responsible for errors in the postings. The application collects nothing from the portal. |
| DPWH transparency portal terms | None found on the front page. The application collects nothing from the portal. |
| Dataset cards and licences | Read. See "Sources". |
| BetterGov.ph API documentation | Read. See "BetterGov.ph APIs". |
| Beneficial ownership registry | No public search page found. The rules of Republic Act 12009 say the registry "shall be accessible to the public" (section 82.2). A PS-DBM report of 2026-04-17 says the open data portal was expanded in March 2026 to include it. The portal's menus showed no such page on 2026-12-24. |
| Hugging Face download limits | Without an account: 3,000 file requests and 500 API requests in 5 minutes for each address. With a free account: 5,000 and 1,000. The build makes fewer than 20 requests for each run. |
| Range requests on a Hugging Face dataset file | They work. One test file answered a range request with status 206 and `access-control-allow-origin: *`. The documentation does not state this. |
| Range requests on a Cloudflare R2 custom domain | Not checked. It needs an account. |
| Filebase and unused free accounts | No rule found in its pricing page, documentation or terms. Its terms let it suspend an account without notice. |

## Sources

Every dataset below is under CC0 1.0, as its card on Hugging Face states.

| Source | File the build reads | Size | What it holds |
|---|---|---|---|
| `bettergovph/philgeps-v2` | `philgeps-2000-2025-typed.parquet` | 1.22 GB | 18,515,260 rows. One row is a line item of a bid notice. 6,970,129 rows carry an award, for 4,903,849 awards. |
| `bettergovph/gaa` | `gaa.parquet` | 80 MB | The budget lines of 2020 to 2026. The card says 2020 to 2025. |
| `bettergovph/coa-audits` | `nga_agency_saaodb.parquet`, `nga_agencies.parquet`, `nga_departments.parquet` | 0.5 MB | The four amounts of each national agency, 2016 to 2025, from the Annual Financial Reports of the Commission on Audit. |
| `bettergovph/dpwh-transparency-data` | `dpwh_transparency_data_all_details.parquet` | 115 MB | 248,421 DPWH contracts with status, progress, contractor and bidders. |

The SHA-256 sum of the PhilGEPS file matched the sum in the dataset's own `manifest.json`.

## Differences from the plan

### 1. The audits API holds no national agencies

The plan reads the four amounts of a national agency from `https://audits.bettergov.ph/api/v1`.
That API serves provinces, cities and municipalities only. Its index calls itself the "COA LGU Financial Statements Public API".
The site shows national agencies from static files, and those files send no `access-control-allow-origin` header, so a page on another site cannot read them.

Decision: the build reads the four amounts from the CC0 dataset `bettergovph/coa-audits` and writes them into the result files.
Rule 6 of the plan already puts official bulk files first.
The office page shows the date of that copy.

### 2. The DPWH API is a proxy of a government site

The plan reads projects from `https://api.dpwh.bettergov.ph` in the browser.
The code of that API (`github.com/bettergovph/api.dpwh`, `index.js`) forwards each request to the DPWH portal and sends the headers of a web browser.
A request to it is a request to a government site whose terms phase 0 could not find.

Decision: the application makes no request to the DPWH API. The build reads the CC0 dataset `bettergovph/dpwh-transparency-data`.
The project page links to the DPWH portal for the current state.
The dataset's description says that its collector changed the browser signature of its requests. The sources page states this.

### 3. One live source is left

The browser calls one API: the Budget API, `https://budget.bettergov.ph/api/v1`, for the budget lines of an office.
Its specification states "No authentication; CORS is open", "fair-use rate limits may apply" and the licence CC BY 4.0. It states no number for the limit.

Routes the application uses:

| Route | Used for |
|---|---|
| `GET /gaa/departments/{id}` | The agencies of a department, with the amount of each year |
| `GET /gaa/departments/{id}/programs?year=&agency_id=&limit=` | The programmes of an agency in a year |
| `GET /gaa/departments/{id}/expense-classes` | The kinds of expense of a department |

All calls go through `pipeline/src/sources/bettergov.ts`.
If a call fails, the page shows "This source did not answer" and the total that the build saved.

## Units

The dataset `bettergovph/gaa` holds its amounts in thousand pesos. Its card says pesos.

- The dataset's total for 2026 is 6,793,162,000.
- COMPASS shows the enacted budget of 2026 as ₱6,793,162,000,000.00.
- The Budget API multiplies by 1,000 and says "All amounts are exact Philippine pesos". For the Department of Education in 2025 the dataset holds 782,171,034 and the API returns 782,171,034,000.

Decision: the build multiplies every amount of the budget dataset by 1,000.

The audit dataset holds pesos. Its source reports are in thousand pesos, so every amount ends in three zeros.

## What the data can and cannot show

Found by reading the files on 2026-12-24.

- **An award reference names one award.** No award reference has two contractors, two amounts or two offices. 175,879 awards appear in more than one export file.
- **Award years.** 21 awards have a year before 2000 or after 2025, and 59 have no award date. The year 2021 holds 33,016 awards, against 302,162 for 2020 and 496,929 for 2022. The exports of 2021 are thin, and the application says so on each page of 2021.
- **Amounts.** 6,705 awards have no contract amount and 5,741 have an amount of zero or less. 20 awards are above ₱10 billion.
- **Offices.** The file has 53,905 office names. 23,590 of them have an award. Names in the older exports are cut at 60 characters.
- **Kind of office.** The exports with 46 columns state the kind of office. They cover 8.05 million of the 18.5 million rows. For the other offices the build reads the kind from the name, and marks the method.
- **Contractors.** The file has 127,507 contractor names after case and spacing are ignored.
- **Bidders.** PhilGEPS has no bidder count. The DPWH file lists the bidders of a contract.
- **DPWH paid amounts.** The DPWH file holds 0 in `amountPaid` for every contract. The paid amount of a project is unknown. The flag about a completed project uses the progress and the dates only.
- **The audit agencies have no official code.** The audit dataset numbers its agencies itself. The build matches them to the budget agencies by name, and each match keeps its method and score.
- **Short notice.** For awards by public bidding, the time between the notice and the closing date has a median of 20 days. 5% of them have 7 days or fewer.

## Design decisions

1. **Runtime of the build.** The pipeline runs on bun and reads the Parquet files with DuckDB (`@duckdb/node-api`). SQL selects and groups the rows. The cleaning rules, the matching and the flag rules are TypeScript functions with tests.
2. **Tests of the pipeline.** They use invented records. The test of a SQL step loads invented rows into an in-memory DuckDB table.
3. **Result files.** The build writes JSON bundles to `pipeline/out/`. A bundle groups many records, so the count of files stays under the 20,000 of the static host.
4. **Routing.** The application uses the part of the address after `#`. A static host then needs no rewrite rule.
5. **The theme test.** The plan compares `web/src/theme.css` with the orchestrator's file. That file is in another repository, which the workflow on GitHub cannot read. The test compares the SHA-256 sum of `theme.css` and of `theme.js` with the recorded sum of the orchestrator's files. On 2026-12-24 the sums of both copies were equal to the sums of the orchestrator's files.
6. **The licence.** MIT, as the plan proposes. Romar has not confirmed it (open decision 4).
7. **The hand check of the agency names.** The build proposes each match with a method and a score. The file `pipeline/review/agency-names.csv` records each decision and who made it. A decision that Claude made is marked "claude", so a person can see which rows no person has checked.

8. **The hand check of the kind of office.** PhilGEPS lists 13 provinces, cities and municipalities as national agencies. The file `pipeline/review/office-kinds.csv` sets the kind of each one, and the office page shows the method "Set by hand in the review file".
9. **Names that read like a person's name.** Rule 3 of the plan allows no page about a person. A sole proprietor can register under a personal name, so the build replaces such a contractor name with "Name withheld: it reads like the name of a person" and gives it no page. The rule reads the form of the name only. It can withhold a company's name, and it can miss a person's name.
10. **A flag has no page of its own.** A flag shows as a card on the page of its office or contractor and in the list of its rule. The card holds the sentence, the ordinary reasons, the notice, the records and the rule.
11. **The project rule on the project page.** The flag lists hold the strongest flags of a rule, not all of them. The project page runs the rule "completed, not finished" on its own record in the browser, with the same function as the build.
12. **A budget agency sums its offices.** The page of a budget agency adds the awards of the PhilGEPS offices that the build matched to it, and lists them. The page of one such office says that the budget line belongs to its agency.
13. **The year a page opens with.** An office page opens with the newest year that has amounts of the audit report, so its first two sentences can state the assigned and the paid amount. The year picker reaches every other year.
14. **The Budget API is asked on a click.** Volunteers run the service. The office page asks it for the budget lines only when the visitor presses the button, and it keeps the answer in the browser for the day.
15. **The report link.** "Report a problem with this record" opens a new issue in the public repository, with the record named in the title. The plan names no address for reports.
16. **The graph.** It draws one record and up to 12 linked records, with a line as thick as the sum. Item 41 describes its layout.

17. **A project and its budget line.** The two sources share no key. The build compares the title of a project with the titles of the budget lines of the public works department in the same year. A budget line whose title equals the whole project title gives a link with score 1. A budget line whose title equals the end of the project title, after a " - ", gives a link with score 0.9. If two budget lines of the year share that title, the build links none of them. The budget dataset covers 2020 to 2026, so an older project has no link. On the files of 2026-12-25 the rule links 60,742 of the 151,276 projects of 2020 to 2026: 7,701 of 2020, 8,994 of 2021, 9,548 of 2022, 10,086 of 2023, 11,747 of 2024, 12,567 of 2025 and 99 of 2026. A further 357 projects match a title that two or more lines share.
18. **The same result from the same files.** The first builds picked the place and the name of an office with the most frequent value of each column on its own. That paired the region of one row with the province of another, and a tie fell differently in each run. The build now picks the most frequent pair of region and province, and a tie goes to the value that sorts first. The total of an office was a sum of binary fractions, and its last digit changed with the order in which the database added the rows. The build now adds the amounts as decimals.
19. **HTML entities.** 108,457 rows of the PhilGEPS file write "&" in a contractor name as `&AMP;`. The cleaning writes such an entity as its plain character, in the names and the titles, and the report counts the awards it changed.
20. **Folder layout of the application.** The application has about 40 source files. They sit in `lib/` (logic with tests), `components/` (shared parts) and `screens/` (one file for each screen). A part that only one screen uses stays in that screen's file.
21. **Size of a file and a function.** A source file has at most 400 lines, a component file at most 250, and a function body at most 60. The long stages of the build were split into named steps to meet this.
22. **The checks of the first rule.** `web/src/__tests__/screens.test.tsx` runs the checks of "The first rule: easy to use" on the rendered application with invented records: the count of actions to reach a page, the first two sentences, the unknowns, the order of a pattern, and the export of a case file. A check in a Chromium browser confirmed every view at 1280 px and at 640 px, with no sideways scrolling and no console error.

## Decisions from the review of the pull request

Five reviews read the first version before the merge. Each decision below fixes a finding that the code confirmed.

23. **Words that are also family names.** `CO`, `SALES`, `VAN` and `CAR` no longer mark a name as a business, because each is also a family name. The build now withholds 88,091 awards, up from 78,308. A company whose only business word is one of the four loses its page. The rule leans towards withholding.
24. **Pinned source files.** Each download address names a commit of its repository, and the build reads a file only when its SHA-256 sum equals the sum in `pipeline/src/cli/build-data.ts`. A new file from a source enters the build through a reviewed change of the commit and the sum.
25. **Split awards.** The rule looks for 3 or more awards within 30 days. After a window that is too small, the next window starts at the next award. Before, it started after the window, and that missed a group that began inside it. This change raised the count from 2,317 to 2,361. Decision 66 lowered it to 2,354.
26. **Joint venture partners.** Two spellings of one partner count as one partner. The spelling with the most awards gives the name.
27. **The place of an office from its spellings.** The region and the province come from one spelling, and the group and the type come from one spelling. A city comes from another spelling only when that spelling states the same region and province.
28. **The export of a case file.** A text from the public files is escaped, so a name with a Markdown mark cannot add a link, an image or HTML to the export. The visitor's own words are written as typed.
29. **A failed request.** A missing data file reads as "no such record". Any other failed request shows the error, and the next visit asks again.
30. **Imports name the source file.** The application imports each shape and each rule from the file that defines it.
31. **The total of the contractor-share rule.** The office total of a year holds every award with a known amount and a known date, also an award with a withheld or missing contractor name. Before, the total left those awards out, and the share of a named contractor read too high. The change took the count of these patterns from 5,472 to 5,366.
32. **Awards with no name to show.** The summary of a year counts the awards with a withheld or missing contractor name. The answer of an office page and the step "Who got it" state that count beside the count of named contractors. Before, the page stated only the named contractors as the receivers of all the awards.

Findings that stay open, each a small one: the search finds a name made only of common words under its first word only; the workflow repeats the steps of `scripts/ci.sh` instead of calling it; `scripts/ci.sh` runs no frozen install; and three text patterns repeat in two files each.

## Decisions from the office workspace

The first office page read like a report: one column of about eight screens, with a new page for each contractor. The page is now a workspace.

33. **The map of the trail.** The five steps stand on one map, with bars on one scale. A band links assigned, released and spent, because they are the same money. A dashed line leads to the awards: they come from another source, and their sum can be larger than the amount paid out. "What it built" has no bar, because its sum is of whole contracts.
34. **The details panel.** A click on a step or a contractor fills the panel and keeps the map in view. The source of a step is open in the panel, so it stays one action away. The page opens on the first step with a known amount, because most offices have no budget data. On a small screen the panel is a sheet at the bottom.
35. **Tabs for the rest.** The awards, the patterns, the offices, the budget lines and the facts about the record are tabs. The awards come first, because a pattern is not a finding.
36. **Pins.** A pin adds a step or a contractor to the current case file: the last one that was opened, made or visited. The panel names that case file before the click. One case file can now hold several records, in the same stored format.
37. **The contractor page.** It has the layout of the office page. The map shows what the contractor received, its DPWH projects, its owners, its years and the ten offices with the largest sums. The owners stand on the map as unknown, because no open source states them. No line joins the awards and the DPWH projects: a project can also be an award, so the two sums can hold the same contract.
38. **A sum of 0.** The build adds 0 for an award with no amount, so a sum of 0 means that no award in it has an amount. The key figures, the map, the panel and the case file show such a sum as unknown, and the answer sentence says "with no known amount". In the build of 2026-12-24, this happens on the pages of 121 contractors and for 151 years of 136 offices. The sum of the DPWH projects of a year follows the same rule: the 363 projects of 2026 are still in procurement and have no cost.
39. **The start page.** The search box suggests up to five offices and five contractors while a person types, the largest sums first. The suggestions are links in two lists, so a person can open one in a new tab, and the arrow keys move between them. Decision 45 moved the box to the header of every page. The example shows the five steps on the map of the office page, without buttons. Decision 77 moved the example to a page of its own.
40. **The speed of the suggestions.** The search runs on every typed letter. It splits the names of an index file into words once and keeps them. Measured on 23,697 offices, a letter then takes about 3 ms in place of about 70 ms.
41. **The graph page.** It has the layout of the office page. The record stands on the left, or on top on a phone, and a line leads to each linked record. Every linked record is a button with its full name, its sum and its count of awards, so a screen reader reads the buttons and skips the lines. This replaces the separate list of the same links. A click shows the amount and the source beside the map, with a link to the graph of that record. A dashed line has no known amount.
42. **The year of an office graph.** If the address names no year, the graph opens with the newest year that names a contractor. The office page can open with a newer year that has only budget or audit amounts. In the build of 2026-12-24, that year names no contractor for 77 offices, and their graphs said that no other record was linked.
43. **The top of a new page.** A link to another page opens it at its top. The browser keeps the scroll position when only the hash of the address changes, so a page with loaded data opened partway down. The application marks each visit in the history of the browser, and on Back or Forward it leaves the position alone. A change of the year, of the search text or from one rule to another stays where the reader is.
44. **One look.** Every page has the same width. Every box of content is a card: white on the grey page, or a lighter grey than the page in dark mode. Cards, and the boxes inside them, have one corner size. Controls and the rows of a list have a smaller one (decision 73). A pattern has a white card like the rest, and only its label has the review colour. Before this, the pages had two widths, five corner sizes and cards in the colour of the page.
45. **One search.** The search box stands in the header of every page, with the suggestions of decision 39. The start page has no second box. The box holds the words of a search page, and it is empty on every other page.
46. **The budget at a glance.** The start page opens with the budget law of one year: three key figures and a map of the budget. This replaces the rule of the plan that the start page has no dashboard. The page opens with the year of the real example, because that year has budget, audit and award data.
47. **The boxes of the budget map.** The area of a box follows its budget. The bar in a box shows the part of its assigned money that was paid out. If agencies with more than 10% of a department's budget have no audit amounts, the paid share of the department reads as unknown. Otherwise one small agency could speak for the whole department. A part has a box if it holds at least 2.5% of the budget, because a smaller box has no room for a name. All smaller parts share one box, which leads to the full list. If fewer than two parts qualify, the page shows no map. On a tablet the map is squarer. On a phone it is tall, a part needs at least 4% of the budget for a box, and the box for the rest stands at the bottom.
48. **Funds are not departments.** The budget law files two kinds of funds under the code of a department. Special purpose funds, such as pensions, stand under Congress. Automatic appropriations stand under agrarian reform. The overview shows each kind as its own group with the tag "Fund", so the budget of the department itself reads right.
49. **The drilldown.** A click goes from the budget to a department, to an agency, to a contractor and its awards. A department with one agency opens that agency at once. A path above the title leads back up. It shows on a contractor page only if an office page led there, because a contractor can work for many offices. The address holds that office, so the path stays after a reload. Anyone can write such an address, so the path shows only if the records join the two: the contractor's record lists the office, or the office's record names the contractor in its largest sums or awards.
50. **The overview file.** The build writes `overview.json` with one row for each agency and year. The start page reads this one file of 176 KB and not the 420 agency files.
51. **Key figures first.** The page of an office, a contractor, a project or a department opens with three or four figures, and the answer sentence stands below them. The start page has the same order. A figure uses the same amounts as the sentence, so the two agree. An unknown value reads "? Unknown", and the page of a project always shows that the amount paid is unknown. The budget data has the year 2026 and the award data ends in 2025, so the page of an office shows the awards of 2026 as unknown and not as "None found".
52. **Lists with bars.** The pages of the places, of the offices of a place, of the implementing offices, of their projects and of the agencies with no award share one list. A row has a bar for its amount, and a visitor picks the order. An unknown amount has no bar and comes last. The list opens with the largest amount and shows 50 rows at first. The places stand in one list and no longer under a title for each region, so a visitor can compare them. The order "Region" keeps the places of a region together. The page of the places has two parts. The search at the left suggests three places while a visitor types, and the places with every typed word as a whole word come first, so "region vi" lists Region VI before Region VII. The card at the right has the sum of the awards, the count of offices, the largest share and the three largest places. The full list opens below them after a click and shows every place at once. The history keeps it open for that visit, so Back returns to the same position in it. The build adds an office to a place only if its record has a province. The main offices of many departments have none, so the card says that its figures leave them out. The other pages open with their list. Each filter by name has a search icon, and its label stands inside the empty field. A screen reader still reads the label.
53. **Lists that stay plain.** The results of a search show names to choose from, so they have no bars and no choice of the order. The case files have no amount.
54. **Short names in the search.** Most offices spell the name of their department out, so "nbi" and "dpwh cebu" found no office. A word of three or more letters now also finds each office whose initials start with it, with or without small words such as "of" and "and". The initials end at the first " - " or bracket, so the name of a region adds none. A list in the code holds the common short names that are not such initials, for example DepEd, DOLE and PhilHealth. The closest names come first: the short name that an office has in brackets, then whole words and whole initials, then the start of a word or of initials. Without this order, "doe" listed the offices for education and environment before the Department of Energy. The search ignores accents, so "paranaque" finds "Parañaque". The search for contractors has no short names, because its files are split by the first letter of a word.
55. **The header.** The first row has the name at the left, and the search and the switch for the dark mode at the right. The second row has the links, with a line under the link of the open page, and the notice that the project is independent. The first link is "Home". The name of the site opens the start page too, but nothing shows that it is a link. On a phone the search and the notice each take a row of their own. The search has no button: the suggestions follow the typing, and the Enter key opens the results.
56. **Light and dark mode.** The page follows the system until a visitor clicks the switch. The browser keeps the choice. `theme.js` stays a copy of the portfolio's file, so a second script, `theme-choice.js`, sets the stored choice before the first paint. An address with `?theme=` wins over the choice, because a page that frames the application sets it.
57. **The credit on every page.** The footer names BetterGov.ph as the source of the data, with a link. It also says that BetterGov.ph did not review the project and does not endorse it.
58. **A chart answers a question.** The pages showed which amounts are large. They did not say what stands out, compared with what. Each new chart has its finding as the title, computed from the data, and a text that names what is typical. "Typical" is the median. The titles state amounts and give no verdict, and the start page says that unpaid money is not proof of wrongdoing.
59. **Where to look first.** The first chart of the start page has one dot for each department: the share of its assigned money that it paid out, and the pesos that it did not pay out. A share alone puts small offices first, and an amount alone puts large ones first. A department with an unknown share (decision 47) has no dot, and a line below the chart gives the count. Funds have no dot. The five departments with the most unpaid money also stand in a list of links, so a visitor needs no mouse.
60. **What stands out about an office.** The office page has up to three cards below the key figures: the assigned and the paid money by year, the paid share among all agencies, and the part of the awards that the five largest contractors hold. A card shows only if its amounts are known. A year with an unknown amount leaves a gap in the lines and is never drawn as 0.
61. **An office is compared with offices of its size.** The part of the five largest contractors falls as the awards of an office grow. In 2024 the median was 54% for offices with ₱1 billion or more in awards, and 74% for offices with ₱10 million to ₱100 million. The build therefore writes one median for each year and size (`topShares` in `overview.json`), and only for a size with at least 30 offices. It leaves out offices with five named contractors or fewer, because all of them are in the five. It also leaves out offices where more than 5% of the awards name no contractor: those awards are in the sum and in no contractor, so the share would look small for the wrong reason. The page uses the same rule (`topFiveShare`), and the card says how many awards name no contractor. It counts the offices of PhilGEPS and not the budget agencies. An agency with several offices adds up their awards, so its largest contractors always look small beside those of one office. The card of such an agency says so, and lists the five contractors in place of the chart.
62. **ECharts.** The new charts use Apache ECharts. It loads as its own file, and only on a page that shows a chart. The SVG renderer passes the colour variables of the theme on to the page, so a chart follows the light and the dark mode without a new drawing. A tooltip writes names as text and never as HTML, because the names come from the data. The budget map, the trail and the bars inside lists stay as HTML: they are links and buttons, which the keyboard and a screen reader can use.

## Decisions from the review of the whole application

Reviews read every file of the build and of the application. Each decision below fixes a finding that the code or the data confirmed.

63. **Earlier names of an agency.** The budget dataset holds the name of an agency for each year, and 28 agencies changed theirs. PhilGEPS and the audit report keep the name of the day. The build now also matches an earlier name, with a lower score (0.95 for an equal name, 0.85 for the start of a name). This links 64 more offices to an agency, moves 7 campuses of the science high school from the education department to their own agency, and matches 249 more audit rows. Agencies such as the audit commission and the elections commission had no audit amounts in any year before.
64. **Two audit rows for one agency and year.** The first row of the report wins. A row with an earlier name never wins over a row with the current name, because the report can list a unit under a name that the whole agency had before.
65. **Joint ventures in the DPWH data.** 11,625 projects name several contractors in one field. The build now splits the field and links each partner to its own page. The page of a contractor lists these projects apart from its own, because each contract cost is of the whole project. A partner whose name reads like a person's is withheld, and the name of the whole field then shows the same words in its place.
66. **Two award rules.** PhilGEPS names national and international competitive bidding as modes of their own. In both, every supplier can bid, so the rule "split awards" now leaves them out like public bidding. The rule "amount at budget" now counts each award in its share, also one with an unknown amount or budget, because such an award can differ from the budget. Before, the share read too high.
67. **Smaller files.** A page loads a whole bucket for one record. The build now writes 4,096 buckets of contractors, 2,048 of projects, 1,024 of offices and 256 of awards for each year. The results have 12,864 files, below the 20,000 of the static host.
68. **The keyboard on a new page.** A link to another page moves the focus to the main part of the page, and the browser tab has the name of the record. "Show more" moves the focus to the first new row. A picker keeps the focus while the page behind it changes.
69. **A case file that the browser does not store.** A full or closed storage kept a case file only until the tab closed, and the page said nothing. The page and the pin now show a warning that asks the visitor to export the file.
70. **Earlier requests.** A visit that starts at the budget asks for `overview.json` at the same time as `meta.json`. When the search box gets the focus, by a click or by the keyboard, the page asks for the list of offices, which is 2.0 MB, before the first letter. A failure of an early request stays silent, because the page asks again when it needs the file and then shows the error.
71. **Names that join a business and a person.** A name such as "Example Rice Mill / Juan Dela Cruz" has a business word, so the rule of decision 9 misses it. A private list names 49 such contractors by record number. Claude found them with a search and then read each one. The list is in `pipeline/private/withheld-contractors.csv`, which git ignores: a record number is made from the name, so anyone with the public source files can match the two. The build withholds a listed contractor in the awards, in the DPWH projects and among the partners of joint ventures. If the list is missing, or if a listed number matches no name, the build stops, because a name could then show. A business that only carries its owner's name, such as "Juan Dela Cruz Catering Services", keeps its page.
72. **Withheld names in award titles.** Some offices type the contractor's name into the title of the award. The build now replaces a withheld contractor's name in that title with "[name withheld]". This changed 546 titles. A title can still name a person who is not the contractor of the award, or write the contractor's name in another way.

## Decisions from the round on links and corners

73. **A squircle that a visitor can see.** Every box already had the CSS value `corner-shape: squircle`, with a radius of 21 or 28 pixels. At that size a squircle looks like a plain round corner of 16 pixels. Every box now has 44 pixels, where the curve is clear. Controls, the rows of a list and the narrow boxes of the budget map on a phone keep 28 pixels, because 44 would turn a low box into a pill. Chrome and Edge draw the squircle. Safari and Firefox have no support yet and draw plain round corners.
74. **A link shows that it is one.** A link in a text has an underline and an arrow at its end. A link to another site has a different arrow. The name of a record in a list or a card has a small arrow and no underline. The whole row is the link, unless the row also holds another link or button. The links of the path at the top of a page have no arrow, because the signs between them already show the way. The label of a key figure is never a link: "See patterns" stands beside it.
75. **The sources page.** The cards stand in two columns without gaps between them. The budget API stands with the other budget sources, so both columns end at about the same height. The checksum of a copy is one click away. The page no longer says that the site names no natural person, because a business named after its owner keeps its page and the rules can miss a name.

## Decisions from the round on the start page

76. **Every department and fund on one page.** The start page listed 39 departments and funds below the map of the same budget, which took more than a third of the page. The list now has its own page, with a filter by name and three orders: the largest budget, the name, and the smallest share paid out. A link beside the heading of the map gives the count and opens it. The page of a department keeps its own list, because that page exists to show it.
77. **The ways to start.** Four links stand in one row below the title: offices, places, contractors and projects. They stood below everything else before, too late to help a person start. The real example has its own page, "How do you follow the money?", with a link for new visitors in the same row. The start page no longer loads the office file of the example.

## Review decisions

Claude made each decision below from the names and the totals. No person has checked them. Each row in the review files is marked `claude`.

- 1 match rejected: a public school whose name starts with the acronym of a maritime agency.
- 19 matches set by hand: campuses, hospitals and district offices whose names do not start with the name of their agency.
- 13 kinds of office set by hand: local governments that PhilGEPS lists as national agencies.
- 49 contractors withheld by hand: names that join a business and the full name of a person.

The build writes four review files to `pipeline/out/review/`: the agency matches (6,829 rows in the build of 2026-12-25), the offices with no match (3,084), the audit rows with no match (443) and the possible contractor pairs (3,548).

## Measurements

The plan asks for these numbers. They come from the builds of 2026-12-24 and 2026-12-25 on Romar's Mac.

| Measurement | Value |
|---|---|
| Download of the PhilGEPS file (1.22 GB) | 175 seconds |
| `bun run build:data`, time | 230 to 734 seconds over eighteen runs. The longer runs shared the machine with test runs. |
| `bun run build:data`, size of the results | 12,864 files, 1.67 GB |
| Largest result file | `project-lists/13.json`, 2.1 MB |
| Size by folder | on the disk: awards 963 MB, contractors 501 MB, projects 264 MB, offices 144 MB, project lists 48 MB, search 22 MB |
| Search files | `search/offices.json` 2.0 MB; a contractor shard is at most 1.9 MB |
| Load of an office page | The page of the largest office reads one bundle of 232 KB. The first build had a bundle of 612 KB, and on the local server its data arrived 0.6 seconds after the page started to load. |
| Awards read, kept | 4,903,849 read, 4,888,471 kept |
| Records | 23,553 offices on PhilGEPS, 420 budget agencies, 118,229 contractors, 248,421 projects |
| Awards with a withheld contractor name | 88,591 |
| Awards with a decoded HTML entity | 71,742 |
| Flags | 9,505: low spending 25, last-quarter rush 0 (switched off), contractor share 5,364, split awards 2,354, short notice 66, amount at budget 1,494, completed and not finished 67, many projects 135 |
| Same result from the same files | Two builds of 2026-12-24 in a row gave 2,767 files with equal SHA-256 sums and the same snapshot. Only `build-report.json` differs: it holds the run time. |

The results fit the static host of the plan: 20,000 files of at most 25 MiB each.
Cloudflare R2, a Hugging Face dataset and an IPFS copy are not needed for the size. They stay Romar's choice (open decision 7).
