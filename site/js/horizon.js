// Pan the sky and foreground dust at different speeds.
const picture = document.querySelector(".scene picture");
const dust = document.querySelector(".scene canvas");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const ctx = dust.getContext("2d");

function scatter() {
  const scale = Math.min(devicePixelRatio, 2);
  dust.width = Math.round(dust.clientWidth * scale);
  dust.height = Math.round(dust.clientHeight * scale);
  ctx.scale(scale, scale);
  const w = dust.clientWidth, h = dust.clientHeight;
  for (let i = 0; i < w * h / 3700; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    // Leave the event horizon and the terrain clear.
    if (y > h * .81 || Math.hypot(x - w / 2, y - h / 2) < Math.max(w * .16, h * .28)) continue;
    ctx.fillStyle = 'rgba(255, 212, 167, ' + (.15 + Math.random() * .56) + ')';
    ctx.beginPath();
    ctx.arc(x, y, .35 + Math.random() ** 4 * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

let pointer = 0, pan = 0, last = 0, frame;
function animate(now) {
  const dt = Math.min(now - last, 64);
  last = now;
  const target = pointer * .8 + .2 * Math.sin(now * Math.PI / 10000);
  pan += (target - pan) * (1 - Math.exp(-dt / 210));
  picture.style.transform = 'translateX(' + (-pan * 2.3) + '%)';
  dust.style.transform = 'translateX(' + (-pan * 7) + '%)';
  frame = requestAnimationFrame(animate);
}

function syncMotion() {
  cancelAnimationFrame(frame);
  picture.style.transform = dust.style.transform = "";
  if (!motion.matches) frame = requestAnimationFrame(animate);
}

if (ctx) {
  scatter();
  window.addEventListener("resize", scatter);
  window.addEventListener("pointermove", event => { pointer = 2 * event.clientX / innerWidth - 1; });
  document.documentElement.addEventListener("pointerleave", () => { pointer = 0; });
  motion.addEventListener("change", syncMotion);
  syncMotion();
}
