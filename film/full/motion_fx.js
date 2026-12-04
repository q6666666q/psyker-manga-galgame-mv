// Deterministic motion & anime/manga VFX engine for full film v4.
// Synthesizes primitives from onetake (springs/curves/carry), Disney 12 principles
// (contact-pivot squash & stretch, follow-through), animation-craft (2s/3s stepping,
// 1-2 frame smears, asymmetric stagger), storyboard transitions, and dual-layer VFX.
import {
  W, H, X, PAPER, INK, ACC, LOVE, BLUSH, clamp, lerp, seg, hash, boil, path, star, heart, speed,
} from './kit.js';
import { BEATS, BARS, at } from './timing_full.js';

// ─────────────────────── 1. Curves & Damped Springs (onetake) ───────────────────────
const EXPO = 1 - Math.pow(2, -10);
export const ease = {
  expoOut: u => (u <= 0 ? 0 : u >= 1 ? 1 : (1 - Math.pow(2, -10 * u)) / EXPO),
  quartOut: u => 1 - Math.pow(1 - clamp(u, 0, 1), 4),
  cubicOut: u => 1 - Math.pow(1 - clamp(u, 0, 1), 3),
  expoInOut: u => {
    u = clamp(u, 0, 1);
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    return u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2;
  },
  backOut: (s = 1.65) => u => {
    u = clamp(u, 0, 1);
    return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);
  },
};

export function spring(tau, zeta = 0.58, omega = 22) {
  if (tau <= 0) return 0;
  if (tau > 1.8) return 1;
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * tau) * (Math.cos(wd * tau) + (zeta * omega / wd) * Math.sin(wd * tau));
  }
  return 1 - Math.exp(-omega * tau) * (1 + omega * tau);
}

export function ring(tau, decay = 10, omega = 28) {
  if (tau <= 0 || tau > 1.2) return 0;
  return Math.exp(-decay * tau) * Math.sin(omega * tau);
}

// ─────────────────────── 2. Music Beat & Section Energy ───────────────────────
// Quiet / dead-air / freeze stretches where camera & beat motion must drop to zero
// (onetake hard rule: rests are what make the bursts land).
const QUIET_SPANS = [
  [0, 4.95],
  [40.83, 42.30],
  [48.72, 49.99],
  [63.33, 65.20],
  [72.60, 73.57],
  [87.13, 88.81],
  [102.65, 103.68],
  [124.90, 126.29],
  [132.12, 133.90],
  [141.17, 141.66],
  [171.65, 172.23],
  [180.35, 184.0],
];

export function musicEnergy(t) {
  for (const [a, b] of QUIET_SPANS) {
    if (t >= a && t < b) return 0;
  }
  // Chorus & peak stretches carry higher pulse amplitude
  if ((t >= 49.999 && t < 63.33) || (t >= 103.68 && t < 109.62) ||
      (t >= 126.29 && t < 166.90) || (t >= 176.13 && t < 180.35)) {
    return 1.0;
  }
  if ((t >= 36.67 && t < 49.999) || (t >= 95.89 && t < 102.65)) return 0.85;
  return 0.65;
}

// Binary search for latest beat <= t
function lastIndexLE(arr, t) {
  let lo = 0, hi = arr.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= t + 1e-6) { ans = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}

const BAR_STARTS = BARS.map(b => at(b.start));

export function beatState(t) {
  const energy = musicEnergy(t);
  const bi = lastIndexLE(BEATS, t);
  const dtBeat = bi >= 0 ? Math.max(0, t - BEATS[bi]) : 9;
  const bari = lastIndexLE(BAR_STARTS, t);
  const dtBar = bari >= 0 ? Math.max(0, t - BAR_STARTS[bari]) : 9;
  const kick = energy > 0 ? Math.exp(-dtBeat / 0.115) * energy : 0;
  const barKick = energy > 0 ? Math.exp(-dtBar / 0.16) * energy : 0;
  const bounce = energy > 0 ? Math.max(0, Math.sin(Math.PI * clamp(dtBeat / 0.22, 0, 1))) * energy : 0;
  return { index: bi, dtBeat, barIndex: bari, dtBar, kick, barKick, bounce, energy };
}

// ─────────────────────── 3. Operated Camera Rig (onetake) ───────────────────────
// Subtle rhythmic push/float applied to the comic-page layer (not HUD/dialogue),
// keeping all faces safely away from top HUD & bottom dialogue box.
export function applyCameraRig(t, shotStart, beat, { frozen = false, still = false, colophon = false } = {}) {
  if (frozen || still || colophon || beat.energy <= 0) return;
  const age = Math.max(0, t - shotStart);
  // Subtle snap-settle punch at cut entry (0.18s)
  const cutK = spring(age, 0.68, 28);
  const cutZoom = age < 0.35 ? (1 - cutK) * 0.022 * beat.energy : 0;
  // Beat breathing kick (kept <= 1.6% so margins and face boxes stay rock solid)
  const beatZoom = beat.kick * 0.011 + beat.barKick * 0.007;
  const zoom = 1 + cutZoom + beatZoom;
  // Subtle handheld figure-eight float (zero in quiet stretches)
  const fx = Math.sin(t * 2.15) * 4.5 * beat.energy;
  const fy = Math.cos(t * 1.65) * 3.2 * beat.energy;
  const rot = (Math.sin(t * 1.4) * 0.0022 + (beat.barIndex % 2 ? 1 : -1) * beat.barKick * 0.0028) * beat.energy;
  X.translate(W / 2 + fx, 470 + fy);
  X.rotate(rot);
  X.scale(zoom, zoom);
  X.translate(-W / 2, -470);
}

// ─────────────────────── 4. Panel Entrance & Stagger ───────────────────────
// Computes a clip-safe spring entrance offset/zoom for any manga panel.
// Using zoom-slam + tight directional nudge keeps face boxes safely in bounds.
export function panelEntrance(t, start, { delay = 0, dir = 'L', dist = 42, zoom = 0.09, dur = 0.24 } = {}) {
  const age = t - start - delay;
  if (age <= 0) return { k: 0, dx: 0, dy: 0, zBoost: zoom, flash: 0, wipe: 0 };
  const k = spring(age, 0.64, 26);
  const rem = 1 - k;
  const dx = dir === 'L' ? -dist * rem : dir === 'R' ? dist * rem : 0;
  const dy = dir === 'U' ? -dist * 0.65 * rem : dir === 'D' ? dist * 0.65 * rem : 0;
  const zBoost = Math.max(0, 1 - ease.expoOut(clamp(age / dur, 0, 1))) * zoom;
  const flash = age < 0.09 ? (1 - age / 0.09) : 0;
  const wipe = ease.expoOut(clamp(age / (dur * 0.72), 0, 1));
  return { k, dx, dy, zBoost, flash, wipe };
}

// ─────────────────────── 5. Living Character Pose Dynamics (Disney + animation-craft) ───────────────────────
export function poseDynamics(t, start, beat, { isBleed = false, energyScale = 1 } = {}) {
  const age = Math.max(0, t - start);
  // Elastic entry squash & stretch settling in ~0.26s
  const entK = spring(age, 0.54, 24);
  const entRing = ring(age, 12, 30);
  const entryScale = age < 0.45 ? lerp(0.84, 1, clamp(entK, 0, 1.12)) : 1;
  // Beat-locked moving hold (subtle squash on the beat, stretch on rebound)
  const bAmp = 0.032 * beat.energy * energyScale;
  const sq = (beat.kick * bAmp) + (age < 0.35 ? entRing * 0.045 : 0);
  const sx = entryScale * (1 + sq);
  const sy = entryScale * (1 - sq * 0.92);
  // Subtle rhythmic bounce lift (disabled vertically for bottom-bleed sprites so foot contact never lifts!)
  const dy = isBleed ? 0 : (-beat.bounce * 9 * energyScale - (1 - clamp(entK, 0, 1.08)) * 22);
  const rot = isBleed ? 0 : (ring(age, 11, 24) * 0.045 + Math.sin(t * 5.2) * 0.018 * beat.energy * energyScale);
  // 1-2 frame velocity afterimage intensity during fast entry snap
  const ghost = age < 0.085 ? (1 - age / 0.085) * 0.42 : 0;
  return { sx, sy, dy, rot, ghost };
}

// ─────────────────────── 6. Paper-Layer Background Rhythm (手书背景踩点) ───────────────────────
// Drawn on the warm paper ground behind panels so margins & negative space pulse with the song.
export function drawBgPulse(t, beat, actName) {
  if (beat.energy <= 0) return;
  const high = actName === 'B1' || actName === 'B2' || actName === 'B3' || actName === 'A3';
  const accent = (beat.barIndex % 2 === 0) ? ACC : LOVE;
  const alt = accent === ACC ? LOVE : ACC;

  X.save();
  // Diagonal stylized speed sheen in high-energy sections
  if (high) {
    X.globalAlpha = 0.08 + beat.kick * 0.065;
    speed(0, 0, W, H, -0.82, 22, 46, t, 640, accent, 3);
  }

  // Dual staggered hollow pulse rings at opposing corners (一只会剪辑的兔兔 recipe)
  const ringT = clamp(beat.dtBeat / 0.46, 0, 1);
  if (ringT < 1) {
    const anchors = (beat.index % 2 === 0)
      ? [[220, 220, accent], [W - 220, 680, alt]]
      : [[W - 220, 220, accent], [220, 680, alt]];
    for (const [cx, cy, col] of anchors) {
      for (let layer = 0; layer < 2; layer++) {
        const u = clamp((beat.dtBeat - layer * 0.06) / 0.38, 0, 1);
        if (u <= 0 || u >= 1) continue;
        const r = lerp(30, high ? 340 : 230, ease.quartOut(u));
        X.beginPath();
        X.arc(cx, cy, r, 0, Math.PI * 2);
        X.strokeStyle = layer === 0 ? col : INK;
        X.lineWidth = lerp(high ? 10 : 6, 1.5, u);
        X.globalAlpha = (1 - u) * (high ? 0.44 : 0.28) * beat.energy;
        X.stroke();
      }
    }
  }

  // Rotating manga cross-stars along outer paper margins (never enters face zone)
  const marginStars = [
    [34, 190, 0], [W - 34, 210, 1], [32, 690, 2], [W - 32, 660, 3],
    [36, 440, 4], [W - 36, 450, 5],
  ];
  for (const [mx, my, i] of marginStars) {
    const sz = (high ? 13 : 9) + beat.kick * 8;
    const rot = t * (i % 2 ? 1.8 : -1.8) + i;
    X.globalAlpha = (high ? 0.62 : 0.36) * beat.energy;
    star(mx, my + Math.sin(t * 3.4 + i) * 10, sz, rot, i % 2 ? ACC : LOVE, null);
  }
  X.restore();
}

// ─────────────────────── 7. Dual-Layer Psychic Embers & Impact Shockwaves (pixelfx inspired) ───────────────────────
// Dual-layer (soft outer halo + crisp manga core) rising warp embers, pure f(t).
export function warpEmbers(t, x, y, w, h, count = 14, seed = 10, color = ACC) {
  const stepT = Math.floor(t * 24) / 24; // 24fps stylized anime cadence
  X.save();
  for (let i = 0; i < count; i++) {
    const h1 = hash(seed + i * 17.3);
    const h2 = hash(seed + i * 31.7 + 5);
    const h3 = hash(seed + i * 53.1 + 9);
    const life = (stepT * (0.34 + h1 * 0.42) + h2) % 1;
    const px = x + h3 * w + Math.sin(life * 7.5 + i * 2.1) * (16 + h1 * 26);
    const py = y + h * (1 - life);
    const alpha = Math.sin(life * Math.PI);
    const r = (4 + h1 * 9) * (0.65 + 0.55 * alpha);
    const isDiamond = i % 3 !== 0;

    // Layer 1: translucent outer aura (light buffer equivalent)
    X.globalAlpha = alpha * 0.34;
    X.fillStyle = color;
    X.beginPath();
    X.arc(px, py, r * 2.1, 0, Math.PI * 2);
    X.fill();

    // Layer 2: crisp manga flame core
    X.globalAlpha = alpha * 0.92;
    if (isDiamond) {
      X.save();
      X.translate(px, py);
      X.rotate(Math.sin(stepT * 4 + i) * 0.35);
      path([[0, -r * 1.45], [r * 0.72, 0], [0, r * 1.15], [-r * 0.72, 0]]);
      X.fillStyle = i % 4 === 0 ? PAPER : color;
      X.fill();
      X.strokeStyle = INK;
      X.lineWidth = 1.6;
      X.stroke();
      X.restore();
    } else {
      star(px, py, r * 1.15, stepT * 2 + i, i % 2 ? PAPER : color, INK);
    }
  }
  X.restore();
}

// Fast-in slow-out broken anime shockwave arcs + sharp speed sparks (no heavy solid circles)
export function shockwave(t, hitTime, cx, cy, { maxR = 260, dur = 0.28, color = ACC, seed = 1, sparks = 14 } = {}) {
  const age = t - hitTime;
  if (age < 0 || age > dur) return;
  const u = clamp(age / dur, 0, 1);
  const k = ease.quartOut(u);
  const fade = 1 - u;

  X.save();
  // 1-2 frame hero flash core
  if (age < 0.05) {
    X.globalAlpha = (1 - age / 0.05) * 0.68;
    X.fillStyle = PAPER;
    X.beginPath();
    X.arc(cx, cy, maxR * 0.22 * (1 + k), 0, Math.PI * 2);
    X.fill();
  }

  // Primary broken anime arc segments (clean ink rim + vivid cyan/pink core)
  const r = lerp(36, maxR, k);
  const segs = 5;
  X.lineCap = 'round';
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + hash(seed + i * 13) * 0.5 + u * 0.35;
    const span = (0.34 + hash(seed + i * 29) * 0.38) * (1 - u * 0.25);
    X.globalAlpha = fade * 0.78;
    X.beginPath();
    X.arc(cx, cy, r, a0, a0 + span);
    X.strokeStyle = INK;
    X.lineWidth = lerp(11, 2, u);
    X.stroke();

    X.globalAlpha = fade * 0.92;
    X.beginPath();
    X.arc(cx, cy, r * 0.96, a0 + 0.03, a0 + span - 0.03);
    X.strokeStyle = color;
    X.lineWidth = lerp(6.5, 1.4, u);
    X.stroke();
  }

  // Secondary delayed wispy inner arc
  const u2 = clamp((age - 0.04) / (dur - 0.04), 0, 1);
  if (u2 > 0 && u2 < 1) {
    const r2 = lerp(26, maxR * 0.78, ease.quartOut(u2));
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI * 2 + 0.6 + hash(seed + i * 41) * 0.5 - u2 * 0.3;
      const span = 0.42 + hash(seed + i * 17) * 0.32;
      X.globalAlpha = (1 - u2) * 0.56;
      X.beginPath();
      X.arc(cx, cy, r2, a0, a0 + span);
      X.strokeStyle = color;
      X.lineWidth = lerp(4.5, 1, u2);
      X.stroke();
    }
  }

  // Radial flying speed sparks (crisp & dynamic)
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + (hash(seed + i * 7) - 0.5) * 0.36;
    const sp = 0.78 + hash(seed + i * 19) * 0.68;
    const r0 = lerp(26, maxR * 0.85 * sp, k);
    const r1 = r0 + lerp(66, 14, u) * sp;
    X.globalAlpha = fade * 0.92;
    X.strokeStyle = i % 3 === 0 ? INK : color;
    X.lineWidth = lerp(5.5, 1.5, u);
    X.beginPath();
    X.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    X.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    X.stroke();
  }
  X.restore();
}

// Mini particle burst (e.g. heart shatter confetti / option confirm burst)
export function microBurst(t, hitTime, cx, cy, { count = 8, maxR = 76, dur = 0.34, color = LOVE, seed = 7, hearts = false } = {}) {
  const age = t - hitTime;
  if (age < 0 || age > dur) return;
  const u = clamp(age / dur, 0, 1);
  const k = ease.quartOut(u);
  const fade = 1 - u;
  X.save();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + hash(seed + i * 11) * 0.5;
    const dist = (0.55 + hash(seed + i * 23) * 0.6) * maxR * k;
    const px = cx + Math.cos(a) * dist;
    const py = cy + Math.sin(a) * dist + u * u * 26;
    const sz = lerp(9, 2.5, u) * (0.7 + hash(seed + i * 3) * 0.5);
    X.globalAlpha = fade;
    if (hearts && i % 2 === 0) {
      heart(px, py, sz * 1.6, color, INK, 1.4);
    } else {
      star(px, py, sz, a + u * 4, i % 3 === 0 ? PAPER : color, INK);
    }
  }
  X.restore();
}

// ─────────────────────── 8. Manga Storyboard Transitions (6 distinct recipes) ───────────────────────
// Ultra-crisp 0.16-0.24s cut-in overlays drawn right after shot entry.
// Never covers reading window or lingers on holds.
export function drawTransition(t, shotStart, kind, seed = 1) {
  if (!kind) return;
  const age = t - shotStart;
  if (age < 0) return;

  if (kind === 'ink_slash') {
    const dur = 0.21;
    if (age > dur) return;
    const u = ease.expoOut(age / dur);
    const x = lerp(-420, W + 420, u);
    const band = lerp(340, 48, u);
    X.save();
    // Trailing cyan energy edge
    X.globalAlpha = (1 - u) * 0.85;
    path([[x - band * 0.65, 0], [x + band * 0.35, 0], [x - band * 0.15, H], [x - band * 1.15, H]]);
    X.fillStyle = ACC;
    X.fill();
    // Main crisp G-pen ink slash
    X.globalAlpha = (1 - u * 0.88);
    path([[x, 0], [x + band, 0], [x + band - 240, H], [x - 240, H]]);
    X.fillStyle = INK;
    X.fill();
    X.restore();
    return;
  }

  if (kind === 'halftone_wave') {
    const dur = 0.24;
    if (age > dur) return;
    const u = ease.quartOut(age / dur);
    const fade = 1 - u;
    X.save();
    X.fillStyle = INK;
    X.globalAlpha = fade * 0.52;
    const cols = 18, rows = 10;
    const cw = W / cols, ch = H / rows;
    X.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const diag = (c / cols + r / rows) * 0.5;
        const local = clamp((diag - (u * 1.35 - 0.35)) * 3.2, 0, 1);
        const rad = local * (1 - u) * 34;
        if (rad > 1.5) {
          const px = (c + 0.5) * cw, py = (r + 0.5) * ch;
          X.moveTo(px + rad, py);
          X.arc(px, py, rad, 0, Math.PI * 2);
        }
      }
    }
    X.fill();
    X.restore();
    return;
  }

  if (kind === 'warp_arc') {
    const dur = 0.22;
    if (age > dur) return;
    const u = ease.expoOut(age / dur);
    const fade = 1 - u;
    X.save();
    X.translate(W / 2, H / 2);
    const a0 = lerp(-2.35, -0.25, u);
    const a1 = a0 + lerp(1.55, 0.28, u);
    const rad = lerp(260, 1220, u);
    X.beginPath();
    X.arc(0, 0, rad, a0, a1);
    X.strokeStyle = INK;
    X.lineWidth = lerp(74, 8, u);
    X.globalAlpha = fade * 0.92;
    X.stroke();
    X.beginPath();
    X.arc(0, 0, rad * 0.97, a0 + 0.04, a1 - 0.04);
    X.strokeStyle = ACC;
    X.lineWidth = lerp(42, 4, u);
    X.globalAlpha = fade;
    X.stroke();
    X.restore();
    return;
  }

  if (kind === 'echo_bars') {
    // Rotating rectangle with delayed echoes (无响应少爷大王666 recipe)
    const dur = 0.22;
    if (age > dur) return;
    X.save();
    const layers = [
      { delay: 0.00, color: INK, alpha: 0.72 },
      { delay: 0.03, color: LOVE, alpha: 0.62 },
      { delay: 0.06, color: ACC, alpha: 0.52 },
    ];
    for (const L of layers) {
      const lu = clamp((age - L.delay) / (dur - 0.05), 0, 1);
      if (lu <= 0 || lu >= 1) continue;
      const k = ease.expoOut(lu);
      X.save();
      X.translate(W * 0.5, H + 120);
      X.rotate(lerp(-1.15, 1.25, k));
      X.globalAlpha = (1 - lu) * L.alpha;
      X.fillStyle = L.color;
      const bw = lerp(280, 44, k);
      X.fillRect(-bw / 2, -1650, bw, 1650);
      X.restore();
    }
    X.restore();
    return;
  }

  if (kind === 'zoom_flash') {
    const dur = 0.18;
    if (age > dur) return;
    const u = ease.quartOut(age / dur);
    const fade = 1 - u;
    X.save();
    // Perimeter speed-burst frame
    X.globalAlpha = fade * 0.78;
    X.strokeStyle = INK;
    X.lineWidth = lerp(28, 2, u);
    X.strokeRect(18, 18, W - 36, H - 36);
    X.strokeStyle = ACC;
    X.lineWidth = lerp(12, 1, u);
    X.strokeRect(28, 28, W - 56, H - 56);
    // Crisp radial edge spikes
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(seed + i) * 0.12;
      const rIn = lerp(340, 820, u) + hash(seed + i * 5) * 140;
      const rOut = 1280;
      X.beginPath();
      X.moveTo(W / 2 + Math.cos(a) * rIn, H / 2 + Math.sin(a) * rIn);
      X.lineTo(W / 2 + Math.cos(a) * rOut, H / 2 + Math.sin(a) * rOut);
      X.strokeStyle = i % 3 === 0 ? ACC : INK;
      X.lineWidth = lerp(8, 1.5, u);
      X.stroke();
    }
    X.restore();
    return;
  }

  if (kind === 'shutter_open') {
    const dur = 0.22;
    if (age > dur) return;
    const u = ease.expoOut(age / dur);
    const h = lerp(H * 0.52, 0, u);
    if (h < 2) return;
    X.save();
    X.fillStyle = INK;
    X.globalAlpha = 1 - u * 0.45;
    X.fillRect(0, 0, W, h);
    X.fillRect(0, H - h, W, h);
    X.fillStyle = LOVE;
    X.fillRect(0, h, W, 6);
    X.fillRect(0, H - h - 6, W, 6);
    X.restore();
  }
}

// ─────────────────────── 9. Dynamic Shout FX Helpers ───────────────────────
// Computes stepped manga boil + elastic pop-in scale for comic SFX text.
export function shoutMotion(t, start, seed = 1) {
  const age = Math.max(0, t - start);
  const k = spring(age, 0.48, 28);
  // Starts punchy (1.30x) and springs into 1.0x with slight overshoot
  const pop = age < 0.34 ? lerp(1.30, 1.0, clamp(k, 0, 1.15)) : 1.0;
  // 10fps stylized hand-drawn boil (animation-craft principle #13: frame-rate layering)
  const step = boil(t, 10);
  const bx = (hash(seed + step * 13.7) - 0.5) * 3.4;
  const by = (hash(seed + step * 29.1) - 0.5) * 3.4;
  const brot = (hash(seed + step * 41.3) - 0.5) * 0.022;
  const ghost = age < 0.08 ? (1 - age / 0.08) : 0;
  return { pop, bx, by, brot, ghost, age };
}

// Draws clean radial impact accents or floating mini hearts around a placed shout label
// (strictly decorative, outside text bbox so it never obscures glyphs or faces).
export function drawShoutAura(box, { color = PAPER, age = 1, t = 0, seed = 1, isLove = false } = {}) {
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const rx = (box.x1 - box.x0) / 2 + 16;
  const ry = (box.y1 - box.y0) / 2 + 12;
  X.save();
  // Short impact spikes in the first 0.22s of shout appearance
  if (age < 0.24) {
    const u = clamp(age / 0.24, 0, 1);
    const fade = 1 - u;
    X.globalAlpha = fade * 0.88;
    X.strokeStyle = isLove ? LOVE : (color === ACC ? ACC : INK);
    X.lineWidth = lerp(5, 1.5, u);
    X.lineCap = 'round';
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.35 + hash(seed + i) * 0.2;
      const sx = cx + Math.cos(a) * rx * lerp(0.95, 1.15, u);
      const sy = cy + Math.sin(a) * ry * lerp(0.95, 1.15, u);
      const ex = cx + Math.cos(a) * (rx + lerp(28, 48, u));
      const ey = cy + Math.sin(a) * (ry + lerp(20, 34, u));
      X.beginPath();
      X.moveTo(sx, sy);
      X.lineTo(ex, ey);
      X.stroke();
    }
  }
  // Subtle orbiting corner sparkles/hearts
  const bob = Math.sin(t * 9 + seed) * 5;
  if (isLove) {
    X.globalAlpha = 0.85;
    heart(box.x1 + 14, box.y0 + 10 + bob, 16, LOVE, INK, 1.8);
    star(box.x0 - 14, box.y1 - 8 - bob * 0.8, 10, t * 2.5 + seed, PAPER, LOVE);
  } else {
    X.globalAlpha = 0.8;
    star(box.x1 + 14, box.y0 + 8 + bob, 11, t * 2.8 + seed, ACC, INK);
  }
  X.restore();
}
