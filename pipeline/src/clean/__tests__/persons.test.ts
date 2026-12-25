import { describe, expect, it } from "vitest";
import { type Award } from "../../model/records";
import {
  BUSINESS_WORDS,
  readsLikePerson,
  WITHHELD_IN_TITLE,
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
    const result = withholdPerson(input, readsLikePerson);
    expect(result.withheld).toBe(false);
    expect(result.award).toBe(input);
  });

  it("returns the same award when the contractor name is a business", () => {
    const input = award({
      contractorKey: "LUNTIAN BUILDERS",
      contractorName: "Luntian Builders",
    });
    const result = withholdPerson(input, readsLikePerson);
    expect(result.withheld).toBe(false);
    expect(result.award).toBe(input);
  });

  it("replaces the name and clears the key of a person, and keeps every other field", () => {
    const result = withholdPerson(award(), readsLikePerson);
    expect(result).toEqual({
      withheld: true,
      award: award({ contractorKey: null, contractorName: WITHHELD_NAME }),
    });
  });

  it("does not change the input award", () => {
    const input = award();
    const result = withholdPerson(input, readsLikePerson);
    expect(result.award).not.toBe(input);
    expect(input).toEqual(award());
  });

  it("withholds a name with a business word when the passed check is true, and keeps its neighbour", () => {
    const hidden = "Example Rice Mill / Juan Dela Cruz";
    const kept = "Example Rice Mill / Maria Santos";
    const namesPerson = (name: string) => name === hidden;
    const neighbour = award({ contractorKey: kept, contractorName: kept });

    expect(
      withholdPerson(
        award({ contractorKey: hidden, contractorName: hidden }),
        namesPerson,
      ),
    ).toEqual({
      withheld: true,
      award: award({ contractorKey: null, contractorName: WITHHELD_NAME }),
    });
    expect(withholdPerson(neighbour, namesPerson)).toEqual({
      withheld: false,
      award: neighbour,
    });
  });

  it("does not call the passed check for an award with no contractor name", () => {
    const asked: Array<string> = [];
    const input = award({ contractorKey: null, contractorName: null });

    const result = withholdPerson(input, (name) => {
      asked.push(name);
      return true;
    });

    expect(result).toEqual({ withheld: false, award: input });
    expect(asked).toEqual([]);
  });
});

describe("withholdPerson, the title of a withheld award", () => {
  /** The title of the award after its contractor name is withheld. */
  function withheldTitle(
    contractorName: string,
    title: string | null,
  ): string | null {
    const input = award({ contractorName, title });
    return withholdPerson(input, () => true).award.title;
  }

  it("uses the stated text in place of a name in a title", () => {
    expect(WITHHELD_IN_TITLE).toBe("[name withheld]");
  });

  it("replaces the name, keeps every other field and does not change the input award", () => {
    const title = "Snacks from Juan Dela Cruz for the Seminar";
    const input = award({ title });

    const result = withholdPerson(input, readsLikePerson);

    expect(result).toEqual({
      withheld: true,
      award: award({
        title: "Snacks from [name withheld] for the Seminar",
        contractorKey: null,
        contractorName: WITHHELD_NAME,
      }),
    });
    expect(input).toEqual(award({ title }));
  });

  it.each([
    {
      case: "other letter case",
      name: "Juan Dela Cruz",
      title: "Meals by JUAN dela CRUZ",
      expected: "Meals by [name withheld]",
    },
    {
      case: "no full stop and a double space",
      name: "Juan S. Dela Cruz",
      title: "Meals by JUAN S DELA  CRUZ",
      expected: "Meals by [name withheld]",
    },
    {
      case: "no space after a full stop and a hyphen",
      name: "Juan S. Dela Cruz",
      title: "Meals by Juan S.Dela-Cruz",
      expected: "Meals by [name withheld]",
    },
    {
      case: "every occurrence",
      name: "Juan Dela Cruz",
      title: "Juan Dela Cruz meals, paid to JUAN DELA CRUZ",
      expected: "[name withheld] meals, paid to [name withheld]",
    },
    {
      case: "brackets around the name",
      name: "Juan Dela Cruz",
      title: "Catering (Juan Dela Cruz)",
      expected: "Catering ([name withheld])",
    },
    {
      case: "a title that is only the name",
      name: "Juan Dela Cruz",
      title: "Juan Dela Cruz",
      expected: "[name withheld]",
    },
    {
      case: "a final full stop",
      name: "Juan Dela Cruz",
      title: "Meals from Juan Dela Cruz.",
      expected: "Meals from [name withheld].",
    },
    {
      case: "letters with accents",
      name: "José Peña",
      title: "Meals from JOSÉ PEÑA for staff",
      expected: "Meals from [name withheld] for staff",
    },
    {
      case: "round brackets inside the name",
      name: "Juan (Jun) Dela Cruz",
      title: "Meals from Juan (Jun) Dela Cruz today",
      expected: "Meals from [name withheld] today",
    },
    {
      case: "an open square bracket inside the name",
      name: "Juan [Jun Dela Cruz",
      title: "Meals from Juan [Jun Dela Cruz today",
      expected: "Meals from [name withheld] today",
    },
    {
      case: "a name that joins a business and a person",
      name: "Example Rice Mill / Juan Dela Cruz",
      title: "Rice from Example Rice Mill - Juan Dela Cruz",
      expected: "Rice from [name withheld]",
    },
  ])("replaces the name in a title: $case", ({ name, title, expected }) => {
    expect(withheldTitle(name, title)).toBe(expected);
  });

  it.each([
    { name: "Ana Cruz", title: "Repairs by Diana Cruzado" },
    { name: "Ana Cruz", title: "Repairs by Diana Cruz" },
    { name: "Ana Cruz", title: "Repairs by Ana Cruzado" },
    { name: "Ana Cruz", title: "Repairs by Ana Cruzé" },
    { name: "Juan Dela Cruz", title: "Office chairs" },
    { name: "Juan Dela Cruz", title: null },
  ])(
    "keeps the title $title, which does not hold the whole words of $name",
    ({ name, title }) => {
      expect(withheldTitle(name, title)).toBe(title);
    },
  );

  it("keeps the title of an award that is not withheld, also with the contractor's name in it", () => {
    const input = award({ title: "Snacks from Juan Dela Cruz" });

    const result = withholdPerson(input, () => false);

    expect(result.withheld).toBe(false);
    expect(result.award.title).toBe("Snacks from Juan Dela Cruz");
  });
});
