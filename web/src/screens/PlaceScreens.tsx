import { type PlaceOfficeRow } from "@ph-money-trail/pipeline/model/files";
import {
  OFFICE_KINDS,
  type OfficeKind,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AmountList } from "../components/AmountList";
import { SourceNote } from "../components/facts";
import { Missing } from "../components/Missing";
import { Picker } from "../components/Picker";
import { PlaceSearch } from "../components/PlaceSearch";
import { PlacesGlance } from "../components/PlacesGlance";
import { Answer, ErrorNote, Loading, Section } from "../components/ui";
import { loadMeta, loadPlaceOffices, loadPlaces } from "../data/load";
import { useOpenForVisit, useResource } from "../hooks";
import { type AmountRow, knownSum } from "../lib/amountRows";
import { placeRow } from "../lib/places";
import { hrefOf } from "../lib/route";
import { placeAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

const PLACE_SORTS = [
  { id: "amount", title: "Largest amount" },
  { id: "count", title: "Most offices" },
  { id: "name", title: "Name" },
  { id: "region", title: "Region" },
] as const;

const OFFICE_SORTS = [
  { id: "amount", title: "Largest amount" },
  { id: "count", title: "Most awards" },
  { id: "name", title: "Name" },
] as const;

const CAPTION = "The amounts are sums of awards.";

/** The search beside the figures and the largest places. The full list opens below them after one click. */
export function PlacesScreen() {
  const places = useResource("places", loadPlaces);
  const { isOpen, open } = useOpenForVisit("allPlaces");
  const fullList = useRef<HTMLDivElement>(null);
  const rows = useMemo(
    () => (places.status === "ready" ? places.data.map(placeRow) : []),
    [places],
  );
  if (places.status === "loading") return <Loading />;
  if (places.status === "error") return <ErrorNote message={places.message} />;

  function showAll() {
    // The list must be on the page before its first row can take the focus.
    flushSync(open);
    fullList.current?.querySelector("a")?.focus();
  }

  const count = countOf(rows.length, "place");
  return (
    <>
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2 lg:items-start">
        <div className="space-y-5">
          <Answer
            question="Which place do you want to look at?"
            sentences={[
              `PhilGEPS states a province for the offices of ${count}. Pick one to see its offices, largest first.`,
            ]}
          />
          <PlaceSearch rows={rows} />
        </div>
        <PlacesGlance
          places={places.data}
          onShowAll={isOpen ? null : showAll}
        />
      </div>
      {isOpen && (
        <div ref={fullList}>
          <Section title={`All ${count}`}>
            <AmountList
              label="Places"
              rows={rows}
              noun="place"
              countNoun="office"
              sorts={PLACE_SORTS}
              caption={CAPTION}
              empty="No place."
              first={rows.length}
            />
          </Section>
        </div>
      )}
    </>
  );
}

const ALL_KINDS = "all";

async function loadPlace(id: string) {
  const [places, offices, meta] = await Promise.all([
    loadPlaces(),
    loadPlaceOffices(id),
    loadMeta(),
  ]);
  const place = places.find((item) => item.id === id) ?? null;
  return { place, offices, meta };
}

/** The kinds of office that the place has, in the order of its list, after the option for every kind. */
function kindOptionsOf(
  offices: ReadonlyArray<PlaceOfficeRow>,
): Array<{ id: string; title: string }> {
  const seen = new Set<OfficeKind>();
  const options = [{ id: ALL_KINDS, title: "Every kind of office" }];
  for (let i = 0, len = offices.length; i < len; i++) {
    const kind = offices[i]?.[2];
    if (kind == null || seen.has(kind)) continue;
    seen.add(kind);
    options.push({ id: kind, title: OFFICE_KINDS[kind] });
  }
  return options;
}

function officeRow(office: PlaceOfficeRow): AmountRow {
  const [id, name, kind, city, total, count] = office;
  return {
    id,
    name,
    href: hrefOf({ view: "office", id, year: null }),
    note: `${OFFICE_KINDS[kind]}${city == null ? "" : ` · ${city}`}`,
    amount: knownSum(total),
    count,
    region: null,
    year: null,
  };
}

/** The offices of one place, with a filter by kind. */
function PlaceOffices({ offices }: { offices: ReadonlyArray<PlaceOfficeRow> }) {
  const [kind, setKind] = useState<string>(ALL_KINDS);
  const options = useMemo(() => kindOptionsOf(offices), [offices]);
  const rows = useMemo(
    () =>
      offices
        .filter((office) => kind === ALL_KINDS || office[2] === kind)
        .map(officeRow),
    [offices, kind],
  );
  return (
    <AmountList
      label="Offices"
      rows={rows}
      noun="office"
      countNoun="award"
      sorts={OFFICE_SORTS}
      filter={
        <Picker
          label="Kind of office"
          value={kind}
          options={options}
          onChange={setKind}
        />
      }
      caption={CAPTION}
      empty="No office of this kind."
    />
  );
}

/** The offices of one place that posted awards, largest first. */
export function PlaceScreen({ id }: { id: string }) {
  const data = useResource(`place:${id}`, () => loadPlace(id));
  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNote message={data.message} />;
  const { place, offices, meta } = data.data;
  if (place == null || offices == null) return <Missing what="place" />;
  return (
    <>
      <Answer
        about={`${place.province}, ${place.region}`}
        question="Which offices in this place posted awards?"
        sentences={[placeAnswer(place)]}
      />
      <PlaceOffices offices={offices} />
      <SourceNote
        source="philgeps"
        date={meta.sources.philgeps?.retrieved ?? ""}
        method="The place is the region and province that PhilGEPS states for the office"
      />
    </>
  );
}
