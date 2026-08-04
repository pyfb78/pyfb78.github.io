(() => {
  const canvas = document.getElementById('ascii-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const ramp = '·:-=+*#%▒▓█';
  let accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#d4a36f';
  let width = 0, height = 0, dpr = 1;
  let target = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
  const glyphs = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width; height = rect.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '14px ui-monospace, monospace';
    pointer = target = { x: width / 2, y: height * 0.4 };
  }
  function stamp(x, y, now) {
    for (let i = 0; i < 5; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 26;
      const closeness = 1 - radius / 26;
      glyphs.push({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius,
        ch: ramp[Math.min(ramp.length - 1, (closeness * ramp.length) | 0)], born: now, alpha: 0.3 + closeness * 0.6 });
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    pointer.x += (target.x - pointer.x) * 0.2;
    pointer.y += (target.y - pointer.y) * 0.2;
    stamp(pointer.x, pointer.y, now);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = accent;
    let write = 0;
    for (const glyph of glyphs) {
      const alpha = glyph.alpha * Math.pow(0.9, (now - glyph.born) / (1000 / 60));
      if (alpha < 0.02) continue;
      ctx.globalAlpha = alpha; ctx.fillText(glyph.ch, glyph.x, glyph.y); glyphs[write++] = glyph;
    }
    glyphs.length = write; ctx.globalAlpha = 1;
  }
  window.addEventListener('resize', resize);
  document.addEventListener('pointermove', event => {
    const rect = canvas.getBoundingClientRect();
    target = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  window.addEventListener('message', event => { if (event.data?.type === 'setHue') accent = event.data.color; });
  resize(); requestAnimationFrame(frame);
})();
