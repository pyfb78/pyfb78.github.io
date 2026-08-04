(() => {
  const canvas = document.getElementById('ascii-bg');
  const planet = document.documentElement.dataset.planet || 'jupiter';
  const scene = window.PLANET_SCENES?.[planet];
  if (!canvas || !scene) return;

  const ctx = canvas.getContext('2d');
  const rows = scene.art.split('\n');
  const cols = Math.max(...rows.map(row => row.length));
  const chars = rows.map(row => row.padEnd(cols, ' '));
  const densityRamp = ' .,:;~-+=*#%@B9SGHMh35';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let dpr = 1;
  let width = 0;
  let height = 0;
  let cellW = 0;
  let cellH = 0;
  let originX = 0;
  let originY = 0;
  let target = { x: -9999, y: -9999, active: false };
  let pointer = { x: -9999, y: -9999 };
  let accent = null;
  let lightMode = document.documentElement.getAttribute('data-theme') === 'light';
  let ripples = [];
  let needsPaint = true;

  const parseHex = value => {
    const match = /^#?([0-9a-f]{6})$/i.exec(value || '');
    return match ? [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16)) : null;
  };

  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const palette = () => (lightMode ? scene.light : scene.dark).map(parseHex);

  const colorFor = (ch, glow) => {
    const rampIndex = Math.max(0, densityRamp.indexOf(ch));
    const t = Math.min(1, rampIndex / (densityRamp.length - 1));
    const p = palette();
    const base = t < 0.5 ? mix(p[0], p[1], t * 2) : mix(p[1], p[2], (t - 0.5) * 2);
    if (!accent || glow <= 0) return base;
    return mix(base, accent, Math.min(0.45, glow * 0.35));
  };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const aspect = 1.8;
    const maxW = width < 760 ? width * 0.96 : width * 0.88;
    const maxH = height * 0.84;
    cellW = Math.min(maxW / cols, maxH / (rows.length * aspect));
    cellH = cellW * aspect;
    const artW = cols * cellW;
    const artH = rows.length * cellH;
    const centerX = width < 760 ? width * 0.5 : width * 0.64;
    originX = centerX - artW / 2;
    originY = height * 0.5 - artH / 2;
    ctx.font = `${Math.max(2, cellW / 0.6)}px ui-monospace, "SF Mono", "IBM Plex Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    needsPaint = true;
  }

  function glowAt(x, y, now) {
    let value = 0;
    if (target.active) {
      const distance = Math.hypot(x - pointer.x, y - pointer.y);
      if (distance < 165) {
        const f = 1 - distance / 165;
        value += f * f;
      }
    }
    for (const ripple of ripples) {
      const age = now - ripple.born;
      const radius = age * 0.26;
      const band = Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - radius);
      if (band < 34) value += (1 - band / 34) * Math.max(0, 1 - age / 1200);
    }
    return Math.min(1, value);
  }

  function paint(now = performance.now()) {
    ctx.clearRect(0, 0, width, height);
    const baseAlpha = lightMode ? 0.48 : 0.72;
    for (let r = 0; r < rows.length; r++) {
      const y = originY + (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const ch = chars[r][c];
        if (ch === ' ') continue;
        const x = originX + (c + 0.5) * cellW;
        const glow = glowAt(x, y, now);
        const color = colorFor(ch, glow);
        ctx.globalAlpha = Math.min(1, baseAlpha + glow * 0.55);
        ctx.fillStyle = `rgb(${color.map(v => v | 0).join(',')})`;
        ctx.fillText(ch, x, y);
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    ripples = ripples.filter(ripple => now - ripple.born < 1200);
    const dx = target.x - pointer.x;
    const dy = target.y - pointer.y;
    const moving = target.active && Math.hypot(dx, dy) > 0.25;
    if (moving) {
      pointer.x += dx * 0.16;
      pointer.y += dy * 0.16;
    }
    if (needsPaint || moving || ripples.length) {
      paint(now);
      needsPaint = false;
    }
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', event => {
    if (reducedMotion) return;
    target = { x: event.clientX, y: event.clientY, active: true };
    if (pointer.x < -1000) pointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });
  window.addEventListener('pointerleave', () => { target.active = false; needsPaint = true; });
  window.addEventListener('pointerdown', event => {
    if (reducedMotion) return;
    ripples.push({ x: event.clientX, y: event.clientY, born: performance.now() });
  }, { passive: true });
  window.addEventListener('message', event => {
    if (event.data?.type === 'setHue') {
      accent = parseHex(event.data.color);
      needsPaint = true;
    }
    if (event.data?.type === 'setTheme') {
      lightMode = Boolean(event.data.light);
      needsPaint = true;
    }
  });

  accent = parseHex(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  resize();
  paint();
  if (!reducedMotion) requestAnimationFrame(frame);
})();
