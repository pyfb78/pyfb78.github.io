(() => {
  const root = document.documentElement;
  let saved;
  try { saved = localStorage.getItem("theme"); } catch {}
  if (!["light", "dark", "horizon"].includes(saved)) saved = root.dataset.theme;

  function apply() {
    root.dataset.theme = saved;
    for (const button of document.querySelectorAll("[data-mode]")) {
      button.setAttribute("aria-pressed", button.dataset.mode === root.dataset.theme);
    }
  }
  apply();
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
