(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  let saved;
  try { saved = localStorage.getItem("theme"); } catch {}
  if (!["light", "dark", "horizon"].includes(saved)) saved = null;

  function apply() {
    root.dataset.theme = saved || (system.matches ? "dark" : "light");
    for (const button of document.querySelectorAll("[data-mode]")) {
      button.setAttribute("aria-pressed", button.dataset.mode === root.dataset.theme);
    }
  }
  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    const group = document.querySelector(".themes");
    group.hidden = false;
    apply();
    group.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      saved = button.dataset.mode;
      apply();
      try { localStorage.setItem("theme", saved); } catch {}
    });
  });
})();
