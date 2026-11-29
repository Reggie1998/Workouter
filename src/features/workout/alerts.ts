let ctx: AudioContext | undefined;

/** Call from a user gesture (e.g. ticking a set) so later beeps are allowed on mobile. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    /* no audio */
  }
}

export function beep(times = 3) {
  try {
    ctx ??= new AudioContext();
    const c = ctx;
    for (let i = 0; i < times; i++) {
      const t = c.currentTime + i * 0.25;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  } catch {
    /* no audio */
  }
}

export function vibrate() {
  navigator.vibrate?.([200, 100, 200, 100, 300]);
}
