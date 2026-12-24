import { describe, expect, it } from "vitest";
import {
  comparisonKey,
  contractorGroupKey,
  looseKey,
  nameKey,
  nameSimilarity,
} from "../normalize";

describe("nameKey", () => {
  it.each([
    { input: "  Luntian   Builders ", key: "LUNTIAN BUILDERS" },
    { input: "Luntian\t\n Builders", key: "LUNTIAN BUILDERS" },
    { input: "Ｌｕｎｔｉａｎ　Builders", key: "LUNTIAN BUILDERS" },
    { input: "Luntian Builders, Inc.", key: "LUNTIAN BUILDERS, INC." },
    { input: "   ", key: "" },
  ])("normalizes width, case and spacing of $input", ({ input, key }) => {
    expect(nameKey(input)).toBe(key);
  });
});

describe("looseKey", () => {
  it.each([
    {
      input: "Department of Education - Division of Albay",
      key: "DEPARTMENT OF EDUCATION DIVISION OF ALBAY",
    },
    {
      input: "Technical Education & Skills Development Authority",
      key: "TECHNICAL EDUCATION AND SKILLS DEVELOPMENT AUTHORITY",
    },
    { input: "Sinag&Tala", key: "SINAG AND TALA" },
    {
      input: 'M.H.T, Tala\'t "Sinag" `Alon` Bayani’s',
      key: "MHT TALAT SINAG ALON BAYANIS",
    },
    {
      input: "Alon/Sinag (Tala): 2nd-District",
      key: "ALON SINAG TALA 2ND DISTRICT",
    },
    { input: "Peña 24 Trading", key: "PEÑA 24 TRADING" },
    { input: "", key: "" },
    { input: " -- () ", key: "" },
  ])(
    "keeps only letters, digits and single spaces of $input",
    ({ input, key }) => {
      expect(looseKey(input)).toBe(key);
    },
  );
});

describe("contractorGroupKey", () => {
  it.each([
    {
      input: "M.H.T. Trading & Supply, Inc.",
      key: "MHT TRADING AND SUPPLY INC",
    },
    {
      input: "MHT Trading and Supply Incorporated",
      key: "MHT TRADING AND SUPPLY INC",
    },
    {
      input: "Peña-Cruz Builders (Formerly: PC Builders)",
      key: "PEÑA CRUZ BUILDERS FORMERLY PC BUILDERS",
    },
    { input: "Luntian Builders Corporation", key: "LUNTIAN BUILDERS CORP" },
    { input: "Bagwis Pharma Company Limited", key: "BAGWIS PHARMA CO LTD" },
    { input: "Companymax Limitedo", key: "COMPANYMAX LIMITEDO" },
    { input: "...", key: "" },
  ])("shortens whole legal-form words in $input", ({ input, key }) => {
    expect(contractorGroupKey(input)).toBe(key);
  });
});

describe("comparisonKey", () => {
  it.each([
    { input: "M H T Const. & Supply", key: "MHT CONSTRUCTION SUPPLY" },
    {
      input: "MHT Construction and Supplies, Inc.",
      key: "MHT CONSTRUCTION SUPPLY",
    },
    { input: "The Luntian Bldrs. Co.", key: "LUNTIAN BUILDERS" },
  ])("reduces $input to $key", ({ input, key }) => {
    expect(comparisonKey(input)).toBe(key);
  });

  it.each([
    { short: "CONST", full: "CONSTRUCTION" },
    { short: "CONSTN", full: "CONSTRUCTION" },
    { short: "ENT", full: "ENTERPRISES" },
    { short: "ENTERPRISE", full: "ENTERPRISES" },
    { short: "GEN", full: "GENERAL" },
    { short: "MDSE", full: "MERCHANDISE" },
    { short: "TRDG", full: "TRADING" },
    { short: "DEVT", full: "DEVELOPMENT" },
    { short: "DEV", full: "DEVELOPMENT" },
    { short: "SVCS", full: "SERVICES" },
    { short: "SERVICE", full: "SERVICES" },
    { short: "BLDRS", full: "BUILDERS" },
    { short: "BUILDER", full: "BUILDERS" },
    { short: "PHILS", full: "PHILIPPINES" },
    { short: "PHIL", full: "PHILIPPINES" },
    { short: "SUPPLIES", full: "SUPPLY" },
    { short: "INTL", full: "INTERNATIONAL" },
    { short: "MFG", full: "MANUFACTURING" },
    { short: "MKTG", full: "MARKETING" },
  ])("expands $short to $full", ({ short, full }) => {
    expect(comparisonKey(`Sinag ${short}`)).toBe(`SINAG ${full}`);
  });

  it("leaves a word that only starts with an abbreviation", () => {
    expect(comparisonKey("Constancia Genaro Devera")).toBe(
      "CONSTANCIA GENARO DEVERA",
    );
  });

  it("drops legal-form and filler words", () => {
    expect(
      comparisonKey(
        "The Sinag of Tala and Alon Incorporated Corporation Company Limited",
      ),
    ).toBe("SINAG TALA ALON");
  });

  it.each([
    { input: "A B Trading C D", key: "AB TRADING CD" },
    { input: "M & H Trading", key: "MH TRADING" },
    { input: "Sinag J Trading", key: "SINAG J TRADING" },
  ])("joins neighbouring one-letter words of $input", ({ input, key }) => {
    expect(comparisonKey(input)).toBe(key);
  });
});

describe("nameSimilarity", () => {
  it.each([
    { a: "", b: "Luntian Builders" },
    { a: "Luntian Builders", b: "..." },
    { a: "", b: "" },
  ])("is 0 when a name has no group key ($a / $b)", ({ a, b }) => {
    expect(nameSimilarity(a, b)).toBe(0);
  });

  it("is 1 when the group keys are equal", () => {
    expect(nameSimilarity("Luntian Builders", "LUNTIAN  BUILDERS.")).toBe(1);
  });

  it("is 0.95 when only the comparison keys are equal", () => {
    expect(
      nameSimilarity(
        "M H T Const. & Supply",
        "MHT Construction and Supplies, Inc.",
      ),
    ).toBe(0.95);
  });

  it("is the Dice coefficient of the character bigrams", () => {
    expect(nameSimilarity("NIGHT", "NACHT")).toBe(0.25);
  });

  it("counts a repeated bigram as often as it appears", () => {
    // AAAA has three AA bigrams and AA has one: 2 x 1 / (3 + 1).
    expect(nameSimilarity("AAAA", "AA")).toBe(0.5);
  });

  it("caps the score at 0.94 when the keys differ only in spacing", () => {
    expect(nameSimilarity("Lun tian", "Luntian")).toBe(0.94);
  });

  it.each([
    { a: "A", b: "B" },
    { a: "A", b: "AB" },
    { a: "Inc", b: "Corp" },
  ])("is 0 when a comparison key has no bigrams ($a / $b)", ({ a, b }) => {
    expect(nameSimilarity(a, b)).toBe(0);
  });

  it.each([
    { a: "NIGHT", b: "NACHT" },
    { a: "AAAA", b: "AA" },
    { a: "Luntian Builders", b: "Mabini Hardware Trading" },
    { a: "M H T Const. & Supply", b: "MHT Construction and Supplies, Inc." },
    { a: "", b: "Luntian Builders" },
  ])("gives the same score in both directions ($a / $b)", ({ a, b }) => {
    expect(nameSimilarity(a, b)).toBe(nameSimilarity(b, a));
  });
});
