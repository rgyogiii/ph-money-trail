import { chooseTheme, useTheme } from "../theme";

/** The drawing on the button: the mode that a click opens, in a box of 24 by 24. */
const ICONS = {
  dark: "M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z",
  light:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
} as const;

/** The button that changes between light and dark mode. The page follows the system until the first click. */
export function ThemeSwitch() {
  const next = useTheme() === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => chooseTheme(next)}
      // 42 pixels, which is the height of the search field beside it.
      className="flex size-10.5 shrink-0 items-center justify-center rounded-xl border border-line bg-card hover:bg-panel"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5 fill-none stroke-current stroke-[1.75]"
      >
        <path d={ICONS[next]} />
      </svg>
    </button>
  );
}
