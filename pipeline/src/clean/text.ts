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

function decodeOnce(text: string): string {
  return text.replace(
    ENTITY,
    (entity) => ENTITIES[entity.toLowerCase()] ?? entity,
  );
}

/**
 * Writes the HTML entities of a text as plain characters. An entity that is not in the list stays.
 * The exports encode some texts twice, so the text is decoded two times.
 * @example
 * decodeEntities("A &AMP; B TRADING") // → "A & B TRADING"
 * decodeEntities("A &AMP;AMP; B TRADING") // → "A & B TRADING"
 */
export function decodeEntities(text: string): string {
  return decodeOnce(decodeOnce(text));
}
