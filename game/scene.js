/* The night scene — everything drawn on one canvas: a dark sky, dim stars,
   the three moonrings, and the moon in the middle that waxes whole as the
   rings settle. The scene itself dims as the session winds down. */

function buildStars(seedText) {
  const rng = mulberry32(hashSeed(seedText + ':stars'));
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng(),
      y: rng() * 0.92,
      r: 0.6 + rng() * 1.5,
      phase: rng() * Math.PI * 2,
      speed: 0.25 + rng() * 0.5,
      base: 0.25 + rng() * 0.55,
    });
  }
  return stars;
}

function drawSky(ctx, w, h, t, dim) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0a0f28');
  g.addColorStop(0.55, '#141a3a');
  g.addColorStop(1, '#241f4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawStars(ctx, stars, w, h, t, dim) {
  for (const s of stars) {
    const twinkle = 0.75 + 0.25 * Math.sin(t * s.speed + s.phase);
    const a = s.base * twinkle * (1 - dim * 0.65);
    if (a <= 0.02) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cdd8ff';
    ctx.beginPath();
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* One moonring: a band of moon-phase wedges around the centre, with a single
   bright full-moon mark riding on it. */
function drawRing(ctx, cx, cy, ring, t, dim, isSelected) {
  const inner = ring.radius - ring.width / 2;
  const outer = ring.radius + ring.width / 2;
  for (let i = 0; i < 12; i++) {
    const a0 = (ring.angle + i * 30) * Math.PI / 180;
    const a1 = (ring.angle + (i + 1) * 30) * Math.PI / 180;
    const wedge = ring.pattern[i];
    const light = wedge.light * (1 - dim * 0.55);
    ctx.beginPath();
    ctx.arc(cx, cy, outer, a0, a1);
    ctx.arc(cx, cy, inner, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = wedge.gold
      ? `rgba(232, 201, 122, ${(0.10 + 0.30 * light).toFixed(3)})`
      : `rgba(150, 170, 220, ${(0.08 + 0.30 * light).toFixed(3)})`;
    ctx.fill();
  }
  // Hairline edges so each ring reads as its own circle.
  ctx.strokeStyle = `rgba(190, 205, 255, ${(0.28 * (1 - dim * 0.4)).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.stroke();

  // The full-moon mark: a small bright disc with a halo, riding the ring.
  const ma = ring.angle * Math.PI / 180;
  const mx = cx + Math.cos(ma) * ring.radius;
  const my = cy + Math.sin(ma) * ring.radius;
  const glow = ctx.createRadialGradient(mx, my, 0, mx, my, 26);
  glow.addColorStop(0, `rgba(245, 234, 208, ${0.55 * (1 - dim * 0.4)})`);
  glow.addColorStop(1, 'rgba(245, 234, 208, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(mx, my, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.arc(mx, my, 9, 0, Math.PI * 2);
  ctx.fill();

  if (isSelected) {
    ctx.strokeStyle = 'rgba(232, 201, 122, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, outer + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/* The moon in the middle: a dark disc that waxes whole with the session. */
function drawMoon(ctx, cx, cy, progress, t, dim) {
  const r = 58;
  const glowR = 150 * (0.6 + 0.4 * progress);
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, glowR);
  glow.addColorStop(0, `rgba(245, 234, 208, ${(0.28 * (0.5 + 0.5 * progress) * (1 - dim * 0.3)).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(245, 234, 208, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Dark disc, then the light waxing in from the right: a lit circle that
  // grows from nothing to the whole disc as progress reaches 1.
  ctx.fillStyle = '#1a2142';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.arc(cx + r, cy, 2 * r * progress, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = `rgba(223, 230, 255, ${(0.35 * (1 - dim * 0.4)).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

/* A small guide mark at the top: where the three moons belong. */
function drawGuide(ctx, cx, cy, dim) {
  const gy = cy - 196 - 34;
  ctx.globalAlpha = 0.5 * (1 - dim * 0.5);
  ctx.fillStyle = '#e8c97a';
  ctx.beginPath();
  ctx.moveTo(cx, gy - 6);
  ctx.lineTo(cx + 6, gy + 6);
  ctx.lineTo(cx - 6, gy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawScene(ctx, w, h, stars, state, progress, t, dim) {
  const cx = w / 2;
  const cy = h / 2 + 18;
  drawSky(ctx, w, h, t, dim);
  drawStars(ctx, stars, w, h, t, dim);
  drawGuide(ctx, cx, cy, dim);
  for (const ring of state.rings) {
    drawRing(ctx, cx, cy, ring, t, dim, state.selected === ring.index);
  }
  drawMoon(ctx, cx, cy, progress, t, dim);
}
