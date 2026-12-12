import { oumuamuaAt } from './oumuamua.mjs';

const canvas = document.querySelector('#observatory');
const context = canvas.getContext('2d');
if (context) startObservatory();

function startObservatory() {
  const button = document.querySelector('#motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = '.,:;-~=+*oOX%@#';
  const amber = ['#80626b','#b57370','#e68a68','#ffa36e','#ffbd7b','#ffd394','#ffe6be','#fff5da'];
  const scene = document.body.dataset.sky;
  const palettes = {
    blackhole: [amber, ['#805574','#713d69','#702b59','#832546','#a03628','#bc4a13','#ce6410','#d47e10']],
    oumuamua: [['#735452','#92655a','#b67a64','#cc9071','#dfaa83','#edc299','#f1d4b3','#fce7cd'],
      ['#332225','#47292c','#5b3130','#713b32','#884934','#9e593a','#ad6942','#be7c4c']],
    sun: [['#ab543e','#d65839','#f17b39','#ff9c42','#ffb85b','#ffd272','#ffea9f','#fff3cc'],
      ['#903331','#9b3024','#a83718','#b7430c','#c55406','#d26a05','#db8308','#dd9a12']],
    moon: [['#657592','#828ba7','#a6b2ce','#bccbe6','#cbd6e6','#dee7f1','#e6eff8','#f6f8ff'],
      ['#182d45','#233d59','#304e6a','#40607c','#52738d','#63849c','#7595ab','#89a6b8']],
    milkyway: [['#706497','#8276ab','#9d8dd3','#ada2ed','#d6b2d6','#e8c0c6','#f5d4ae','#fff0d9'],
      ['#585478','#48477c','#46417f','#503886','#603386','#793578','#90365f','#9b3f50']],
  };
  const [dark, light] = palettes[scene];
  const { sin, cos, exp, hypot, abs, atan2, min, max } = Math;
  let width, height, stepX, stepY, scale, centerX, centerY, cells, atlas, tile;
  let lightTheme, shadedSurface;
  let time = 0, last = 0, frame = 0, visible = true, paused = reduce.matches;
  let wakes = [], previous = null;
  const starMap = [];

  function random(col, row) {
    const n = sin(col * 127.1 + row * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = width <= 768;
    centerX = width * (narrow ? .59 : .69);
    centerY = height * (narrow ? .69 : .51);
    scale = narrow ? min(width * .91, height * .59) : min(width * .57, height * .74);
    if (document.body.classList.contains('reading-view')) {
      centerX = width / 2;
      centerY = height / 2;
    } else if (scene === 'oumuamua') {
      centerX = width * (narrow ? .51 : .70);
      centerY = height * (narrow ? .86 : .51);
      scale = narrow ? min(width * .59, height * .36) : min(width * .34, height * .65);
    }
    stepY = max(5.2, Math.sqrt(width * height / 18500));
    stepX = stepY * .69;
    const columns = Math.ceil(width / stepX);
    const rows = Math.ceil(height / stepY);
    // Rasterize each glyph once. A frame then samples from this small atlas.
    tile = Math.ceil(stepY * 1.65 * dpr);
    atlas = document.createElement('canvas');
    atlas.width = glyphs.length * tile;
    lightTheme = document.documentElement.dataset.theme === 'light';
    shadedSurface = lightTheme && (scene === 'moon' || scene === 'oumuamua');
    atlas.height = (dark.length + (lightTheme ? 1 : 0)) * tile;
    const ink = atlas.getContext('2d');
    ink.font = 'bold ' + stepY * 1.12 * dpr + 'px monospace';
    // Reserve a neutral ink for field stars on light skies.
    const palette = lightTheme ? [...light, getComputedStyle(canvas).getPropertyValue('--stars').trim()] : dark;
    palette.forEach((color, j) => {
      ink.fillStyle = color;
      [...glyphs].forEach((ch, i) => ink.fillText(ch, i * tile, j * tile + stepY * dpr));
    });
    cells = [];
    starMap.length = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = col * stepX, y = row * stepY;
        const u = (x - centerX) / scale, v = (y - centerY) / scale;
        const a = u * .966 - v * .259, b = u * .259 + v * .966;
        const r = hypot(a, b);
        const grain = random(col, row);
        const inObject = scene === 'milkyway' || (r < 1.85 && abs(b) < 1.12);
        if (inObject) {
          cells.push({ x, y, a, b, grain });
        }
        const occulted = scene !== 'milkyway' && scene !== 'oumuamua' && r < (scene === 'moon' ? .63 : .51);
        if (grain > .975 && !occulted) starMap.push({x, y, grain: random(row + 7, col)});
      }
    }
    draw();
    canvas.parentElement.classList.add('rendered');
  }

  // An inclined disk crosses a lensed image of its far side. Orbital phase
  // travels along the filaments while pointer wakes locally bend their path.
  function blackHole(a, b, grain) {
    const radius = hypot(a, b);
    const angle = atan2(b, a);
    const disk = hypot(a * .85, (b - .075) * 5.5);
    const orbit = atan2((b - .075) * 5.5, a * .85);
    const ripple = sin(orbit * 3 - time * .55 + disk * 7) * .022
      + sin(orbit * 6 + disk * 16 - time * .7) * .009;
    const streak = .5 + .5 * cos((disk + ripple) * 74 + orbit * 2 - time * .6);
    const band = exp(-abs(disk - .72) * 2.3) * (.30 + .70 * streak * streak);
    const shadow = radius < .39 && b < .038 - .16 * a * a;
    if (shadow) return -1;
    const rim = radius - .415 - .014 * sin(angle * 4 - time * .4);
    const outer = max(0, rim);
    const arc = rim < -.02 ? 0 : exp(-outer * (b < 0 ? 8 : 17))
      * (.52 + .48 * (.5 + .5 * cos(rim * 155 + 1.2 * sin(angle * 5 - time * .8))) ** 2);
    const beam = exp(-abs(b - .057 + .013 * cos(a * 6 - time * .3)) * 54 - abs(a) * 1.55);
    return (band * 1.28 + arc * (1.5 - a * .4) + beam * 1.05) * (.66 + grain * .46);
  }

  // Surface relief is stable as light moves across the lunar terminator.
  function lunarSurface(a, b) {
    let relief = .78 + .09 * sin(a * 24 + 3 * cos(b * 17)) + .07 * cos(b * 31 - a * 15);
    for (const [cx, cy, size] of craters) {
      const r = hypot(a - cx, b - cy) / size;
      if (r < 1.25) relief += .52 * exp(-((r - .94) ** 2) * 100) - .4 * exp(-r * r * 1.6);
    }
    return relief;
  }

  function moon(a, b, grain) {
    const r = hypot(a, b) / .63;
    if (r >= 1) return 0;
    const z = Math.sqrt(1 - r * r);
    const longitude = a * cos(rock) + z * .63 * sin(rock);
    const tx = min(mapSize - 2, max(0, (longitude / 1.26 + .5) * (mapSize - 1)));
    const ty = min(mapSize - 1, max(0, Math.round((b / 1.26 + .5) * (mapSize - 1))));
    const ix = Math.floor(tx), index = ty * mapSize + ix;
    const relief = terrain[index] + (terrain[index + 1] - terrain[index]) * (tx - ix);
    const phase = .74 + .16 * sin(time * .22);
    const light = max(0, z * cos(phase) - a / .63 * sin(phase) - b * .22);
    return (.16 + .94 * light) * relief * (.70 + grain * .48);
  }

  function sun(a, b, grain) {
    const r = hypot(a, b), angle = atan2(b, a);
    if (r > .53) {
      const plume = .5 + .5 * sin(angle * 19 + 2.5 * sin(angle * 7 - time * .28));
      const corona = exp(-(r - .53) * (6 + 15 * plume)) * (.32 + .68 * plume);
      const arc = r - .55 - .11 * sin(angle * 5 + time * .16);
      return (corona + .42 * exp(-abs(arc) * 105)) * (.65 + grain * .65);
    }
    const z = Math.sqrt(1 - (r / .53) ** 2);
    const lon = atan2(a, z * .53) + time * .13;
    const swirl = 2 * sin(lon * 4 + b * 14) + sin(b * 28 - time * .27);
    const plasma = sin(lon * 12 + b * 31 + swirl) * cos(b * 35 - lon * 6 + swirl);
    return (.67 + .28 * z + plasma * .31) * (.62 + .46 * grain);
  }

  function galaxy(a, b, grain) {
    const cross = b + a * .28 + .06 * sin(a * 4 + time * .09);
    const dust = sin(a * 12 + 2.4 * sin(b * 18)) + .6 * sin(b * 43 + a * 9 + time * .17);
    const band = exp(-((cross + dust * .028) ** 2) / .075);
    const core = exp(-a * a * 2.5 - cross * cross * 13);
    const rift = 1 - .91 * exp(-abs(cross + .045 * dust) * 18);
    return (band * .64 + core * .68) * rift * (.41 + .16 * dust + .72 * grain ** 3);
  }

  const emission = { blackhole: blackHole, sun, moon, milkyway: galaxy }[scene];
  const craters = [[-.26,-.27,.11],[.14,-.37,.10],[-.37,.09,.13],[.05,.26,.16],
    [.22,-.04,.077],[-.19,.36,.056],[-.07,-.06,.05],[.3,.21,.049],[.1,.47,.032]];

  // Sample fixed terrain while the lunar globe rocks slowly in its orbit.
  const mapSize = 192;
  const terrain = scene === 'moon' ? Float32Array.from({length: mapSize ** 2}, (_, i) =>
    lunarSurface(((i % mapSize) / (mapSize - 1) - .5) * 1.26,
      (Math.floor(i / mapSize) / (mapSize - 1) - .5) * 1.26)) : null;
  let rock = 0;

  function draw() {
    if (!atlas) return;
    rock = .21 * sin(time * .24);
    const sample = scene === 'oumuamua' ? oumuamuaAt(time) : emission;
    const displayTile = tile * width / canvas.width;
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#1b1825';
    for (const star of starMap) {
      const bright = star.grain + .12 * sin(time * .48 + star.x);
      const ch = bright > .97 ? 7 : bright > .83 ? 2 : 0;
      const starTone = lightTheme ? light.length : (bright > .92 ? 3 : 0);
      context.drawImage(atlas, ch * tile, starTone * tile,
        tile, tile, star.x, star.y, displayTile, displayTile);
    }
    for (const cell of cells) {
      let { a, b } = cell;
      for (const wake of wakes) {
        const dx = a - wake.a, dy = b - wake.b;
        const d2 = dx * dx + dy * dy;
        if (d2 > .32) continue;
        const pull = wake.strength * exp(-12 * d2);
        a += pull * (wake.dx - dy * .33);
        b += pull * (wake.dy + dx * .33);
      }
      const intensity = sample(a, b, cell.grain);
      if (intensity < 0 && lightTheme) {
        context.fillRect(Math.floor(cell.x), Math.floor(cell.y), Math.ceil(stepX) + 1, Math.ceil(stepY) + 1);
        continue;
      }
      if (shadedSurface ? intensity <= 0 : intensity < .095) continue;
      const density = max(0, min(1, (intensity - .07) * 1.24));
      // On pale paper, denser ink belongs on the unlit face of a solid body.
      let coverage = density;
      if (shadedSurface) coverage = 1 - .63 * density;
      else if (lightTheme) coverage = Math.sqrt(density);
      const glyph = Math.floor(coverage * (glyphs.length - 1));
      const tone = min(dark.length - 1, Math.floor(density * dark.length));
      context.drawImage(atlas, glyph * tile, tone * tile, tile, tile, cell.x, cell.y, displayTile, displayTile);
    }
  }

  function disturbSky(event) {
    if (paused || event.target.closest?.('a, button')) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - centerX) / scale;
    const y = (event.clientY - rect.top - centerY) / scale;
    const a = x * .966 - y * .259, b = x * .259 + y * .966;
    if (previous && hypot(a - previous.a, b - previous.b) < .045) return;
    const clamp = n => max(-.22, min(.22, n));
    wakes.push({ a, b, dx: previous ? clamp(previous.a - a) : 0,
      dy: previous ? clamp(previous.b - b) : 0, strength: 1 });
    if (wakes.length > 8) wakes.shift();
    previous = { a, b };
  }
  window.addEventListener('pointermove', disturbSky, { passive: true });
  window.addEventListener('pointerdown', event => {
    previous = null;
    disturbSky(event);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { previous = null; });

  function animate(now) {
    if (now - last >= 50) {
      const dt = last ? min((now - last) / 1000, .12) : 0;
      time += dt;
      for (const wake of wakes) wake.strength *= exp(-dt * 2.2);
      wakes = wakes.filter(wake => wake.strength > .035);
      draw();
      last = now;
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(animate);
    button.textContent = paused ? 'Play motion' : 'Pause motion';
    button.dataset.paused = String(paused);
  }
  button.addEventListener('click', () => { paused = !paused; sync(); });
  reduce.addEventListener('change', () => { paused = reduce.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  new MutationObserver(resize).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new ResizeObserver(resize).observe(canvas);
  resize();
  button.hidden = false;
  sync();
}
