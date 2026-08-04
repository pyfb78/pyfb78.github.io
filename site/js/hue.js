(() => {
  const input = document.getElementById('hue-input');
  const root = document.documentElement;
  const switchEl = document.getElementById('theme-switch');
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const planet = root.dataset.planet || 'jupiter';

  const isLight = () => root.getAttribute('data-theme') === 'light';
  const hueKey = () => `hue-${planet}-${isLight() ? 'light' : 'dark'}`;

  const toHex = value => {
    const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
    if (rgb) return '#' + [1, 2, 3].map(i => (+rgb[i]).toString(16).padStart(2, '0')).join('');
    return /^#[0-9a-f]{6}$/i.test(value) ? value : null;
  };

  const applyStored = () => {
    const saved = localStorage.getItem(hueKey());
    if (saved) root.style.setProperty('--accent', saved);
    else root.style.removeProperty('--accent');
    const effective = saved || toHex(getComputedStyle(root).getPropertyValue('--accent').trim());
    if (input && effective) input.value = effective;
    if (effective) window.postMessage({ type: 'setHue', color: effective }, '*');
  };

  const getMode = () => localStorage.getItem('theme') || 'dark';
  const applyTheme = mode => {
    const light = mode === 'light' || (mode === 'auto' && !mql.matches);
    root.toggleAttribute('data-theme', light);
    if (light) root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    switchEl?.querySelectorAll('[data-theme-value]').forEach(button => {
      button.classList.toggle('active', button.dataset.themeValue === (light ? 'light' : 'dark'));
    });
    applyStored();
    window.postMessage({ type: 'setTheme', light }, '*');
  };

  input?.addEventListener('input', event => {
    localStorage.setItem(hueKey(), event.target.value);
    applyStored();
  });
  input?.addEventListener('click', event => event.stopPropagation());

  switchEl?.querySelectorAll('[data-theme-value]').forEach(button => {
    button.addEventListener('click', () => {
      localStorage.setItem('theme', button.dataset.themeValue);
      applyTheme(button.dataset.themeValue);
    });
  });

  window.addEventListener('storage', event => {
    if (event.key === 'theme') applyTheme(event.newValue || 'dark');
    if (event.key === hueKey()) applyStored();
  });
  mql.addEventListener('change', () => { if (getMode() === 'auto') applyTheme('auto'); });
  applyTheme(getMode());
})();
