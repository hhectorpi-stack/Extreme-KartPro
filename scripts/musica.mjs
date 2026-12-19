// Base musical original para el video promocional: se sintetiza aquí, nota por nota, sin muestras ni
// pistas de terceros, así que no hay licencia que pagar. 126 BPM, La menor (Am · F · C · G).
//
// Se arma a la medida del video: un golpe en cada corte, una pausa con subida antes de `drop` y un acorde final.
import { writeFileSync } from 'node:fs';

const SR = 44100;
const BEAT = 60 / 126;
const BAR = BEAT * 4;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const CHORDS = [
  { bass: 33, notes: [57, 60, 64, 69] },
  { bass: 29, notes: [53, 57, 60, 65] },
  { bass: 36, notes: [55, 60, 64, 67] },
  { bass: 31, notes: [55, 59, 62, 67] },
];

/** Azar con semilla: la pista sale igual cada vez. */
function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}

/** `cuts`: segundos donde cambia la escena. `pause`: [inicio, fin] sin bombo, con una subida hasta `fin`. */
export function makeBeat(file, seconds, { cuts = [], pause = null } = {}) {
  const total = Math.ceil(seconds * SR);
  const drums = [new Float32Array(total), new Float32Array(total)];
  const synth = [new Float32Array(total), new Float32Array(total)];
  const noise = random(7);
  const inPause = (t) => pause && t >= pause[0] - 0.02 && t < pause[1] - 0.02;
  const ending = seconds - 1.6;

  /** Suma un sonido: fn(t desde el inicio, índice) → muestra; pan de -1 a 1. */
  const add = (bus, at, dur, gain, fn, pan = 0) => {
    const from = Math.round(at * SR);
    const len = Math.min(Math.round(dur * SR), total - from);
    const l = gain * Math.sqrt((1 - pan) / 2) * Math.SQRT2;
    const r = gain * Math.sqrt((1 + pan) / 2) * Math.SQRT2;
    for (let i = Math.max(0, -from); i < len; i++) {
      const v = fn(i / SR, i);
      bus[0][from + i] += v * l;
      bus[1][from + i] += v * r;
    }
  };
  const highNoise = () => {
    let prev = 0;
    return () => {
      const n = noise();
      const v = n - prev;
      prev = n;
      return v * 0.6;
    };
  };

  const kick = (t) => add(drums, t, 0.32, 0.9, (x) => Math.sin(2 * Math.PI * (48 * x + 5.2 * (1 - Math.exp(-x * 32)))) * Math.exp(-x * 11));
  const clap = (t) => {
    const n = highNoise();
    add(drums, t, 0.2, 0.42, (x) => n() * (x < 0.024 ? Math.exp(-(x % 0.008) * 260) : Math.exp(-(x - 0.024) * 26)));
  };
  const hat = (t, open, pan) => {
    const n = highNoise();
    add(drums, t, open ? 0.16 : 0.05, open ? 0.2 : 0.14, (x) => n() * Math.exp(-x * (open ? 22 : 85)), pan);
  };
  const impact = (t, gain) => {
    let low = 0;
    add(drums, t, 1.1, gain, (x) => {
      low += (noise() - low) * Math.max(0.02, 0.5 * Math.exp(-x * 5));
      return low * Math.exp(-x * 4.5) + Math.sin(2 * Math.PI * (38 * x + 3 * (1 - Math.exp(-x * 14)))) * Math.exp(-x * 5) * 0.7;
    });
  };
  /** Diente de sierra con filtro que se cierra. */
  const saw = (t, dur, midi, gain, { bright = 0.3, decay = 6, pan = 0, detune = 0 } = {}) => {
    const f = hz(midi) * 2 ** (detune / 1200);
    let y1 = 0;
    let y2 = 0;
    add(synth, t, dur, gain, (x) => {
      const raw = 2 * ((f * x) % 1) - 1;
      const k = 0.02 + bright * Math.exp(-x * decay);
      y1 += (raw - y1) * k;
      y2 += (y1 - y2) * k;
      return y2 * Math.min(1, x * 250) * Math.min(1, (dur - x) * 60);
    }, pan);
  };

  const kicks = [];
  for (let step = 0; step * (BEAT / 4) < ending; step++) {
    const t = step * (BEAT / 4);
    const inBeat = step % 4;
    const beat = Math.floor(step / 4) % 4;
    const chord = CHORDS[Math.floor(t / BAR + 1e-6) % 4];
    const quiet = inPause(t);
    if (!quiet) {
      if (inBeat === 0) {
        kick(t);
        kicks.push(t);
      }
      if (inBeat === 0 && beat % 2 === 1) clap(t);
      hat(t, inBeat === 2, inBeat % 2 ? 0.35 : -0.2);
      // Bajo a contratiempo: empuja sin tapar el bombo.
      if (inBeat !== 0) saw(t, BEAT / 4, chord.bass + (inBeat === 3 ? 12 : 0), 0.55, { bright: 0.16, decay: 9 });
    }
    // Arpegio.
    if ([0, 3, 6, 10, 12, 14].includes(step % 16)) {
      const note = chord.notes[(step * 3) % 4] + 12;
      saw(t, 0.24, note, quiet ? 0.1 : 0.17, { bright: 0.45, decay: 13, pan: step % 2 ? 0.5 : -0.5 });
    }
    // Acordes en los tiempos 1 y 2½.
    if (step % 16 === 0 || step % 16 === 6) {
      chord.notes.forEach((n, i) => {
        saw(t, 0.42, n, 0.12, { bright: 0.3, decay: 5, pan: i % 2 ? 0.6 : -0.6, detune: 7 });
        saw(t, 0.42, n, 0.12, { bright: 0.3, decay: 5, pan: i % 2 ? -0.6 : 0.6, detune: -7 });
      });
    }
  }

  // Bombeo: los sintes bajan un instante con cada bombo.
  for (const k of kicks) {
    const from = Math.round(k * SR);
    const len = Math.min(Math.round(0.22 * SR), total - from);
    for (let i = 0; i < len; i++) {
      const g = 0.35 + 0.65 * (i / len);
      synth[0][from + i] *= g;
      synth[1][from + i] *= g;
    }
  }

  impact(0, 0.8);
  for (const c of cuts) if (c > 0.5 && c < ending) impact(c, pause && Math.abs(c - pause[1]) < 0.05 ? 0.9 : 0.4);
  if (pause) {
    const n = highNoise();
    const dur = pause[1] - pause[0];
    add(synth, pause[0], dur, 0.3, (x) => n() * (x / dur) ** 2);
  }
  // Final: golpe y acorde que se apaga.
  impact(ending, 0.9);
  for (const n of [33, 45, 57, 60, 64, 69]) saw(ending, 1.6, n, 0.22, { bright: 0.35, decay: 2.2, pan: n % 2 ? 0.4 : -0.4 });

  const out = Buffer.alloc(44 + total * 4);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + total * 4, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(total * 4, 40);
  for (let i = 0; i < total; i++) {
    const fade = Math.min(1, (total - i) / (0.9 * SR));
    for (let ch = 0; ch < 2; ch++) out.writeInt16LE(Math.round(Math.tanh((drums[ch][i] + synth[ch][i]) * 0.85) * fade * 32000), 44 + i * 4 + ch * 2);
  }
  writeFileSync(file, out);
}
