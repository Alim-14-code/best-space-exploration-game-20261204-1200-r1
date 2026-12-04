// ASTRAEUS DRIFT — synthesized sound. No audio files: every beep is an
// oscillator built in code, so the game stays static files with no network.
export function createAudio() {
  return {
    context: null,
    muted: false,
    master: null,
  };
}

/** Create the AudioContext on the first user gesture (browsers require it). */
export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.context = new Ctx();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.16;
    audio.master.connect(audio.context.destination);
  } catch {
    audio.context = null;
  }
}

/** One short tone: frequency, seconds, waveform, and a slide to a second pitch. */
function tone(audio, freq, duration, type = 'sine', slideTo = null, delay = 0) {
  if (!audio.context || audio.muted || !audio.master) return;
  const t0 = audio.context.currentTime + delay;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(1, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Named sound effects, one function each so the game loop reads like a script. */
export function soundScan(audio) {
  tone(audio, 520, 0.5, 'sine', 1240);
  tone(audio, 780, 0.3, 'sine', 1560, 0.08);
}
export function soundSurvey(audio) {
  tone(audio, 392, 0.22, 'triangle');
  tone(audio, 523, 0.22, 'triangle', null, 0.14);
  tone(audio, 659, 0.34, 'triangle', null, 0.28);
}
export function soundThrust(audio) {
  tone(audio, 90, 0.18, 'sawtooth', 60);
}
export function soundHit(audio) {
  tone(audio, 160, 0.25, 'square', 50);
}
export function soundAlarm(audio) {
  tone(audio, 880, 0.16, 'square');
  tone(audio, 660, 0.16, 'square', null, 0.2);
}
export function soundWin(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(audio, n, 0.4, 'triangle', null, i * 0.16));
}
export function soundLose(audio) {
  tone(audio, 220, 0.9, 'sawtooth', 55);
}
export function soundClick(audio) {
  tone(audio, 700, 0.07, 'sine');
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
