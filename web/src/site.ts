/** The name of the application. */
export const SITE_NAME = "PH Money Trail";

/** The public repository with the code, the rule definitions and the documents. */
export const REPO_URL = "https://github.com/romardoinog/ph-money-trail";

/**
 * The address that opens a new issue about one record, with the record named in the title.
 * A report goes to the public repository, so a reader can see it and its answer.
 */
export function reportUrl(kind: string, id: string): string {
  const title = encodeURIComponent(`Problem with ${kind} ${id}`);
  return `${REPO_URL}/issues/new?title=${title}`;
}
