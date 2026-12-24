// Sets `data-theme` on `html` before the first paint, so the page never shows the wrong mode.
// `?theme=light` or `?theme=dark` chooses it, for a page that frames the app, else the system does.
(() => {
  const root = document.documentElement;
  const asked = new URLSearchParams(window.location.search).get("theme");
  if (asked === "light" || asked === "dark") {
    root.dataset.theme = asked;
    return;
  }

  // A browser with no `matchMedia` gets no `data-theme`.
  if (window.matchMedia == null) return;
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const follow = () => {
    root.dataset.theme = dark.matches ? "dark" : "light";
  };
  follow();
  // Safari before 14 has `addListener` and no `addEventListener` here.
  if (dark.addEventListener != null) dark.addEventListener("change", follow);
  else dark.addListener(follow);
})();
