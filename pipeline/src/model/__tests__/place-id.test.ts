import { describe, expect, it } from "vitest";
import { placeId } from "../ids";

describe("placeId", () => {
  it.each([
    { region: "Region IV-A", province: "Laguna", id: "p-region-iv-a-laguna" },
    {
      region: "NCR",
      province: "Metro Manila, 2nd District",
      id: "p-ncr-metro-manila-2nd-district",
    },
    {
      region: " CAR ",
      province: "Mountain Province",
      id: "p-car-mountain-province",
    },
    {
      region: "NCR",
      province: "Manila (City)",
      id: "p-ncr-manila-city",
    },
    {
      region: "NCR",
      province: "Las Piñas",
      id: "p-ncr-las-pi-as",
    },
  ])("makes $id from $region and $province", ({ region, province, id }) => {
    expect(placeId(region, province)).toBe(id);
  });
});
