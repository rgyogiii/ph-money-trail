import {
  type PlaceOfficeRow,
  type PlaceRecord,
} from "@ph-money-trail/pipeline/model/files";
import { formatPesos } from "@ph-money-trail/pipeline/model/format";
import {
  OFFICE_KINDS,
  type OfficeKind,
} from "@ph-money-trail/pipeline/model/records";
import { useMemo, useState } from "react";
import { SourceNote } from "../components/facts";
import { Picker } from "../components/Picker";
import {
  Answer,
  Button,
  ErrorNote,
  Loading,
  Missing,
  RecordList,
  Section,
} from "../components/ui";
import { loadMeta, loadPlaceOffices, loadPlaces } from "../data/load";
import { useResource } from "../hooks";
import { hrefOf } from "../lib/route";
import { placeAnswer } from "../lib/sentences";
import { countOf } from "../lib/words";

/** How many offices a place shows before "Show more". */
const FIRST_OFFICES = 50;

/** Groups the places by region, regions and provinces in the order of the alphabet. */
function byRegion(
  places: ReadonlyArray<PlaceRecord>,
): Array<{ region: string; places: Array<PlaceRecord> }> {
  const regions = new Map<string, Array<PlaceRecord>>();
  for (let i = 0, len = places.length; i < len; i++) {
    const place = places[i];
    if (place == null) continue;
    const list = regions.get(place.region);
    if (list == null) regions.set(place.region, [place]);
    else list.push(place);
  }
  const groups: Array<{ region: string; places: Array<PlaceRecord> }> = [];
  for (const [region, list] of regions) {
    list.sort((left, right) => left.province.localeCompare(right.province));
    groups.push({ region, places: list });
  }
  return groups.sort((left, right) => left.region.localeCompare(right.region));
}

/** Every place, by region. */
export function PlacesScreen() {
  const places = useResource("places", loadPlaces);
  const groups = useMemo(
    () => (places.status === "ready" ? byRegion(places.data) : []),
    [places],
  );
  if (places.status === "loading") return <Loading />;
  if (places.status === "error") return <ErrorNote message={places.message} />;
  return (
    <>
      <Answer
        question="Which place do you want to look at?"
        sentences={[
          `PhilGEPS states a province for the offices of ${countOf(places.data.length, "place")}. Pick one to see its offices, largest first.`,
        ]}
      />
      {groups.map((group) => (
        <Section key={group.region} title={group.region}>
          <RecordList
            empty="No place."
            rows={group.places.map((place) => ({
              key: place.id,
              href: hrefOf({ view: "place", id: place.id }),
              name: place.province,
              note: countOf(place.offices, "office"),
              value: formatPesos(place.total),
            }))}
          />
        </Section>
      ))}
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

/** The offices of one place that posted awards, largest first. */
export function PlaceScreen({ id }: { id: string }) {
  const [kind, setKind] = useState<string>(ALL_KINDS);
  const [limit, setLimit] = useState(FIRST_OFFICES);
  const data = useResource(`place:${id}`, () => loadPlace(id));
  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNote message={data.message} />;
  const { place, offices, meta } = data.data;
  if (place == null || offices == null) return <Missing what="place" />;

  const options = kindOptionsOf(offices);
  const shown = offices.filter(
    (office) => kind === ALL_KINDS || office[2] === kind,
  );
  return (
    <>
      <Answer
        about={`${place.province}, ${place.region}`}
        question="Which offices in this place posted awards?"
        sentences={[placeAnswer(place)]}
      />
      <Picker
        label="Kind of office"
        value={kind}
        options={options}
        onChange={(value) => {
          setKind(value);
          setLimit(FIRST_OFFICES);
        }}
      />
      <RecordList
        empty="No office of this kind."
        rows={shown
          .slice(0, limit)
          .map(([officeId, name, officeKind, city, total, count]) => ({
            key: officeId,
            href: hrefOf({ view: "office", id: officeId, year: null }),
            name,
            note: `${OFFICE_KINDS[officeKind]}${city == null ? "" : ` · ${city}`} · ${countOf(count, "award")}`,
            value: formatPesos(total),
          }))}
      />
      {shown.length > limit && (
        <Button onClick={() => setLimit(limit + 200)}>
          Show more of the {countOf(shown.length, "office")}
        </Button>
      )}
      <SourceNote
        source="philgeps"
        date={meta.sources.philgeps?.retrieved ?? ""}
        method="The place is the region and province that PhilGEPS states for the office"
      />
    </>
  );
}
