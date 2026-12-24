import { useId } from "react";

/** A labelled select. */
export function Picker({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ id: string; title: string }>;
  onChange(id: string): void;
}) {
  // The label stays outside, so its text does not include the options.
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <select
        id={id}
        className="max-w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.title}
          </option>
        ))}
      </select>
    </div>
  );
}

/** The choice of the year of a page. A choice opens the address of that year. */
export function YearPicker({
  year,
  years,
  hrefOfYear,
}: {
  /** The year that the page shows. */
  year: number;
  /** The years to offer, in their order. */
  years: ReadonlyArray<number>;
  hrefOfYear(year: number): string;
}) {
  // An address can name a year outside the list. The select needs an option for it, or it would show another year.
  const options = years.includes(year) ? years : [year, ...years];
  return (
    <Picker
      label="Year"
      value={String(year)}
      options={options.map((item) => ({
        id: String(item),
        title: String(item),
      }))}
      onChange={(value) => {
        window.location.hash = hrefOfYear(Number(value));
      }}
    />
  );
}
