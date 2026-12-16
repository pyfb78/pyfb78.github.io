(() => {
  const root = document.documentElement;
  function apply(theme) {
    root.dataset.theme = theme;
    document.querySelector("#theme")?.setAttribute("aria-pressed", String(theme === "dark"));
  }
  let preferred;
  try { preferred = localStorage.getItem("theme"); } catch {}
  const sync = () => apply(preferred || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  sync();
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
