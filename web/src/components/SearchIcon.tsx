/** The magnifying glass at the left end of a search field. The field needs a parent with the class `relative` and room at its left. */
export function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      strokeLinecap="round"
      className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 fill-none stroke-muted stroke-2"
    >
      <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5" />
    </svg>
  );
}
