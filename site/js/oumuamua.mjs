// An artist's elongated interpretation. Vary the projected length, roll and
// lighting together so the same ridges turn in and out of view.
export function oumuamuaAt(time) {
  const { sin, cos, abs, sqrt, atan2, max } = Math;
  const tilt = .28 + .34 * sin(time * .16);
  const roll = time * .26;
  const length = .74 + .12 * cos(time * .17);
  const ct = cos(tilt), st = sin(tilt);
  return (a, b, grain = .5) => {
    const u = (a * ct - b * st) / length;
    if (abs(u) >= 1) return 0;
    const taper = (1 - u * u) ** .53;
    const breadth = .162 * taper * (1 + .13 * sin(u * 7 + .5) + .075 * sin(u * 19 + roll));
    const spine = .032 * sin(u * 4 + .6) + .023 * u * u;
    const v = (a * st + b * ct - spine) / breadth;
    if (abs(v) >= 1) return 0;
    const depth = sqrt(1 - v * v);
    const longitude = atan2(v, depth) + roll;
    const ridge = sin(5 * longitude + 3 * u + .65 * sin(u * 9));
    const fissures = abs(sin(10 * longitude - 6 * u + sin(u * 19)));
    const relief = .62 + .19 * ridge + .15 * fissures + .1 * sin(u * 25 + longitude * 3);
    const light = max(.12, .70 * depth - .62 * v - .19 * u);
    return .14 + light * relief * (.80 + .38 * grain);
  };
}
