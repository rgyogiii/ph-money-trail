import { WITHHELD_NAME } from "../clean/persons";
import { contractorGroupKey } from "../match/normalize";
import { type Link, type ProjectRecord } from "../model/records";
import { joinPartners, partnerNames } from "../projects/dpwh";
import { type PersonCheck } from "./withheld-names";

/** A part of a name in round brackets, such as "(FORMERLY: ...)". */
const BRACKETS = /\([^()]*\)/g;

/**
 * Finds the PhilGEPS contractor that a DPWH contractor name means.
 * The two sources share no code for a company, so the name is the only link: first the whole name, then the name
 * without its bracketed parts, with a lower score.
 */
export function linkProjectContractor(
  name: string | null,
  contractors: ReadonlyMap<string, string>,
): { id: string; link: Link } | null {
  if (name == null) return null;
  const whole = contractors.get(contractorGroupKey(name));
  if (whole != null) {
    return {
      id: whole,
      link: { method: "Same name after normalizing", score: 1 },
    };
  }
  const plain = contractors.get(
    contractorGroupKey(name.replace(BRACKETS, " ")),
  );
  if (plain == null) return null;
  return {
    id: plain,
    link: {
      method: "Same name after normalizing, without the text in brackets",
      score: 0.9,
    },
  };
}

/**
 * Fills in the partners of a joint venture, each with its own link to a PhilGEPS contractor.
 * A partner for which `namesPerson` is true is withheld, also in the contractor name of the project.
 */
export function linkPartners(
  project: ProjectRecord,
  contractors: ReadonlyMap<string, string>,
  namesPerson: (name: string) => boolean,
) {
  const names = partnerNames(project.contractorName);
  if (names.length === 0) return;
  project.partners = names.map((name) => {
    if (namesPerson(name)) {
      return { name: WITHHELD_NAME, contractorId: null, link: null };
    }
    const found = linkProjectContractor(name, contractors);
    return {
      name,
      contractorId: found?.id ?? null,
      link: found?.link ?? null,
    };
  });
  project.contractorName = joinPartners(
    project.partners.map((partner) => partner.name),
  );
}

/**
 * Links a project to its PhilGEPS contractor, or withholds a contractor name that names a person.
 * It returns whether the project names a company.
 */
export function linkContractor(
  project: ProjectRecord,
  contractors: ReadonlyMap<string, string>,
  check: PersonCheck,
): boolean {
  if (project.contractorName == null) return false;
  // The list holds whole names. The split into partners would hide a listed name such as "Example Mill / Cruz Farm".
  if (check.isListed(project.contractorName)) {
    project.contractorName = WITHHELD_NAME;
    return false;
  }
  // The partners come before the form of the whole name: one partner's words can hide that another one is a person.
  linkPartners(project, contractors, check.namesPerson);
  if (project.partners.some((partner) => partner.name === WITHHELD_NAME)) {
    return false;
  }
  if (
    project.partners.length === 0 &&
    check.namesPerson(project.contractorName)
  ) {
    project.contractorName = WITHHELD_NAME;
    return false;
  }
  const found = linkProjectContractor(project.contractorName, contractors);
  project.contractorId = found?.id ?? null;
  project.contractorLink = found?.link ?? null;
  return true;
}
