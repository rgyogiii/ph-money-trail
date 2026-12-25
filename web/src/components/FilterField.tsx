import { useId } from "react";
import { SearchIcon } from "./SearchIcon";

/** The text field that filters the list below it. It looks like the search in the header. */
export function FilterField({
  label,
  value,
  onChange,
}: {
  /** What the visitor can type. It stands inside the empty field, and a screen reader always reads it. */
  label: string;
  value: string;
  onChange(value: string): void;
}) {
  const id = useId();
  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchIcon />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        // iOS zooms into a field whose text is smaller than 16 pixels. From `sm` on it is as high as a dropdown.
        className="w-full rounded-xl border border-line bg-card py-2 pr-3 pl-10 text-base text-ellipsis text-ink placeholder:text-muted sm:text-sm"
      />
    </div>
  );
}
