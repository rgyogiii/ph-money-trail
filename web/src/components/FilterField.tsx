import { useId } from "react";

/** The text field that filters the list below it. Its label looks like the label of a dropdown beside it. */
export function FilterField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange(value: string): void;
}) {
  const id = useId();
  return (
    <div className="flex w-full max-w-xl flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // iOS zooms into a field whose text is smaller than 16 pixels. From `sm` on it is as high as a dropdown.
        className="w-full rounded-xl border border-line bg-card px-3 py-2 text-base text-ink sm:text-sm"
      />
    </div>
  );
}
