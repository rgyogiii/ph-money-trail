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
The dataset's card says its collection varied the browser signature of its requests. The sources page states this.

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
5. **The theme test.** The plan compares `web/src/theme.css` with the orchestrator's file. That file is in another repository, which the workflow on GitHub cannot read. The test compares the SHA-256 sum of the copy with a recorded sum, and it compares the two files when both are on the computer.
6. **The licence.** MIT, as the plan proposes. Romar has not confirmed it (open decision 4).
7. **The hand check of the agency names.** The build proposes each match with a method and a score. The file `pipeline/review/agency-names.csv` records each decision and who made it. A decision that Claude made is marked "claude", so a person can see which rows no person has checked.

## Measurements

The plan asks for these numbers. The build fills them in when it runs on the real files.

| Measurement | Value |
|---|---|
| Download of the PhilGEPS file (1.22 GB) | 175 seconds |
| `bun run build:data`, time | See `pipeline/out/build-report.json` |
| `bun run build:data`, size of the results | See `pipeline/out/build-report.json` |
| Load time of an office page | Measured in phase 8 |
