/* Lullock — boot, input and the session loop. One slow puzzle, one wind-down.
   Shot modes (?shot=start|play|end&seed=1) render one frozen, seeded frame
   so screenshots are stable. */

(function () {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const dimEl = document.getElementById('dim');
  const titleEl = document.getElementById('title');
  const hintEl = document.getElementById('hint');
  const keysEl = document.getElementById('keys');
  const breathEl = document.getElementById('breath');
  const breathCircle = document.getElementById('breath-circle');
  const breathText = document.getElementById('breath-text');
  const sleepEl = document.getElementById('sleep');

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = params.get('seed') || '1';

  const W = 1280;
  const H = 720;
  const CX = W / 2;
  const CY = H / 2 + 18;

  let stars = buildStars(seed);
  let state = createRings(seed);
  let progress = 0;
  let breathing = false;
  let breathStart = 0;
  let sleeping = false;
  let lastSoundLevel = -1;
  const keyHeld = { left: false, right: false };

  /* ---- shot presets: one frozen frame per screenshot ---- */

  function applyShot(name) {
    // Frozen frames show no selection outline: the rings speak for themselves.
    state.selected = -1;
    if (name === 'play') {
      // Mid-session: the moon about half lit, the scene already dimming.
      const offsets = [55, -58, 52];
      state.rings.forEach((ring, i) => {
        ring.angle = (TOP_ANGLE + offsets[i] + 360) % 360;
        ring.targetAngle = ring.angle;
      });
      titleEl.classList.add('faded');
    } else if (name === 'end') {
      // The closing breathing cue, mid-inhale, the room at its darkest.
      state.rings.forEach((ring) => {
        ring.angle = TOP_ANGLE;
        ring.targetAngle = TOP_ANGLE;
        ring.settled = true;
      });
      state.done = true;
      breathing = true;
      titleEl.classList.add('faded');
      hintEl.classList.add('faded');
      keysEl.classList.add('faded');
      breathEl.classList.remove('hidden');
      breathCircle.style.transform = 'scale(1.35)';
      breathText.textContent = 'Tarik napas…';
    }
  }

  function renderFrozen() {
    const t = 1.6;
    const p = sessionProgress(state);
    const dim = shot === 'end' ? 0.55 : p * 0.5;
    drawScene(ctx, W, H, stars, state, p, t, dim);
    dimEl.style.transition = 'none';
    dimEl.style.opacity = String(dim);
  }

  /* ---- breathing cue: 4s in, 1s hold, 5s out, two rounds, then sleep ---- */

  function breathPhase(elapsed) {
    const c = elapsed % 10;
    if (c < 4) return { scale: 1 + (c / 4) * 0.55, text: 'Tarik napas…' };
    if (c < 5) return { scale: 1.55, text: 'Tahan…' };
    return { scale: 1.55 - ((c - 5) / 5) * 0.55, text: 'Hembuskan…' };
  }

  function startBreathing(now) {
    breathing = true;
    breathStart = now;
    titleEl.classList.add('faded');
    hintEl.classList.add('faded');
    keysEl.classList.add('faded');
    breathEl.classList.remove('hidden');
  }

  function endSession() {
    breathing = false;
    sleeping = true;
    breathEl.classList.add('hidden');
    sleepEl.classList.remove('hidden');
  }

  function reset(seedText) {
    state = createRings(seedText);
    stars = buildStars(seedText);
    progress = 0;
    breathing = false;
    sleeping = false;
    lastSoundLevel = -1;
    titleEl.classList.remove('faded');
    hintEl.classList.remove('faded');
    keysEl.classList.remove('faded');
    breathEl.classList.add('hidden');
    sleepEl.classList.add('hidden');
    LullSound.setWindDown(0);
  }

  /* ---- input: drag a ring, or pick one and nudge it with the keys ---- */

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height),
    };
  }

  function ringAt(x, y) {
    const d = Math.hypot(x - CX, y - CY);
    for (const ring of state.rings) {
      if (Math.abs(d - ring.radius) <= ring.width / 2 + 8) return ring.index;
    }
    return -1;
  }

  let lastPointerAngle = 0;

  function pointerAngle(x, y) {
    return Math.atan2(y - CY, x - CX) * 180 / Math.PI;
  }

  canvas.addEventListener('pointerdown', (event) => {
    LullSound.ensure();
    if (sleeping) { reset(seed); return; }
    if (breathing) return;
    const p = canvasPoint(event);
    const hit = ringAt(p.x, p.y);
    if (hit >= 0) {
      state.dragging = hit;
      state.selected = hit;
      lastPointerAngle = pointerAngle(p.x, p.y);
      canvas.classList.add('dragging');
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (state.dragging < 0) return;
    const p = canvasPoint(event);
    const a = pointerAngle(p.x, p.y);
    let delta = a - lastPointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastPointerAngle = a;
    rotateRing(state, state.dragging, delta);
  });

  function endDrag() {
    state.dragging = -1;
    canvas.classList.remove('dragging');
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    LullSound.ensure();
    if (event.key === 'm' || event.key === 'M') { LullSound.toggleMute(); return; }
    if (sleeping) { if (event.key === 'Enter' || event.key === ' ') reset(seed); return; }
    if (breathing) return;
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      state.selected = Number(event.key) - 1;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      state.selected = (state.selected + (event.key === 'ArrowDown' ? 1 : RING_COUNT - 1)) % RING_COUNT;
      event.preventDefault();
    } else if (event.key === 'ArrowLeft') {
      keyHeld.left = true;
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      keyHeld.right = true;
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft') keyHeld.left = false;
    if (event.key === 'ArrowRight') keyHeld.right = false;
  });

  /* ---- the session loop ---- */

  let lastTime = 0;

  function frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.05, lastTime === 0 ? 0.016 : now - lastTime);
    lastTime = now;

    if (keyHeld.left) rotateRing(state, state.selected, -14 * dt);
    if (keyHeld.right) rotateRing(state, state.selected, 14 * dt);

    updateRings(state, dt, (ringIndex) => LullSound.bell(ringIndex));

    progress = sessionProgress(state);
    const dim = progress * 0.5;
    dimEl.style.opacity = String(dim);

    if (progress > 0.05) titleEl.classList.add('faded');
    if (progress > 0.85) hintEl.classList.add('faded');
    if (Math.abs(progress - lastSoundLevel) > 0.01) {
      LullSound.setWindDown(progress);
      lastSoundLevel = progress;
    }

    if (state.done && !breathing && !sleeping) startBreathing(now);

    if (breathing) {
      const elapsed = now - breathStart;
      if (elapsed >= 20) {
        endSession();
      } else {
        const b = breathPhase(elapsed);
        breathCircle.style.transform = `scale(${b.scale.toFixed(3)})`;
        breathText.textContent = b.text;
      }
    }

    drawScene(ctx, W, H, stars, state, progress, now, dim);
    requestAnimationFrame(frame);
  }

  if (shot === 'start' || shot === 'play' || shot === 'end') {
    applyShot(shot);
    renderFrozen();
  } else {
    requestAnimationFrame(frame);
  }
})();
