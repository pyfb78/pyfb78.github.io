(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  function apply(theme) {
    root.dataset.theme = theme;
    document.querySelector("#theme")?.setAttribute("aria-pressed", String(theme === "dark"));
  }
  let preferred;
  try { preferred = localStorage.getItem("theme"); } catch {}
  const usesSystem = () => preferred !== "light" && preferred !== "dark";
  const sync = () => apply(usesSystem() ? (system.matches ? "dark" : "light") : preferred);
  sync();
  system.addEventListener("change", sync);
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#theme");
    button.hidden = false;
    sync();
    button.addEventListener("click", () => {
      preferred = root.dataset.theme === "dark" ? "light" : "dark";
      apply(preferred);
      try { localStorage.setItem("theme", preferred); } catch {}
    });
  });
})();
