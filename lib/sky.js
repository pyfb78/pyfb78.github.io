const glyphs = "  ..,:;!i+=vxouzCO0Q@";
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

function blackHole(x, y) {
  const v = y + .19 * x;
  const ring = hypot(x, v * 1.02);
  const disk = hypot(x * .83, v * 4.9);
  const streak = .68 + .32 * sin(disk * 84 + noise(x * 20, y * 20) * 4);
  const halo = exp(-abs(ring - .51) * 23) * (v < 0 ? 1 : .48);
  const diskLight = exp(-abs(disk - .94) * 3.5) * streak;
  if (ring < .46 && v < .045) return 0;
  return halo + diskLight + exp(-abs(v - .05) * 27 - abs(x) * 1.5) * .85;
}

const craters = [[-.33,-.35,.13],[.18,-.48,.12],[-.45,.11,.17],[.06,.32,.2],
  [.27,-.05,.095],[-.23,.44,.07],[-.08,-.07,.09],[.37,.26,.06],[.12,.58,.04]];
function moon(x, y) {
  const radius = hypot(x, y) / .77;
  if (radius > 1) return 0;
  let surface = .5 + cloud(x * 6, y * 6) * .53;
  for (const [cx, cy, size] of craters) {
    const d = hypot(x - cx, y - cy) / size;
    surface += .24 * exp(-abs(d - 1) * 9) - .32 * exp(-d * d * 2);
  }
  return surface * Math.max(.045, .65 * sqrt(1 - radius ** 2) - x + y * .17);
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

function earth(x, y) {
  const radius = hypot(x, y) / .77;
  if (radius > 1) return 0;
  const z = sqrt(1 - radius ** 2);
  const tilt = .19;
  const lat = Math.asin(-y / .77 * cos(tilt) + z * sin(tilt));
  const lon = atan2(x / .77, y / .77 * sin(tilt) + z * cos(tilt)) - .68;
  const land = continents.some(coast => insideCoast(lon * 180 / Math.PI, lat * 180 / Math.PI, coast));
  const clouds = cloud(lon * 5 + sin(lat * 8), lat * 12);
  return ((land ? .68 : .21) + Math.max(0, clouds - .46) * 1.6)
    * (.54 + z * .55 - x * .36) + exp(-(1 - radius) * 45) * .32;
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

function sun(x, y) {
  const r = hypot(x, y), angle = atan2(y, x);
  const surface = cloud(x * 13 + 2, y * 13 + 7);
  if (r < .58) return (.50 + .45 * surface) * (1 - .32 * (r / .58) ** 3);
  const rays = .5 + .5 * sin(16 * angle + 3 * sin(7 * angle));
  return exp(-((r - .58) * (8 - rays * 4))) * (.16 + .4 * rays * surface);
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

// Keep one silhouette and a small continuous color gradient per scene.
const scenes = {
  blackhole: [blackHole, "#9b5dde", "#f15a91", "#ffc580"],
  sun: [sun, "#ed6048", "#ffad42", "#ffdb83"],
  earth: [earth, "#64bd98", "#4c8dd6", "#78cecf"],
  moon: [moon, "#8198d6", "#bbc8eb", "#9389c8"],
  saturn: [saturn, "#bf81b6", "#ffcb88", "#d38aa2"],
  comet: [comet, "#ba91ea", "#7bdccd", "#678ed5"],
  nebula: [nebula, "#826bd7", "#da73b5", "#7ec9d5"],
  milkyway: [milkyWay, "#807ac9", "#dda2bc", "#bb89cc"],
};

function renderSky(name, format) {
  const portrait = format === "portrait";
  const cols = portrait ? 180 : 440, rows = portrait ? 214 : 180;
  const w = cols * 5, h = rows * 8;
  const scale = portrait ? w * .55 : h * .54;
  const [sample, low, mid, high] = scenes[name];
  const seed = Object.keys(scenes).indexOf(name) * 11;
  const output = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="monospace">`,
    `<defs><linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="${w*.38}" y1="${h*.25}" x2="${w*.63}" y2="${h*.76}"><stop stop-color="${low}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${high}"/></linearGradient></defs>`,
  ];
  for (let row = 0; row < rows; row++) {
    const object = [], stars = [];
    for (let col = 0; col < cols; col++) {
      const x = (col * 5 - w * .5) / scale, y = (row * 8 - h * .60) / scale;
      const light = sample(x, y);
      const grain = hash(col + seed, row);
      const density = Math.min(1, light * (.88 + .24 * grain));
      const ch = glyphs[Math.min(glyphs.length - 1, Math.floor(density * glyphs.length))];
      const leaf = name === "earth" && fern[row - rows + 24]?.[col - 10];
      if (leaf && leaf !== " ") object.push([col, leaf]);
      else if (light > .085 && ch !== " ") object.push([col, ch]);
      else if (grain > .995) stars.push([col, grain > .9998 ? "+" : grain > .9995 ? "*" : "."]);
    }
    for (const [cells, fill, size] of [[object, "url(#ink)", 8.3], [stars, "#8493bf", 13]]) {
      if (!cells.length) continue;
      const positions = cells.map(([col]) => col * 5).join(" ");
      const line = cells.map(([, ch]) => ch).join("");
      output.push(`<text font-size="${size}" y="${row * 8 + 7}" x="${positions}" fill="${fill}">${line}</text>`);
    }
  }
  output.push("</svg>");
  return output.join("\n");
}
module.exports = { renderSky, scenes };
