/** The HTML entities that the PhilGEPS exports leave in a name or a title, each with its plain character. */
const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&nbsp;": " ",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
  "&apos;": "'",
  "&#39;": "'",
};

const ENTITY = /&(?:amp|nbsp|quot|lt|gt|apos|#39);/gi;

/**
 * Writes the HTML entities of a text as plain characters, one time. An entity that is not in the list stays.
 * @example
 * decodeEntities("A &AMP; B TRADING") // → "A & B TRADING"
 */
export function decodeEntities(text: string): string {
  return text.replace(
    ENTITY,
    (entity) => ENTITIES[entity.toLowerCase()] ?? entity,
  );
}
