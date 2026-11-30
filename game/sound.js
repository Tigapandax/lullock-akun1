/* LullSound — every sound is synthesized live with WebAudio. No audio files.
   A low two-note drone hums underneath, and a soft bell rings when a ring
   settles. The whole mix gets quieter as the session winds down. */

const LullSound = (function () {
  let ctx = null;
  let master = null;
  let droneGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    startDrone();
    started = true;
    return true;
  }

  function startDrone() {
    // Two detuned sines a fifth apart, through a lowpass: a warm, sleepy hum.
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.connect(droneGain);
    droneGain.connect(master);
    const freqs = [110.0, 164.81];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (f === 110.0 ? -4 : 3);
      osc.connect(filter);
      osc.start();
    }
  }

  /* A bell: one sine with a slow exponential fade, pitched per ring. */
  function bell(ringIndex) {
    if (!ctx || !started) return;
    const base = [523.25, 392.0, 329.63][ringIndex % 3];
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = base;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 3.0);
  }

  /* progress 0..1: the drone fades to a whisper, never a sudden cut. */
  function setWindDown(progress) {
    if (!ctx || !droneGain) return;
    const level = 0.05 * (1 - 0.8 * progress);
    droneGain.gain.setTargetAtTime(level, ctx.currentTime, 1.5);
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.2);
    return muted;
  }

  return { ensure, bell, setWindDown, toggleMute };
})();
