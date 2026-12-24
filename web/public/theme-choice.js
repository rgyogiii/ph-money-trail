// Sets the light or dark mode that the visitor chose with the button in the header. It runs after `theme.js`, which
// sets the mode of the system, and before the first paint. `src/theme.ts` stores the choice under the same key.
(() => {
  // `?theme=` comes from a page that frames the app, and it wins.
  const asked = new URLSearchParams(window.location.search).get("theme");
  if (asked === "light" || asked === "dark") return;

  const apply = () => {
    let stored = null;
    try {
      stored = window.localStorage.getItem("ph-money-trail.theme.v1");
    } catch {
      // A browser can refuse the storage. The mode of the system stays then.
      return;
    }
    if (stored === "light" || stored === "dark") {
      document.documentElement.dataset.theme = stored;
    }
  };
  apply();

  // `theme.js` follows each change of the system. This listener is added later, so it runs later and has the last word.
  if (window.matchMedia == null) return;
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  if (dark.addEventListener != null) dark.addEventListener("change", apply);
  else dark.addListener(apply);
})();
