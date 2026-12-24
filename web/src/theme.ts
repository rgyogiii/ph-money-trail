/** The light or dark mode of the page. `html[data-theme]` holds it, and the colours of the theme follow it. */
import { useSyncExternalStore } from "react";
import { deviceStorage } from "./deviceStorage";

/** The two modes of the page. */
export type Theme = "light" | "dark";

/** The key of the stored choice. `public/theme-choice.js` reads it before the first paint. */
const THEME_KEY = "ph-money-trail.theme.v1";

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Reports each change of the mode, also one that comes from the setting of the system. */
function followTheme(change: () => void): () => void {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

/** The mode that the page shows now. */
export function useTheme(): Theme {
  return useSyncExternalStore(followTheme, currentTheme);
}

/** Shows a mode and keeps the choice on this device. */
export function chooseTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  deviceStorage.setItem(THEME_KEY, theme);
}
