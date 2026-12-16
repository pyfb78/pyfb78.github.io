// Stylized 3I/ATLAS. The narrow ion tail streams past a wider, curved dust fan.
export function atlasAt(time) {
  const { sin, cos, exp, sqrt, abs } = Math;
  const tilt = .23 + .035 * sin(time * .24);
  const ct = cos(tilt), st = sin(tilt);
  return (a, b, grain = .5) => {
    const x = a * ct - b * st + .43;
    const y = a * st + b * ct;
    if (x < -.4 || x > 1.65 || abs(y) > .65) return 0;
    const r = sqrt(x * x + y * y);
    const coma = 1.18 * exp(-7.8 * r) + .55 * exp(-60 * r);
    if (x <= 0) return coma * (1 + .07 * sin(2 * time) * (1 - exp(10 * x)));
    const phase = 14 * x - 1.6 * time;
    const ion = (y + .014 * x * sin(phase * .55)) / (.022 + .038 * x);
    const dust = (y - x * (.11 + .09 * x)) / (.047 + .12 * x);
    const stream = exp(-ion * ion) * (.82 + .12 * sin(phase));
    const fan = exp(-dust * dust) * (.72 + .16 * cos(9 * dust + .45 * sin(phase)));
    const fade = (1 - exp(-12 * x)) * (1 - x / 1.65);
    return coma + fade * (stream + fan) * (.82 + .36 * grain);
  };
}
