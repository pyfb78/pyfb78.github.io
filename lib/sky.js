const { abs, sin, cos, exp, sqrt, hypot, atan2 } = Math;

function hash(x, y) {
  const value = sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const ease = t => t * t * (3 - 2 * t);
  const u = ease(x - i), v = ease(y - j);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(hash(i, j), hash(i + 1, j), u),
    mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

function cloud(x, y) {
  return noise(x, y) * .57 + noise(x * 2 + 5, y * 2) * .27
    + noise(x * 4, y * 4 + 8) * .12 + noise(x * 8, y * 8) * .04;
}

function nebula(x, y) {
  const warp = cloud(x * 2.8 + 7, y * 2.8 + 8);
  const u = x * .87 + y * .66 + (warp - .5) * .61;
  const v = y * 1.1 - x * .22 + (cloud(x * 3, y * 3) - .5) * .49;
  const radius = hypot(u * 1.48, v * .93);
  const gas = cloud(u * 5.8 + 10 * warp, v * 5.8);
  const rim = .66 + .15 * sin(atan2(v, u) * 3 + warp * 4);
  const distance = radius - rim;
  const fold = exp(-abs(distance + .09 * sin(gas * 15)) * 9);
  const veil = exp(-abs(distance) * 3.2);
  return fold * (.32 + gas * .98) + veil * (gas - .30) * 1.1;
}

// Coarse coastline silhouettes around the Atlantic, in longitude and latitude.
const continents = [
  [[-168,66],[-144,69],[-125,72],[-102,68],[-83,70],[-61,63],[-52,48],[-69,44],[-81,25],[-83,29],[-97,25],[-90,19],[-86,22],[-88,16],[-78,9],[-83,8],[-95,16],[-106,23],[-117,32],[-127,50],[-146,60]],
  [[-81,12],[-70,12],[-60,7],[-50,1],[-35,-5],[-38,-15],[-42,-23],[-51,-30],[-58,-40],[-65,-55],[-73,-50],[-72,-29],[-78,-13],[-81,-5]],
  [[-52,60],[-44,61],[-23,72],[-20,81],[-43,84],[-64,81],[-56,70]],
  [[-17,15],[-16,28],[-6,36],[10,37],[17,32],[31,31],[36,22],[44,12],[51,12],[43,-1],[40,-15],[33,-26],[20,-35],[16,-29],[12,-16],[9,0],[3,6],[-7,4]],
  [[-10,36],[-10,44],[-2,44],[-5,49],[6,54],[8,58],[5,61],[20,71],[32,69],[29,60],[45,68],[80,74],[100,70],[100,10],[73,8],[61,25],[55,17],[45,12],[35,28],[30,37],[24,40],[23,35],[16,41],[14,37],[8,44],[3,41]],
];
function insideCoast(lon, lat, coast) {
  let inside = false;
  for (let i = 0, j = coast.length - 1; i < coast.length; j = i++) {
    const [a, b] = coast[i], [c, d] = coast[j];
    if ((b > lat) !== (d > lat) && lon < (c - a) * (lat - b) / (d - b) + a) inside = !inside;
  }
  return inside;
}

function saturn(x, y) {
  const v = y + x * .32;
  const rings = hypot(x * .82, v * 3.15);
  const radius = hypot(x, y) / .49;
  const disk = rings > .54 && rings < 1.03;
  if (radius < 1 && !(disk && v > 0))
    return (.65 + .13 * sin(v * 46)) * (.33 + sqrt(1 - radius ** 2) * .67 - x * .4);
  return disk ? .39 + .25 * sin(rings * 91) + .1 * sin(rings * 210) : 0;
}

function comet(x, y) {
  const u = x + .54, v = y - .24;
  const tail = v + u * .54 - .08 * u ** 2;
  const coma = exp(-hypot(u, v) * 12);
  return coma * 1.5 + (u > 0 ? exp(-abs(tail) / (.035 + u * .15) - u * 1.45)
    * (.42 + cloud(x * 10, y * 15)) : 0);
}

function milkyWay(x, y) {
  const across = y + .44 * x - .08 * sin(4 * x);
  const dust = cloud(3 * x + 7, 6 * y + 9);
  const band = exp(-(across ** 2) / .09);
  const core = exp(-((x + .12) ** 2 / .29 + across ** 2 / .05));
  const rift = 1 - .85 * exp(-abs(across + .10 * (dust - .5)) * 28);
  return (.38 * band + .8 * core) * (.25 + dust * 1.25) * rift;
}

const fern = [
  '                     /',
  '                ,   /,',
  '                |) //',
  '             ,  |)//',
  '             |) ///   ,',
  '          ,  |)///  ,/',
  '          |)  /// ,//',
  '       ,  |) ///,//',
  '       |)  /////   ,',
  '    ,   |) ////  ,//',
  '    |)   ///// ,//',
  '     |) //// ,//',
  '      |)//////',
  '       /////',
  '      ///',
  '     //',
  '    /'
];

// Density chooses the amount of ink. Temperature chooses a color independently,
// so a cloud bank, an ocean and a sunlit coast can meet within the same row.
const palettes = {
  gas: ["#353359", "#494377", "#655292", "#815f9f", "#ad7eaa", "#d6a2c5"],
  stars: ["#7489c7", "#94aaf5", "#b8dbff", "#ffcaa0", "#fff0ca"],
  plasma: ["#60346e", "#914788", "#c75385", "#ed666e", "#ff9057", "#ffb964", "#ffdb92", "#fff3c7"],
  solar: ["#9d374d", "#d34f42", "#f47937", "#ffa548", "#ffc65e", "#ffe895", "#ffefc8"],
  lunar: ["#49517d", "#646893", "#8287ab", "#a1a4bf", "#b7c8da", "#d9dce5", "#f4eede"],
  ocean: ["#254982", "#2667a2", "#368ac2", "#58b3d5", "#96e3ed"],
  land: ["#356d70", "#448d78", "#6ca57b", "#9fba80", "#cbb97a", "#e8cc94"],
  ice: ["#647ba7", "#829fc2", "#a7c9db", "#cfdfde", "#f0f1db"],
  ion: ["#454888", "#5368b2", "#539acb", "#68c9da", "#a6efe9"],
};
const clamp = x => Math.max(0, Math.min(1, x));
const grainRamp = ".,:;-~=+!*ioxvuzcsJLOQ0%@";
function ink(density, palette, tone) {
  return { density, color: palette[Math.round(clamp(tone) * (palette.length - 1))] };
}

function blackHole(x, y) {
  // The disk crosses in front of the shadow. Its far side bends over the top.
  const v = y + .22 * x;
  const r = hypot(x, v);
  const a = atan2(v, x);
  const eddy = cloud(x * 9 + 2, v * 16);
  const orbit = hypot(x * .76, (v - .065) * 5.9);
  const strands = .5 + .5 * cos(orbit * 112 + 7 * eddy + 2 * sin(a * 3));
  const disk = exp(-abs(orbit - .89) * 2.65) * (.37 + .78 * strands)
    * (v > .048 || r > .51 ? 1 : 0);
  const arcRadius = .54 + .022 * sin(3 * a);
  const arc = exp(-abs(r - arcRadius) * (v < 0 ? 12 : 28))
    * (.66 + .32 * cos((r - arcRadius) * 189 + 4 * eddy)) * (v < 0 ? .93 : .55);
  const photonRing = .95 * exp(-abs(r - .473) * 119);
  if (r < .46 && v < .048) return ink(0, palettes.plasma, 0);
  const hot = disk * (1 - .18 * Math.tanh(x * 2)) + arc + photonRing;
  if (hot < .052) return;
  return ink(hot * (.77 + .37 * eddy), palettes.plasma, .09 + .66 * hot + .25 * eddy - .14 * x);
}

function sun(x, y) {
  const r = hypot(x, y), a = atan2(y, x);
  const granules = cloud(x * 29, y * 29);
  const granulation = sin(granules * 27 + cloud(x * 6, y * 6) * 7);
  if (r < .76) {
    const limb = sqrt(1 - (r / .76) ** 2);
    const spots = exp(-((x + .24) ** 2 * 76 + (y - .13) ** 2 * 150));
    const heat = .36 + .29 * limb + .17 * granulation + .22 * granules - .52 * spots;
    return ink(.28 + .73 * heat, palettes.solar, heat);
  }
  const stream = .5 + .5 * sin(36 * a + 2 * sin(7 * a) + (r - .76) * 5);
  const loops = abs(r - .775 - .095 * abs(sin(9 * a + sin(4 * a))));
  const heat = exp(-(r - .76) * (5 + 10 * stream)) * (.28 + .49 * stream)
    + .40 * exp(-loops * 83);
  if (heat > .055) return ink(heat, palettes.solar, heat * .85);
}

const craters = Array.from({ length: 125 }, (_, i) => {
  const a = hash(i, 17) * Math.PI * 2, r = .83 * sqrt(hash(i, 29));
  return [r * cos(a), r * sin(a), .012 + .115 * hash(i, 33) ** 4];
});
function moon(x, y) {
  const r = hypot(x, y) / .82;
  if (r >= 1) return;
  const z = sqrt(1 - r * r);
  const terrain = cloud(x * 6 + 12, y * 7);
  const mare = clamp((terrain - .43) * 5);
  let relief = 0;
  for (const [cx, cy, size] of craters) {
    if (abs(x - cx) > size * 1.5 || abs(y - cy) > size * 1.5) continue;
    const d = hypot(x - cx, y - cy) / size;
    relief += exp(-abs(d - 1) * 7) * (.34 + .16 * (cx - x) / size)
      - .3 * exp(-d * d * 2);
  }
  const rayX = x + .16, rayY = y - .48;
  const ejecta = .15 * abs(sin(atan2(rayY, rayX) * 18 + terrain)) ** 12 * exp(-2 * hypot(rayX, rayY));
  const light = clamp(.56 * z - .62 * x - .26 * y + .28);
  const mineral = .60 - .29 * mare + relief + ejecta + .25 * noise(x * 72, y * 72);
  return ink(.10 + mineral * light, palettes.lunar, mineral * light + terrain * .17);
}

function earth(x, y) {
  const r = hypot(x, y) / .81;
  if (r > 1) {
    if (r < 1.028) return ink(.42 * (1.028-r)/.028, palettes.ocean, .9);
    return;
  }
  const z = sqrt(1 - r * r), tilt = .19;
  const lat = Math.asin(-y / .81 * cos(tilt) + z * sin(tilt));
  const lon = atan2(x / .81, y / .81 * sin(tilt) + z * cos(tilt)) - .68;
  const terrain = cloud(lon * 11, lat * 13);
  const land = continents.some(coast => insideCoast(lon * 180 / Math.PI + (terrain-.5)*3, lat * 180 / Math.PI, coast));
  const winding = sin(lat * 7 + lon * 3) + terrain * .7;
  const clouds = cloud(lon * 7 + winding * 2, lat * 20 + winding);
  const light = clamp(.53 + z * .44 - x * .48 - y * .13);
  if (clouds > .58 || abs(lat) > 1.25)
    return ink((.52 + clouds * .43) * light, palettes.ice, (clouds - .45) * 2 + light * .3);
  if (land) {
    const desert = exp(-((lat - .41) ** 2) * 30) * clamp(2 + lon * 3);
    return ink((.42 + .52 * terrain) * light, palettes.land, terrain * .65 + .54 * desert);
  }
  return ink((.23 + .33 * terrain) * light, palettes.ocean, .15 + light * .36 + .42 * terrain);
}

function colored(sample, palette) {
  return (x, y) => {
    const d = sample(x, y);
    if (d > .05) return ink(d, palette, d + .20 * cloud(x * 8, y * 8));
  };
}

const scenes = {
  blackhole: blackHole, sun, moon, earth,
  milkyway: colored(milkyWay, palettes.gas), nebula: colored(nebula, palettes.gas),
  saturn: colored(saturn, palettes.plasma), comet: colored(comet, palettes.ion),
};

function deepSky(x, y, grain, seed) {
  const warp = cloud(x * 2.7 + seed, y * 3);
  const dust = cloud(x * 6 + 4 * warp, y * 6 - 3 * warp);
  const lane = y - .38 * x + .55 + .42 * sin(2.5 * x + seed) + .7 * (warp - .5);
  const band = exp(-lane * lane * 4);
  if (grain > .981 - .038 * band) {
    const mag = (grain - .95) * 19;
    return ink(.1 + .41 * mag ** 5, palettes.stars, hash(x + seed, y));
  }
  const gas = (.12 + .88 * band) * clamp((dust - .34) * 2.7);
  if (grain < gas * .75) return ink(.04 + .32 * gas * grain, palettes.gas, gas * .57 + warp * .22);
}

function renderSky(name, format) {
  const portrait = format === "portrait";
  const cols = portrait ? 136 : 330, rows = portrait ? 162 : 135;
  const w = cols * 5, h = rows * 8;
  const scale = portrait ? w * .52 : h * .54;
  const seed = Object.keys(scenes).indexOf(name) + 1;
  const sample = scenes[name];
  // Diffraction spikes give the nearest stars a different scale from the dust.
  const brightStars = new Map();
  for (let i = 0; i < (portrait ? 8 : 22); i++) {
    const cx = Math.floor(hash(i + seed, 73) * cols);
    const cy = Math.floor(hash(i + seed, 91) * rows);
    const color = palettes.stars[i % palettes.stars.length];
    const rays = i % 4 ? [" + ", "-*-", " + "] : ["  |  ", "--+--", "  |  "];
    rays.forEach((line, dy) => [...line].forEach((ch, dx) => {
      if (ch !== " ") brightStars.set((cy + dy - 1) * cols + cx + dx - (line.length >> 1), { ch, color });
    }));
  }
  const output = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="monospace" font-size="8.4" font-weight="bold">`];
  for (let row = 0; row < rows; row++) {
    const colors = new Map();
    for (let col = 0; col < cols; col++) {
      const x = (col * 5 - w * .5) / scale, y = (row * 8 - h * .54) / scale;
      const grain = hash(col + seed, row);
      const object = sample(x, y);
      const pixel = object ?? deepSky(x, y, grain, seed);
      let ch, color;
      if (pixel && pixel.density > .012) {
        const density = clamp(pixel.density * (.81 + grain * .36));
        ch = grainRamp[Math.round(density * (grainRamp.length - 1))];
        color = pixel.color;
      }
      const star = !object && brightStars.get(row * cols + col);
      if (star) { ch = star.ch; color = star.color; }
      if (name === "earth") {
        const leaf = fern[row - rows + 23]?.[col - 7];
        if (leaf && leaf !== " ") { ch = leaf; color = palettes.land[2]; }
      }
      if (!ch) continue;
      if (!colors.has(color)) colors.set(color, { positions: [], chars: [] });
      const run = colors.get(color);
      run.positions.push(col * 5);
      run.chars.push(ch);
    }
    for (const [color, run] of colors) {
      output.push(`<text y="${row * 8 + 7}" x="${run.positions.join(" ")}" fill="${color}">${run.chars.join("")}</text>`);
    }
  }
  output.push("</svg>");
  return output.join("\n");
}
module.exports = { renderSky, scenes };
