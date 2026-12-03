// audio.js — WebAudio engine hum tied to speed, countdown beeps and race jingles.
// Everything is synthesised; no audio files are loaded.

export function makeAudio() {
  let ctx = null, osc = null, gain = null;
  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
  }
  function beep(freq, dur, vol = 0.12, delay = 0) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
    o.connect(g).connect(ctx.destination);
    o.start(ctx.currentTime + delay);
    o.stop(ctx.currentTime + delay + dur);
  }
  return {
    start() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    engine(speed01, racing) {
      if (!ctx || !osc) return;
      osc.frequency.value = 55 + speed01 * 220;
      gain.gain.value = racing ? 0.03 + speed01 * 0.05 : 0;
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.4 : 0.15); },
    lapChime() { beep(660, 0.12); beep(990, 0.18, 0.12, 0.1); },
    finishJingle() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.22, 0.12, i * 0.13)); },
  };
}
