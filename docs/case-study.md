# Case study: PH Money Trail

An independent project. Not a government website.

## The problem

The Philippine government publishes its budget, its audit reports, its procurement awards and its public works projects.
Each one sits in a different place, in a different format, under a different name for the same office.
A person who asks "where did the money of this office go?" has to open four sources and match the names by hand.

The volunteers of BetterGov.ph already collected and cleaned these records and published them as open datasets.
No tool joined them into one trail for one office, in plain words, with every unknown shown as unknown.

## What the first version does

It follows the money of one office and one year in five steps: assigned, released, spent, who got it, and what it built.
Each step is an amount with its source, or the word "Unknown" with the reason and where to get the value.

- The start page compares the departments first: how much of its assigned money each one paid out, and how many pesos it did not pay out.
- The page of an office shows what stands out: its unpaid money over the years, and its figures beside what is typical.
- The start page also shows the budget law of one year as a map of boxes. A click goes from a department to an agency, to a contractor and its awards.
- A record page opens with its key figures, and the answer in words follows. A list of records has a bar for each amount, and a visitor picks the order.
- The search in the header suggests offices and contractors while a person types a name.
- An office page answers the question in two sentences, then shows the five steps on one map. A click on a step or a contractor shows its details and source beside the map.
- A contractor page shows what the contractor received, its years and the offices that gave it the most, on one map. A click on a year or an office shows its details and source beside the map.
- A graph page shows the records that the awards link to one office or contractor, with a thicker line for a larger sum. A click on a record shows its details and source, and leads to the graph of that record.
- A project page shows what the public works department states about one contract.
- Eight rules look for patterns in the records, such as one contractor with most of an office's awards.
- A case file collects the facts, the open questions and a person's own sourced notes. It stays in the browser and exports to Markdown with every source.

## Numbers of one build

Measured on 2026-12-25, on one Mac, from the files of that day.

| Measurement | Value |
|---|---|
| Awards read from the PhilGEPS file | 4,903,849 |
| Awards kept after the cleaning rules | 4,888,471 |
| Offices on PhilGEPS with an award | 23,553 |
| Budget agencies | 420 |
| Contractors after grouping the spellings | 118,229 |
| DPWH projects | 248,421 |
| DPWH projects linked to a budget line | 60,742 |
| Patterns that the rules found | 9,505 |
| Time of one build | 4 to 12 minutes |
| Result files | 12,864 files, 1.67 GB, the largest 2.1 MB |

The static host that the plan names allows 20,000 files of at most 25 MiB each. The results fit.

## Decisions that shaped it

**Unknown is a value.** A missing amount is never zero. Every unknown has the same look: a question mark, the missing fact, the reason and where to get it. The case file turns each unknown into an open question.

**A pattern is not a finding.** Each pattern reads in a fixed order: one sentence, then "Why this may be normal", then the records and the rule. It uses the amber review colour and the word "Pattern". Red marks only an error of the application.

**No model writes a sentence about a company.** Every sentence is a fixed template filled from a record, with a test. A reader can check each word against the record.

**No person is named.** A sole proprietor often registers under a personal name. The build withholds a contractor name that reads like the name of a person, and 49 names that join a business and a person: 88,591 awards carry such a name. The rule and the hand-made list can still miss one.

**A link shows how it was made.** The sources share no key. The build matches an office to a budget agency by name, it groups a contractor's spellings by name, and it matches a project to a budget line by title. Each link stores its method and a score, and the screen shows both. Names that are only alike stay apart, as "names that may be the same contractor".

**The rules are plain code.** Each rule is a function with tests, and its words live in one file. One rule, the last-quarter rush, is written and tested and switched off: the audit reports state yearly amounts only.

**Static files, no server.** The build writes JSON bundles, and the browser loads only the bundle a page needs. The site can sit on a free static host.

## What the checks changed

Phase 0 of the plan read the terms and the documentation of each source before any code. Three findings changed the design.

- The audits API of BetterGov.ph serves local governments only. The build reads the amounts of national agencies from the CC0 dataset.
- The DPWH API forwards each request to the government portal. The application sends no request to it, and the build reads the CC0 dataset.
- The budget dataset holds thousand pesos, and its card says pesos. Three sources confirmed the unit before any amount reached a screen.

The first run on the real files found more.

- PhilGEPS lists 13 cities, provinces and municipalities as national agencies. A review file now sets their kind by hand.
- An acronym matched a school named after a place to a maritime agency. The review file rejects the match.
- Two builds of the same files gave different fingerprints. The database picked a tied value differently in each run, and it added amounts in a different order. The build now breaks each tie by a fixed order and adds amounts as decimals.
- 108,457 rows write "&" as `&AMP;`. A browser check of the first real page found it, and a cleaning rule now decodes it.
- The budget names the central office of one department "Office of the Secretary - Proper". The matching now treats that name as a central office.

## How it was built

I wrote the plan first: the research, the rules that follow from it, the parts and nine phases.
Claude Code then built the phases in order, test first: a sub-agent wrote failing tests from the specification, and the code followed.
Every commit passed lint, type-check, tests, a build, the rules of a public repository and a scan for secrets.

The stack is bun, TypeScript in strict mode, DuckDB for the Parquet files, React, Vite, Tailwind, Vitest and Biome.
The design system is the one of my portfolio, copied unchanged. A test fails if a theme file changes.

## Limits

- The site is not launched, and no lawyer or journalist has reviewed it.
- No person has checked the name matches. Each decision in the review files is marked with who made it.
- PhilGEPS does not hold every award. The records state no bidder count, no paid amount for a project and no owner of a company.
- Released and spent amounts exist for national agencies only.

## What is next

The plan leaves these decisions open: a check of the name, a review before a launch, contact with BetterGov.ph, the licence, the next office with project data, the overlap with the government's own COMPASS site, and the hosting.
