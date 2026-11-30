/* Moonrings — the puzzle state. Three concentric rings, each carrying one
   full-moon mark. Turn a ring until its mark rests at the top; when all three
   marks rest at the top, the moon is whole and the session winds down into
   the breathing cue. No score, no timer, no fail state. */

const RING_COUNT = 3;
const RING_RADII = [96, 146, 196];
const RING_WIDTH = 34;
const SNAP_DEGREES = 7;      // inside this, a mark eases itself home
const SETTLE_DEGREES = 12;   // inside this, the ring counts as nearly settled
const TOP_ANGLE = -90;       // twelve o'clock, in canvas degrees

/* The moon-phase pattern painted around each ring: 12 wedges, seeded once. */
function buildRingPattern(rng) {
  const wedges = [];
  for (let i = 0; i < 12; i++) {
    wedges.push({
      light: 0.25 + rng() * 0.75,   // how much of the wedge is moonlit
      gold: rng() < 0.22,           // a few wedges catch warm moonlight
    });
  }
  return wedges;
}

function createRings(seedText) {
  const rng = mulberry32(hashSeed(seedText));
  const rings = [];
  for (let i = 0; i < RING_COUNT; i++) {
    rings.push({
      index: i,
      radius: RING_RADII[i],
      width: RING_WIDTH,
      // Start misaligned: each mark begins in the lower half of the sky,
      // far from the top, seeded — so the moon starts new, not half lit.
      angle: 60 + rng() * 120,
      targetAngle: 0,
      pattern: buildRingPattern(rng),
      settled: false,
      drift: (i % 2 === 0 ? 1 : -1) * 0.12, // degrees per second, barely moving
    });
    rings[i].targetAngle = rings[i].angle;
  }
  return {
    rings,
    selected: 0,
    dragging: -1,
    done: false,
  };
}

/* How settled one ring is: 1 when its mark sits at the top, 0 once it is
   90 degrees or further away — the moon only waxes near the end. */
function ringSettledness(ring) {
  const d = angleDiff(ring.angle, TOP_ANGLE);
  if (d <= SNAP_DEGREES) return 1;
  if (d >= 90) return 0;
  return 1 - (d - SNAP_DEGREES) / (90 - SNAP_DEGREES);
}

/* Overall wind-down progress: the mean settledness of the three rings. */
function sessionProgress(state) {
  let sum = 0;
  for (const ring of state.rings) sum += ringSettledness(ring);
  return sum / state.rings.length;
}

/* True when every mark rests at the top. */
function allSettled(state) {
  return state.rings.every((ring) => angleDiff(ring.angle, TOP_ANGLE) <= SNAP_DEGREES);
}

function rotateRing(state, index, deltaDegrees) {
  const ring = state.rings[index];
  ring.angle = (ring.angle + deltaDegrees + 360) % 360;
  ring.targetAngle = ring.angle;
  ring.settled = angleDiff(ring.angle, TOP_ANGLE) <= SETTLE_DEGREES;
}

/* Each frame: drift almost imperceptibly, ease toward the target angle, and
   let a near-top mark settle itself home with a soft bell. */
function updateRings(state, dtSeconds, onSettle) {
  for (const ring of state.rings) {
    if (state.dragging !== ring.index) {
      ring.angle = (ring.angle + ring.drift * dtSeconds + 360) % 360;
      ring.targetAngle = ring.angle;
    }
    // Ease toward the target angle after a keyboard nudge.
    let diff = ((ring.targetAngle - ring.angle) % 360 + 540) % 360 - 180;
    if (Math.abs(diff) > 0.05) {
      ring.angle = (ring.angle + diff * Math.min(1, dtSeconds * 6) + 360) % 360;
    }
    const d = angleDiff(ring.angle, TOP_ANGLE);
    if (d <= SNAP_DEGREES && !ring.settled) {
      ring.settled = true;
      ring.angle = TOP_ANGLE;
      ring.targetAngle = TOP_ANGLE;
      if (onSettle) onSettle(ring.index);
    } else if (d > SETTLE_DEGREES) {
      ring.settled = false;
    }
  }
  if (!state.done && allSettled(state)) state.done = true;
}
