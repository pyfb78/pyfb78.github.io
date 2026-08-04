// Runs synchronously in <head> to avoid a flash of the wrong theme or accent.
(() => {
  const root = document.documentElement;
  const planet = root.dataset.planet || 'jupiter';
  const mode = localStorage.getItem('theme') || 'dark';
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const light = mode === 'light' || (mode === 'auto' && !systemDark);
  if (light) root.setAttribute('data-theme', 'light');
  const key = `hue-${planet}-${light ? 'light' : 'dark'}`;
  const saved = localStorage.getItem(key);
  if (saved) root.style.setProperty('--accent', saved);
})();
