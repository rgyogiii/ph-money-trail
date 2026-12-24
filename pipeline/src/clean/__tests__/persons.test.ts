import { describe, expect, it } from "vitest";
import { type Award } from "../../model/records";
import {
  BUSINESS_WORDS,
  readsLikePerson,
  WITHHELD_NAME,
  withholdPerson,
} from "../persons";

const REQUIRED_WORDS = [
  "INC",
  "CORP",
  "CORPORATION",
  "COMPANY",
  "TRADING",
  "ENTERPRISES",
  "CONSTRUCTION",
  "BUILDERS",
  "SUPPLY",
  "SERVICES",
  "STORE",
  "HARDWARE",
  "COOPERATIVE",
  "CATERING",
];

function award(overrides: Partial<Award> = {}): Award {
  return {
    ref: "1001",
    officeKey: "BUREAU OF SAMPLE SERVICES",
    officeName: "Bureau of Sample Services",
    title: "Office chairs",
    contractorKey: "JUAN DELA CRUZ",
    contractorName: "Juan Dela Cruz",
    amount: 1200.5,
    approvedBudget: 1500,
    awardDate: "2024-03-05",
    year: 2024,
    publishedDate: "2024-02-01",
    closingDate: "2024-02-15",
    mode: "Public Bidding",
    lineItems: 2,
    ...overrides,
  };
}

describe("BUSINESS_WORDS", () => {
  it.each(REQUIRED_WORDS)("marks %s as a business word", (word) => {
    expect(BUSINESS_WORDS.has(word)).toBe(true);
  });

  it("holds none of CO, SALES, VAN and CAR, and still holds COMPANY and CORP", () => {
    const held = ["CO", "SALES", "VAN", "CAR", "COMPANY", "CORP"].filter(
      (word) => BUSINESS_WORDS.has(word),
    );

    expect(held).toEqual(["COMPANY", "CORP"]);
  });

  it("holds only single words in upper case", () => {
    for (const word of BUSINESS_WORDS) {
      expect(word).toBe(word.toUpperCase());
      expect(word).not.toContain(" ");
    }
  });
});

describe("readsLikePerson", () => {
  it.each([
    "Juan Dela Cruz",
    "DELA CRUZ, JUAN M.",
    "MR. JUAN DELA CRUZ",
    "Engr. Maria Santos",
    "maria santos",
  ])("reads %j as the name of a person", (name) => {
    expect(readsLikePerson(name)).toBe(true);
  });

  it.each([
    "J. Cruz Enterprises",
    "Maria Santos Catering Services",
    "Luntian Builders",
    "MABINI HARDWARE TRADING",
    "Luntian 88 Ventura",
    "Luntian",
    "",
    "   ",
  ])("does not read %j as the name of a person", (name) => {
    expect(readsLikePerson(name)).toBe(false);
  });

  it.each([
    "Maria Co",
    "Juan Sales",
    "Pedro Van Santos",
    "Ana Car",
    "MARIA CO.",
  ])(
    "reads %j, with a family name that is also a word of trade, as a person",
    (name) => {
      expect(readsLikePerson(name)).toBe(true);
    },
  );

  it.each([
    "Bughaw Trading Co",
    "Luntian Sales Center",
    "Dilaw Car Rental",
    "Pula Van Transport",
    "Luntian Builders and Co., Inc.",
  ])(
    "does not read %j, which has another business word, as a person",
    (name) => {
      expect(readsLikePerson(name)).toBe(false);
    },
  );

  it.each(REQUIRED_WORDS)(
    "does not read a name with the word %s as a person",
    (word) => {
      expect(readsLikePerson(`Juan Santos ${word}`)).toBe(false);
    },
  );
});

describe("withholdPerson", () => {
  it("uses the stated text for a withheld name", () => {
    expect(WITHHELD_NAME).toBe(
      "Name withheld: it reads like the name of a person",
    );
  });

  it("returns the same award when it has no contractor name", () => {
    const input = award({ contractorKey: null, contractorName: null });
    const result = withholdPerson(input);
    expect(result.withheld).toBe(false);
    expect(result.award).toBe(input);
  });

  it("returns the same award when the contractor name is a business", () => {
    const input = award({
      contractorKey: "LUNTIAN BUILDERS",
      contractorName: "Luntian Builders",
    });
    const result = withholdPerson(input);
    expect(result.withheld).toBe(false);
    expect(result.award).toBe(input);
  });

  it("replaces the name and clears the key of a person, and keeps every other field", () => {
    const result = withholdPerson(award());
    expect(result).toEqual({
      withheld: true,
      award: award({ contractorKey: null, contractorName: WITHHELD_NAME }),
    });
  });

  it("does not change the input award", () => {
    const input = award();
    const result = withholdPerson(input);
    expect(result.award).not.toBe(input);
    expect(input).toEqual(award());
  });
});
