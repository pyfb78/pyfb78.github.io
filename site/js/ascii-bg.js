(() => {
  const canvas = document.getElementById('ascii-bg');
  const planetName =
    document.documentElement.dataset.planet || 'jupiter';
  const scene = window.PLANET_SCENES?.[planetName];

  if (!canvas || !scene) return;

  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const bctx = base.getContext('2d');

  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const CHAR_RAMP =
    " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

  const CELL_ASPECT = 1.78;

  let dpr = 1;
  let width = 0;
  let height = 0;
  let cellW = 4;
  let cellH = 7;
  let cols = 0;
  let rows = 0;
  let originX = 0;
  let originY = 0;
  let cells = [];
  let accent = null;

  let lightMode =
    document.documentElement.getAttribute('data-theme') === 'light';

  let target = {
    x: -9999,
    y: -9999,
    active: false,
  };

  let pointer = {
    x: -9999,
    y: -9999,
  };

  let ripples = [];
  let needsPaint = true;

  const clamp = (value, lo = 0, hi = 1) =>
    Math.max(lo, Math.min(hi, value));

  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const fract = value => value - Math.floor(value);

  const hash = (x, y, seed = scene.seed) =>
    fract(
      Math.sin(
        x * 127.1 +
        y * 311.7 +
        seed * 0.017
      ) * 43758.5453123
    );

  const noise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;

    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);

    return (
      a * (1 - ux) * (1 - uy) +
      b * ux * (1 - uy) +
      c * (1 - ux) * uy +
      d * ux * uy
    );
  };

  const fbm = (x, y) => {
    let total = 0;
    let amplitude = 0.55;
    let frequency = 1;

    for (let octave = 0; octave < 4; octave++) {
      total +=
        noise(
          x * frequency,
          y * frequency
        ) * amplitude;

      frequency *= 2.03;
      amplitude *= 0.48;
    }

    return total;
  };

  const parseHex = value => {
    const match = /^#?([0-9a-f]{6})$/i.exec(value || '');

    return match
      ? [0, 2, 4].map(index =>
          parseInt(
            match[1].slice(index, index + 2),
            16
          )
        )
      : null;
  };

  const mix = (a, b, t) =>
    a.map(
      (value, index) =>
        value + (b[index] - value) * t
    );

  const palette = () =>
    (lightMode ? scene.light : scene.dark).map(parseHex);

  const paletteColor = t => {
    const colors = palette();
    const scaled =
      clamp(t) * (colors.length - 1);

    const index = Math.min(
      colors.length - 2,
      Math.floor(scaled)
    );

    return mix(
      colors[index],
      colors[index + 1],
      scaled - index
    );
  };

  function jupiter(u, v) {
    const rr = u * u + v * v;

    if (rr >= 1) return null;

    const z = Math.sqrt(1 - rr);
    const lon = Math.atan2(u, z);
    const lat = Math.asin(v);

    const turbulence =
      fbm(
        lon * 4.1 + 8,
        lat * 14 + 4
      ) - 0.5;

    const thinBands =
      Math.sin(
        lat * 33 +
        turbulence * 5
      ) * 0.11;

    const broadBands =
      Math.sin(
        lat * 10.2 - 0.55
      ) * 0.18;

    let value =
      0.5 +
      broadBands +
      thinBands +
      turbulence * 0.2;

    /*
     * Great Red Spot.
     *
     * The storm is placed near the visible center and made
     * sufficiently wide to remain recognizable at small sizes.
     */
    const spotLon = 0.16;
    const spotLat = 0.17;

    const spotX =
      (lon - spotLon) / 0.56;

    const spotY =
      (lat - spotLat) / 0.18;

    const spotD =
      spotX * spotX +
      spotY * spotY;

    if (spotD < 1) {
      value +=
        0.34 *
        (1 - spotD);

      value +=
        0.06 *
        Math.sin(
          (1 - spotD) *
          Math.PI *
          4
        );
    }

    /*
     * Turbulent wake extending eastward from the storm.
     */
    const wake =
      Math.exp(
        -(
          (
            lon -
            (spotLon + 0.22)
          ) ** 2
        ) / 0.2
      ) *
      Math.exp(
        -(
          (
            lat -
            spotLat
          ) ** 2
        ) / 0.03
      );

    value += wake * 0.1;

    const light = clamp(
      0.2 +
      0.62 *
        (
          -0.48 * u -
          0.34 * v +
          0.81 * z
        )
    );

    value = clamp(
      value * 0.7 +
      light * 0.34
    );

    /*
     * Use the warmest palette values around the Great Red Spot.
     */
    let color = clamp(
      0.16 +
      value * 0.8
    );

    if (spotD < 1.15) {
      color = clamp(
        color +
        0.18 *
          (1.15 - spotD)
      );
    }

    return {
      value,
      color,
      alpha: 0.9,
    };
  }

  
    function blackhole(u, v) {
  /*
   * Rotate the accretion disk slightly so it does not look
   * perfectly horizontal.
   */
  const angle = -0.09;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);

  const x = ca * u - sa * v;
  const y = sa * u + ca * v;

  /*
   * A wide, flattened ellipse produces the accretion disk.
   */
  const diskRadius = Math.sqrt(
    (x / 1.92) ** 2 +
    (y / 0.34) ** 2
  );

  /*
   * The event-horizon shadow is slightly elliptical because
   * we are viewing the disk at an angle.
   */
  const shadowRadius = Math.sqrt(
    (u / 0.36) ** 2 +
    (v / 0.30) ** 2
  );

  /*
   * Keep the disk between an inner and outer boundary.
   */
  const outerDisk =
    1 - smoothstep(
      0.91,
      1.10,
      diskRadius
    );

  const innerDisk =
    smoothstep(
      0.27,
      0.39,
      diskRadius
    );

  let diskMask =
    outerDisk *
    innerDisk;

  /*
   * Cut the dark central shadow out of the disk.
   */
  const shadowMask =
    1 - smoothstep(
      0.80,
      1.05,
      shadowRadius
    );

  diskMask *=
    1 - shadowMask;

  /*
   * Dense turbulent gas texture.
   */
  const turbulence =
    fbm(
      x * 9 + 12,
      y * 42 + 7
    ) - 0.5;

  const fineTurbulence =
    fbm(
      x * 22 + 31,
      y * 96 + 18
    ) - 0.5;

  /*
   * Long circular filaments create the streaked appearance
   * of fast-moving matter.
   */
  const filament =
    0.5 +
    0.5 *
    Math.sin(
      diskRadius * 126 +
      turbulence * 11 +
      fineTurbulence * 4
    );

  /*
   * Doppler beaming: one side of the disk appears brighter
   * because its matter is moving toward the viewer.
   */
  const doppler =
    clamp(
      0.54 -
      x * 0.34
    );

  const hotInnerDisk =
    Math.exp(
      -(
        (
          diskRadius -
          0.40
        ) ** 2
      ) / 0.018
    );

  let value =
    diskMask *
    (
      0.13 +
      filament * 0.23 +
      turbulence * 0.20 +
      fineTurbulence * 0.08 +
      doppler * 0.34 +
      hotInnerDisk * 0.30
    );

  /*
   * Thin bright photon ring immediately surrounding
   * the black-hole shadow.
   */
  const photonRing =
    Math.exp(
      -(
        (
          shadowRadius -
          1.025
        ) ** 2
      ) / 0.005
    );

  value +=
    photonRing * 0.92;

  /*
   * Gravitationally lensed light arcs above and below
   * the central shadow.
   */
  const lensEllipse = Math.sqrt(
    (u / 0.73) ** 2 +
    (v / 0.43) ** 2
  );

  const lensRing =
    Math.exp(
      -(
        (
          lensEllipse -
          1
        ) ** 2
      ) / 0.014
    );

  const lensVisibility =
    1 -
    smoothstep(
      0.48,
      0.92,
      Math.abs(u)
    );

  value +=
    lensRing *
    lensVisibility *
    0.35;

  /*
   * Subtle polar jets emerging vertically from the core.
   */
  const jetWidth =
    Math.exp(
      -(u * u) / 0.006
    );

  const jetStart =
    smoothstep(
      0.36,
      0.56,
      Math.abs(v)
    );

  const jetEnd =
    1 -
    smoothstep(
      1.05,
      1.48,
      Math.abs(v)
    );

  const jetTexture =
    0.45 +
    fbm(
      u * 25 + 5,
      v * 18 + 20
    ) * 0.35;

  const jet =
    jetWidth *
    jetStart *
    jetEnd *
    jetTexture;

  value +=
    jet * 0.24;

  /*
   * Preserve the completely dark event horizon.
   */
  if (
    shadowRadius < 0.78 &&
    photonRing < 0.04
  ) {
    return null;
  }

  value = clamp(value);

  if (value < 0.055) {
    return null;
  }

  const color = clamp(
    0.10 +
    value * 0.78 +
    photonRing * 0.22 +
    hotInnerDisk * 0.12 +
    doppler * 0.06
  );

  return {
    value,
    color,
    alpha: clamp(
      0.60 +
      value * 0.40
    ),
  };
}

    if (!sphere) return null;

    const su = u / sphereR;
    const sv = v / sphereR;

    const rr =
      su * su +
      sv * sv;

    const z =
      Math.sqrt(1 - rr);

    const lat =
      Math.asin(sv);

    const bands =
      Math.sin(
        lat * 27 +
        fbm(
          su * 2,
          sv * 9
        ) * 2.4
      ) * 0.08;

    const light = clamp(
      0.22 +
      0.66 *
        (
          -0.48 * su -
          0.38 * sv +
          0.79 * z
        )
    );

    const value = clamp(
      0.47 +
      bands +
      light * 0.34
    );

    return {
      value,
      color: clamp(
        0.28 +
        value * 0.72
      ),
      alpha: 0.9,
    };
  }

  const blobs = [
    [-0.49, -0.43, 0.2, 0.15, 1],
    [-0.57, -0.17, 0.17, 0.29, 1],
    [-0.43, 0.1, 0.15, 0.25, 0.9],
    [-0.22, 0.44, 0.13, 0.18, 0.8],
    [0.12, -0.35, 0.2, 0.14, 1],
    [0.24, -0.05, 0.18, 0.27, 1],
    [0.36, 0.24, 0.24, 0.2, 0.9],
    [0.58, 0.37, 0.18, 0.12, 0.7],
    [0.56, -0.15, 0.13, 0.1, 0.5],
  ];

  function earth(u, v) {
    const rr =
      u * u +
      v * v;

    if (rr >= 1) return null;

    const z =
      Math.sqrt(1 - rr);

    const warpedU =
      u +
      (
        fbm(
          u * 4 + 4,
          v * 4
        ) - 0.5
      ) * 0.09;

    const warpedV =
      v +
      (
        fbm(
          u * 5,
          v * 5 + 7
        ) - 0.5
      ) * 0.07;

    let land = 0;

    for (
      const [
        cx,
        cy,
        rx,
        ry,
        weight,
      ] of blobs
    ) {
      const distance =
        (
          (
            warpedU - cx
          ) / rx
        ) ** 2 +
        (
          (
            warpedV - cy
          ) / ry
        ) ** 2;

      land = Math.max(
        land,
        (
          1 -
          smoothstep(
            0.66,
            1.12,
            distance
          )
        ) * weight
      );
    }

    const coastNoise =
      fbm(
        u * 15 + 2,
        v * 15 + 9
      ) - 0.5;

    land = clamp(
      land +
      coastNoise * 0.25 -
      0.1
    );

    const clouds =
      smoothstep(
        0.64,
        0.88,
        fbm(
          u * 10 + 30,
          v * 7 + 12
        )
      );

    const light = clamp(
      0.16 +
      0.7 *
        (
          -0.52 * u -
          0.3 * v +
          0.8 * z
        )
    );

    const ocean =
      0.29 +
      light * 0.32 +
      fbm(
        u * 8,
        v * 8
      ) * 0.08;

    const terrain =
      0.5 +
      light * 0.28 +
      fbm(
        u * 18,
        v * 18
      ) * 0.15;

    const value = clamp(
      ocean * (1 - land) +
      terrain * land +
      clouds * 0.18
    );

    const color = clamp(
      0.24 +
      land * 0.48 +
      clouds * 0.28
    );

    return {
      value,
      color,
      alpha: 0.9,
    };
  }

  const craters = [
    [-0.42, -0.31, 0.15],
    [-0.12, -0.48, 0.09],
    [0.29, -0.34, 0.11],
    [0.52, -0.04, 0.13],
    [-0.28, 0.04, 0.1],
    [0.1, 0.1, 0.07],
    [0.35, 0.29, 0.16],
    [-0.55, 0.34, 0.08],
    [-0.05, 0.5, 0.13],
  ];

  function luna(u, v) {
    const rr =
      u * u +
      v * v;

    if (rr >= 1) return null;

    const z =
      Math.sqrt(1 - rr);

    let detail =
      (
        fbm(
          u * 16 + 4,
          v * 16 + 8
        ) - 0.5
      ) * 0.2;

    const maria = [
      [-0.25, -0.05, 0.38, 0.25],
      [0.3, -0.2, 0.26, 0.2],
      [0.14, 0.25, 0.3, 0.18],
      [-0.46, 0.31, 0.18, 0.15],
    ];

    for (
      const [
        cx,
        cy,
        rx,
        ry,
      ] of maria
    ) {
      const distance =
        (
          (
            u - cx
          ) / rx
        ) ** 2 +
        (
          (
            v - cy
          ) / ry
        ) ** 2;

      detail -=
        (
          1 -
          smoothstep(
            0.55,
            1.08,
            distance
          )
        ) * 0.16;
    }

    for (
      const [
        cx,
        cy,
        radius,
      ] of craters
    ) {
      const distance =
        Math.hypot(
          u - cx,
          v - cy
        ) / radius;

      if (distance < 1.35) {
        detail -=
          (
            1 -
            smoothstep(
              0,
              0.72,
              distance
            )
          ) * 0.15;

        detail +=
          Math.exp(
            -(
              (
                distance -
                0.92
              ) ** 2
            ) / 0.018
          ) * 0.18;
      }
    }

    const light = clamp(
      0.04 +
      0.78 *
        (
          -0.66 * u -
          0.18 * v +
          0.53 * z
        )
    );

    const value = clamp(
      0.24 +
      light * 0.62 +
      detail
    );

    return {
      value,
      color: clamp(
        0.12 +
        value * 0.88
      ),
      alpha: 0.92,
    };
  }

  const samplers = {
  jupiter,
  saturn: blackhole,
  earth,
  luna,
};

  function buildCells() {
    cells = [];

    const artW =
      cols * cellW;

    const artH =
      rows * cellH;

    const sphereRadius =
      scene.type === 'saturn'
        ? Math.min(
            artH * 0.34,
            artW * 0.235
          )
        : Math.min(
            artH * 0.44,
            artW * 0.35
          );

    const sample =
      samplers[scene.type] ||
      jupiter;

    for (
      let row = 0;
      row < rows;
      row++
    ) {
      const py =
        (row + 0.5) *
          cellH -
        artH / 2;

      for (
        let col = 0;
        col < cols;
        col++
      ) {
        const px =
          (col + 0.5) *
            cellW -
          artW / 2;

        const result = sample(
          px / sphereRadius,
          py / sphereRadius
        );

        if (
          !result ||
          result.value < 0.055
        ) {
          continue;
        }

        const grain =
          (
            hash(col, row) -
            0.5
          ) * 0.08;

        const density = clamp(
          result.value +
          grain
        );

        const rampIndex =
          Math.min(
            CHAR_RAMP.length - 1,
            Math.floor(
              density *
              CHAR_RAMP.length
            )
          );

        const ch =
          CHAR_RAMP[rampIndex];

        if (ch === ' ') continue;

        cells.push({
          x:
            originX +
            (col + 0.5) *
              cellW,

          y:
            originY +
            (row + 0.5) *
              cellH,

          ch,

          colorT: clamp(
            result.color
          ),

          alpha:
            result.alpha,
        });
      }
    }
  }

  function setDrawingFont(context) {
    context.font =
      `${Math.max(
        4.2,
        cellW / 0.59
      )}px ` +
      'ui-monospace, ' +
      '"SF Mono", ' +
      '"IBM Plex Mono", ' +
      'Menlo, Consolas, monospace';

    context.textAlign =
      'center';

    context.textBaseline =
      'middle';
  }

  function paintBase() {
    bctx.setTransform(
      dpr,
      0,
      0,
      dpr,
      0,
      0
    );

    bctx.clearRect(
      0,
      0,
      width,
      height
    );

    setDrawingFont(bctx);

    const baseAlpha =
      lightMode
        ? 0.56
        : 0.82;

    for (
      const cell of cells
    ) {
      const color =
        paletteColor(
          cell.colorT
        );

      bctx.globalAlpha =
        baseAlpha *
        cell.alpha;

      bctx.fillStyle =
        `rgb(${color
          .map(
            value =>
              value | 0
          )
          .join(',')})`;

      bctx.fillText(
        cell.ch,
        cell.x,
        cell.y
      );
    }

    bctx.globalAlpha = 1;
  }

  function resize() {
    dpr = Math.min(
      window.devicePixelRatio || 1,
      3
    );

    width =
      window.innerWidth;

    height =
      window.innerHeight;

    for (
      const surface of [
        canvas,
        base,
      ]
    ) {
      surface.width =
        Math.floor(
          width * dpr
        );

      surface.height =
        Math.floor(
          height * dpr
        );

      surface.style.width =
        `${width}px`;

      surface.style.height =
        `${height}px`;
    }

    ctx.setTransform(
      dpr,
      0,
      0,
      dpr,
      0,
      0
    );

    const maxW =
      width < 760
        ? width * 0.98
        : width * 0.9;

    const maxH =
      height *
      (
        width < 760
          ? 0.76
          : 0.88
      );

    const targetCellW =
      width < 480
        ? 3.1
        : width < 900
          ? 3.7
          : 4.25;

    cols = Math.max(
      104,
      Math.min(
        310,
        Math.round(
          maxW /
          targetCellW
        )
      )
    );

    rows = Math.max(
      58,
      Math.min(
        150,
        Math.round(
          maxH /
          (
            targetCellW *
            CELL_ASPECT
          )
        )
      )
    );

    cellW = Math.min(
      maxW / cols,
      maxH /
        (
          rows *
          CELL_ASPECT
        )
    );

    cellH =
      cellW *
      CELL_ASPECT;

    const artW =
      cols * cellW;

    const artH =
      rows * cellH;

    const centerX =
      width < 760
        ? width * 0.5
        : width * 0.66;

    originX =
      centerX -
      artW / 2;

    originY =
      height * 0.5 -
      artH / 2;

    buildCells();
    paintBase();

    needsPaint = true;
  }

  function glowAt(
    x,
    y,
    now
  ) {
    let value = 0;

    if (target.active) {
      const distance =
        Math.hypot(
          x - pointer.x,
          y - pointer.y
        );

      if (distance < 155) {
        const factor =
          1 -
          distance / 155;

        value +=
          factor *
          factor;
      }
    }

    for (
      const ripple of ripples
    ) {
      const age =
        now -
        ripple.born;

      const radius =
        age * 0.26;

      const band =
        Math.abs(
          Math.hypot(
            x - ripple.x,
            y - ripple.y
          ) -
          radius
        );

      if (band < 30) {
        value +=
          (
            1 -
            band / 30
          ) *
          Math.max(
            0,
            1 -
            age / 1150
          );
      }
    }

    return Math.min(
      1,
      value
    );
  }

  function paint(
    now = performance.now()
  ) {
    ctx.clearRect(
      0,
      0,
      width,
      height
    );

    ctx.drawImage(
      base,
      0,
      0,
      width,
      height
    );

    if (
      !target.active &&
      ripples.length === 0
    ) {
      return;
    }

    setDrawingFont(ctx);

    for (
      const cell of cells
    ) {
      const glow =
        glowAt(
          cell.x,
          cell.y,
          now
        );

      if (glow < 0.025) {
        continue;
      }

      const baseColor =
        paletteColor(
          cell.colorT
        );

      const color = accent
        ? mix(
            baseColor,
            accent,
            Math.min(
              0.48,
              glow * 0.42
            )
          )
        : baseColor;

      ctx.globalAlpha =
        glow * 0.78;

      ctx.fillStyle =
        `rgb(${color
          .map(
            value =>
              value | 0
          )
          .join(',')})`;

      ctx.fillText(
        cell.ch,
        cell.x,
        cell.y
      );
    }

    ctx.globalAlpha = 1;
  }

  function frame(now) {
    requestAnimationFrame(
      frame
    );

    ripples =
      ripples.filter(
        ripple =>
          now -
          ripple.born <
          1150
      );

    const dx =
      target.x -
      pointer.x;

    const dy =
      target.y -
      pointer.y;

    const moving =
      target.active &&
      Math.hypot(
        dx,
        dy
      ) > 0.25;

    if (moving) {
      pointer.x +=
        dx * 0.17;

      pointer.y +=
        dy * 0.17;
    }

    if (
      needsPaint ||
      moving ||
      ripples.length
    ) {
      paint(now);
      needsPaint = false;
    }
  }

  window.addEventListener(
    'resize',
    resize,
    {
      passive: true,
    }
  );

  window.addEventListener(
    'pointermove',
    event => {
      if (reducedMotion) {
        return;
      }

      target = {
        x: event.clientX,
        y: event.clientY,
        active: true,
      };

      if (
        pointer.x <
        -1000
      ) {
        pointer = {
          x: event.clientX,
          y: event.clientY,
        };
      }
    },
    {
      passive: true,
    }
  );

  window.addEventListener(
    'pointerleave',
    () => {
      target.active = false;
      needsPaint = true;
    }
  );

  window.addEventListener(
    'pointerdown',
    event => {
      if (reducedMotion) {
        return;
      }

      ripples.push({
        x: event.clientX,
        y: event.clientY,
        born:
          performance.now(),
      });
    },
    {
      passive: true,
    }
  );

  window.addEventListener(
    'message',
    event => {
      if (
        event.data?.type ===
        'setHue'
      ) {
        accent = parseHex(
          event.data.color
        );

        needsPaint = true;
      }

      if (
        event.data?.type ===
        'setTheme'
      ) {
        lightMode =
          Boolean(
            event.data.light
          );

        paintBase();
        needsPaint = true;
      }
    }
  );

  accent = parseHex(
    getComputedStyle(
      document.documentElement
    )
      .getPropertyValue(
        '--accent'
      )
      .trim()
  );

  resize();
  paint();

  if (!reducedMotion) {
    requestAnimationFrame(
      frame
    );
  }
})();
