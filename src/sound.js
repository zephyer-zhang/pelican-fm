const BASE_GAIN = 0.55;
const DUCK_GAIN = 0.32;

export function makeSound() {
  let context;
  let master;
  let motor;
  let motorGain;
  let muted = false;
  let enabled = false;
  let ducked = false;
  let voices = 0;

  function targetGain() {
    if (muted) return 0;
    return ducked ? DUCK_GAIN : BASE_GAIN;
  }

  function unlock() {
    if (!context) {
      if (!globalThis.window?.AudioContext) return;
      context = new window.AudioContext();
      master = context.createGain();
      master.gain.value = targetGain();
      master.connect(context.destination);
      motor = context.createOscillator();
      motor.type = 'sawtooth';
      const lowpass = context.createBiquadFilter();
      lowpass.frequency.value = 260;
      motorGain = context.createGain();
      motorGain.gain.value = 0;
      motor.connect(lowpass).connect(motorGain).connect(master);
      motor.start();
    }
    setEnabled(true);
  }

  function setEnabled(next) {
    enabled = next;
    if (!context) return;
    const transition = enabled ? context.resume() : context.suspend();
    transition.catch(() => {});
  }

  function tone(hz, offset, duration, type = 'triangle', volume = 0.2) {
    if (voices >= 7) return;
    voices++;
    const start = context.currentTime + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
    oscillator.onended = () => { voices--; };
  }

  return {
    unlock,
    setEnabled,
    setMuted(next) {
      muted = next;
      if (context) master.gain.setTargetAtTime(targetGain(), context.currentTime, 0.02);
    },
    duck(active) {
      ducked = Boolean(active);
      if (context) {
        master.gain.setTargetAtTime(targetGain(), context.currentTime, ducked ? 0.035 : 0.18);
      }
    },
    isDucked: () => ducked,
    getContext: () => context,
    engine(speed) {
      if (!context || !enabled) return;
      if (speed === null) {
        motorGain.gain.setTargetAtTime(0, context.currentTime, 0.07);
        return;
      }
      const fraction = Math.min(1, Math.abs(speed) / 190);
      motor.frequency.setTargetAtTime(36 + fraction * 62, context.currentTime, 0.07);
      motorGain.gain.setTargetAtTime(0.015 + fraction * 0.055, context.currentTime, 0.07);
    },
    cue(event) {
      if (!context || !enabled) return;
      if (event.type === 'ident') {
        tone(event.notes[0], 0, 0.19);
        tone(event.notes[1], 0.15, 0.36);
      } else if (event.type === 'heat') {
        tone(220, 0, 0.16, 'sine', 0.15);
        tone(165, 0.13, 0.21, 'sine', 0.14);
      } else if (event.type === 'replay') {
        tone(680, 0, 0.13, 'triangle', 0.12);
        tone(455, 0.075, 0.17, 'triangle', 0.15);
        tone(260, 0.16, 0.28, 'sine', 0.17);
      } else if (event.type === 'squawk') {
        tone(310, 0, 0.14, 'sawtooth', 0.15);
        tone(196, 0.09, 0.31, 'square', 0.085);
      } else if (event.type === 'cool') {
        tone(330, 0, 0.15, 'sine', 0.12);
      } else if (event.type === 'bust' || event.type === 'timeout') {
        tone(124, 0, 0.34, 'sawtooth', 0.08);
      }
    },
  };
}
