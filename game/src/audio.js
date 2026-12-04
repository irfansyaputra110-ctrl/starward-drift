// Sound, synthesized live with WebAudio: no audio files, nothing to load. A soft drive hum
// while the engine burns, a rising scan ping, a small arpeggio when a scan lands a discovery,
// a thud for collisions. The context opens on the first user gesture (browsers refuse it
// before then) and every call is guarded, so a muted or blocked context simply stays silent.

export function createAudio() {
  let context = null;
  let thrustNodes = null;

  function unlock() {
    if (context !== null) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      context = new AC();
    } catch {
      context = null;
    }
  }

  function tone(freqFrom, freqTo, seconds, type = 'sine', gainPeak = 0.08, delay = 0) {
    if (context === null) return;
    try {
      const t0 = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain).connect(context.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch {
      // A failed blip is not worth an exception in the game loop.
    }
  }

  return {
    unlock,
    /** Start or stop the looping drive hum to match the engine. */
    setThrust(on, boost) {
      if (context === null) return;
      try {
        if (on && thrustNodes === null) {
          const osc = context.createOscillator();
          const gain = context.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = boost ? 82 : 58;
          gain.gain.value = 0.016;
          const filter = context.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 320;
          osc.connect(filter).connect(gain).connect(context.destination);
          osc.start();
          thrustNodes = { osc, gain };
        } else if (!on && thrustNodes !== null) {
          thrustNodes.osc.stop();
          thrustNodes = null;
        } else if (on && thrustNodes !== null) {
          thrustNodes.osc.frequency.value = boost ? 82 : 58;
        }
      } catch {
        thrustNodes = null;
      }
    },
    scanPing() {
      tone(880, 1320, 0.16, 'sine', 0.045);
    },
    discovery() {
      tone(523, 523, 0.12, 'triangle', 0.07);
      tone(659, 659, 0.12, 'triangle', 0.07, 0.09);
      tone(784, 784, 0.22, 'triangle', 0.08, 0.18);
    },
    pickup() {
      tone(740, 1180, 0.14, 'sine', 0.06);
    },
    hit() {
      tone(120, 45, 0.28, 'square', 0.12);
    },
    dock() {
      tone(392, 392, 0.1, 'sine', 0.05);
      tone(587, 587, 0.16, 'sine', 0.05, 0.08);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.07, i * 0.11));
    },
    lose() {
      tone(330, 82, 0.7, 'sawtooth', 0.06);
    },
  };
}
