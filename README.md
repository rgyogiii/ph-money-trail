# PH Money Trail

An independent project. Not a government website.

PH Money Trail follows the money of a Philippine government office in five steps: assigned, released, spent, who got it, and what it built.
It reads public records only. A step that no record states shows "Unknown", with the reason and where to get the value.

## Limits

Read these before you use a number from this project.

- **The site is not launched.** This repository holds the code. No public address serves it.
- **No lawyer and no journalist has reviewed it.** The plan asks for that review before a launch.
- **A pattern is not a finding.** A rule found something in the records. Each pattern shows its rule, its records and an ordinary reason for it, and states "This pattern does not show wrongdoing."
- **The records are incomplete.** PhilGEPS does not hold every award. The exports of 2021 hold about a tenth of the awards of the years next to it. 6,705 awards have no amount.
- **Released and spent amounts exist for national agencies only.** They come from the Annual Financial Reports of the Commission on Audit, 2016 to 2025. A city, a barangay or a state university has awards and no such amounts.
- **The records never state three things:** the count of bidders of an award, the amount paid for a DPWH project, and the owners of a company.
- **The build links records by name.** An office on PhilGEPS is matched to a budget agency by its name, and a contractor's spellings are grouped by name. A DPWH project is matched to a budget line by its title. Each link shows its method and its score. A name can match the wrong record.
- **No person has checked the name matches.** The file `pipeline/review/agency-names.csv` records each decision and who made it. Every decision so far is marked `claude`.
- **Some contractor names are withheld.** A contractor name that reads like the name of a person is replaced by "Name withheld: it reads like the name of a person". The build also withholds 49 contractors whose name joins a business and a person. The list of these contractors is private. The rule can withhold a company's name. The rule and the list can miss a person's name, and the title of an award can hold one.
- **The data has a date.** The site shows the day of each download. It does not follow later corrections of a source.

## What it shows

| Screen | Question it answers |
|---|---|
| Start | Where does the national budget of a year go? Links to the offices, places, contractors and projects, key figures, a chart of where to look first, and a map with a box for each large department or fund. The search in the header of every page suggests names. |
| Departments and funds | How much did each department and fund get in a year? One list, with a filter by name and three orders. |
| How to follow the money | What are the five steps? One real example. |
| Department | Where does the budget of this department go in a year? Key figures, a map and a list of its agencies. |
| Office | Where did this office's money go in a year? Key figures, then a map of the five steps, with the details and the source of each one beside it. |
| Contractor | What did this contractor receive, in which years and from which offices? Key figures, then a map of its record, with the details and the source of each part beside it. |
| Graph | Which contractors or offices is this record linked to? A map with a thicker line for a larger sum, and the details and source of each link beside it. |
| Project | What do the records say about this DPWH project? Key figures, then every field that DPWH states. |
| Implementing offices | Which office of DPWH built what? A list with a bar for each sum, in the order that you pick, and the same for the projects of one office. |
| Place | Which offices in this province posted awards? A list with a bar for each sum, in the order that you pick. |
| No awards | Which agencies have a budget and no award on PhilGEPS? |
| Patterns | Which patterns do the eight rules look for, and what did they find? |
| Case file | What have you collected about one record or several? It stays in your browser, and you can export it with every source. |
| Sources and credits | Where do the records come from, and what are their known problems? |

## What this repository holds

It holds code, rule definitions and documents. It holds no data.

- `pipeline/` reads the source files, cleans them, matches the names, runs the rules and writes the result files.
- `web/` is the application: React, with the result files as static JSON. It has no server.
- `pipeline/src/flags/` holds the eight rules as plain code with tests. `definitions.ts` holds the words of each rule.
- `pipeline/review/` holds the hand-checked decisions about office names and kinds of office.
- `data/manifest.json` holds the fingerprints of one build. It is the only output of the build in the repository.
- `docs/decisions.md` records what was checked before the build and each decision. `docs/case-study.md` tells how the project was built.

The result files name real companies, so git ignores them. Every test uses invented records and invented names.

## Run it

You need [bun](https://bun.sh) 1.3 or newer.

```bash
bun install
```

The build needs the private list `pipeline/private/withheld-contractors.csv`, which is not in the repository. To build without the list, create the file with only the line `contractor_id,decided_by,note`. The results then show the contractors that the list withholds, and their fingerprints differ from `data/manifest.json`.

Build the data. The first run downloads four files (1.4 GB) from Hugging Face, each at a pinned commit, and checks the SHA-256 sum of each file. A run takes 4 to 12 minutes and writes about 1.6 GB to `pipeline/out/`.

```bash
bun run build:data
```

Check the results and write the manifest.

```bash
bun run verify:data
```

Start the application. The dev server reads the results from `pipeline/out/`.

```bash
bun run dev
```

Build the static site. The command writes the application to `web/dist/` and copies the results to `web/dist/data/`.

```bash
bun run build:site
```

## Checks

Turn the hook on once after you clone the repository.

```bash
git config core.hooksPath .githooks
```

The hook runs `bun run ci` before each push. A failed step stops the push.
The steps are lint and type-check, tests, the build of the application, the rules of a public repository, and a scan for secrets.
The workflow in `.github/workflows/ci.yml` runs the same steps, and it checks each new package.

## Sources and credits

The data comes from public records of the Philippine government that the volunteers of [BetterGov.ph](https://bettergov.ph) collected, cleaned and published.
`NOTICE` names each dataset, its licence and its credit. The page "Sources and credits" of the application also lists the known problems of each source.

BetterGov.ph did not review this project and does not endorse it.

## Report a problem

Each record page has the link "Report a problem with this record". It opens an issue in this repository.

## Licence

The code is under the MIT licence. See `LICENSE`.
The project is not for profit.
