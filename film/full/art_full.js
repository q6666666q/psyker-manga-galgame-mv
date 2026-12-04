import {
  X, W, H, IMG, PAPER, INK, ACC, path, bbox, cover, coverPt, halo, put, frame, load,
} from './kit.js';
export { invertManga, pulse, warpFlame } from '../art.js';

const UNO_LABELS = ['+4', '+2', '⊘', '⇄', '7', '9', '0', '4'];

export function card(x, y, size, rotation, rank = 0, charged = false, { shadow = true, scaleX = 1, scaleY = 1, glow = false } = {}) {
  X.save();
  X.translate(x, y);
  X.rotate(rotation);
  X.scale(scaleX, scaleY);
  const w = size * .66, h = size;
  const r = size * .075;
  // Soft crisp manga drop shadow for depth separation
  if (shadow) {
    X.save();
    X.translate(size * .055, size * .065);
    X.beginPath();
    X.roundRect(-w / 2, -h / 2, w, h, r);
    X.fillStyle = 'rgba(21,18,26,0.34)';
    X.fill();
    X.restore();
  }
  // Optional outer psychic cyan aura for featured / charged cards
  if (glow || charged) {
    X.save();
    X.globalAlpha = glow ? 0.42 : 0.24;
    X.beginPath();
    X.roundRect(-w / 2 - size * .05, -h / 2 - size * .05, w + size * .10, h + size * .10, r * 1.3);
    X.fillStyle = ACC;
    X.fill();
    X.restore();
  }
  // White rounded UNO outer border + crisp ink edge
  X.beginPath();
  X.roundRect(-w / 2, -h / 2, w, h, r);
  X.fillStyle = PAPER;
  X.fill();
  X.strokeStyle = INK;
  X.lineWidth = Math.max(2.2, size * .042);
  X.stroke();
  // Inner solid ink or cyan-charged UNO body
  const pad = size * .07;
  X.beginPath();
  X.roundRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, r * .6);
  X.fillStyle = charged ? ACC : INK;
  X.fill();
  // Iconic tilted white UNO oval in center
  X.save();
  X.rotate(-.42);
  X.beginPath();
  X.ellipse(0, 0, w * .29, h * .38, 0, 0, Math.PI * 2);
  X.fillStyle = PAPER;
  X.fill();
  X.strokeStyle = INK;
  X.lineWidth = Math.max(1.5, size * .026);
  X.stroke();
  X.restore();
  // Bold center UNO symbol + corner mini indices
  const sym = UNO_LABELS[Math.abs(rank) % UNO_LABELS.length];
  X.fillStyle = INK;
  X.textAlign = 'center';
  X.textBaseline = 'middle';
  X.font = `900 ${Math.max(10, Math.round(size * (sym.length > 1 ? .25 : .32)))}px FullDisplay, FullUI, sans-serif`;
  X.fillText(sym, 0, size * .01);
  if (size >= 52) {
    const cornerSize = Math.max(8, Math.round(size * .125));
    X.fillStyle = charged ? INK : PAPER;
    X.font = `900 ${cornerSize}px FullDisplay, FullUI, sans-serif`;
    X.fillText(sym, -w * .27, -h * .34);
    X.fillText(sym, w * .27, h * .35);
  }
  X.restore();
}

const response = await fetch(new URL('../../docs/FULL_ART_LIST.json', import.meta.url));
if (!response.ok) throw new Error('FULL_ART_LIST.json: HTTP ' + response.status);
export const ORIGINALS = await response.json();
export const HOLD_IDS = ['p_eyes_hold', 'f_b2_eyes_crazy_hold'];
const manifest = new Map(ORIGINALS.map(art => [art.id, art]));
if (ORIGINALS.length !== 50 || manifest.size !== 50 ||
    ORIGINALS.filter(art => art.mode === 'full').length !== 38 ||
    ORIGINALS.filter(art => art.bleed_bottom).length !== 4) {
  throw new Error('Expected 50 unique originals, 38 full plates and 4 bottom-bleed poses');
}
for (const id of HOLD_IDS) manifest.set(id, { id, mode: 'full' });
export const ART_IDS = [...manifest.keys()];

// Normalized eye-to-mouth bounds measured on img_full, including the frozen variants.
// The sole faceless plate is a close-up of a hand holding a burning card.
export const LANDMARKS = {
  ref_char: [.42,.15,.63,.34], p_pov: [.52,.11,.68,.33],
  p_slam: [.42,.07,.61,.22], p_eyes: [.22,.35,.76,.91],
  p_eyes_hold: [.22,.35,.76,.91], p_zako: [.28,.21,.69,.53],
  p_chibi: [.32,.16,.66,.37], f_intro_cover: [.23,.10,.39,.32],
  k_chibi_uno: [.40,.19,.64,.42], f_intro_shuffle: [.38,.07,.62,.33],
  f_intro_table: [.41,.08,.65,.33], f_v1_hand_flood: [.44,.07,.68,.33],
  f_v1_smug_chin: [.43,.18,.68,.45], f_v1_point_laugh: [.40,.13,.64,.38],
  k_v1_cheer: [.33,.14,.65,.39], f_v1_cards_tower: [.10,.25,.43,.44],
  f_v1_coward_loom: [.38,.11,.60,.36], k_chibi_mock: [.34,.14,.63,.31],
  f_b1_shhh: [.27,.17,.65,.50], f_b1_grid_wink: [.36,.18,.65,.53],
  f_b1_grid_cardburn: null, f_b1_grid_lean: [.35,.14,.61,.48],
  f_b1_grid_smirk_side: [.30,.13,.50,.44], f_b1_grid_fan: [.33,.12,.67,.40],
  f_b1_grid_chin_up: [.39,.12,.60,.40], f_b1_dynamite: [.44,.06,.60,.24],
  f_c1_reload_hand: [.35,.09,.56,.32], f_c1_card_float: [.47,.05,.66,.29],
  f_c1_kicking_legs: [.20,.06,.40,.29], f_c1_card_tower_build: [.52,.14,.77,.36],
  f_c1_side_glimpse: [.63,.14,.82,.40], f_c1_sweat_freeze: [.45,.07,.62,.28],
  f_a3_impatient_tap: [.41,.16,.69,.48], f_a3_tsk_glare: [.24,.28,.72,.66],
  k_a3_zako_lean: [.36,.12,.65,.43], f_a3_zako_zoom: [.29,.18,.68,.52],
  k_chibi_zako_spin: [.26,.18,.61,.42], f_a3_whisper_bet: [.30,.17,.63,.49],
  f_a3_loser_verdict: [.41,.18,.55,.39], f_b2_burn_ace: [.29,.12,.53,.40],
  k_b2_card_storm: [.43,.09,.65,.27], f_b2_eyes_crazy: [.17,.24,.66,.83],
  f_b2_eyes_crazy_hold: [.17,.24,.66,.83], f_b2_final_bow: [.36,.08,.51,.29],
  f_b2_throne_boom: [.40,.12,.60,.36], k_chibi_dynamite: [.38,.12,.66,.37],
  f_d1_last_card_still: [.19,.13,.39,.43], f_d1_surrender_lean: [.29,.24,.62,.61],
  f_b3_drop_it_1: [.41,.17,.65,.43], f_b3_drop_it_2: [.20,.17,.48,.43],
  f_b3_defeat_spread: [.42,.08,.59,.29], k_end_chibi_victory: [.33,.14,.59,.35],
};
const rims = new Map();
export const FACE_BOXES = [];
export const DRAWN = [];
export const BLEEDS = [];

export async function loadFullArt() {
  const loaded = await Promise.all(ART_IDS.map(load));
  for (const [index, image] of loaded.entries()) {
    const id = ART_IDS[index];
    if (!image) throw new Error('Missing print: ' + id);
    if (!(id in LANDMARKS)) throw new Error('Missing landmarks: ' + id);
    if (manifest.get(id).mode === 'key') rims.set(id, halo(image, 12));
  }
  return { loaded: loaded.length, outlines: rims.size, originals: ORIGINALS.length };
}

export function resetArt() {
  FACE_BOXES.length = 0;
  DRAWN.length = 0;
  BLEEDS.length = 0;
}

export function quad(x, y, w, h, skew = 24) {
  return [[x + Math.max(0, skew), y], [x+w+Math.min(0, skew), y+9],
    [x+w-Math.max(0, skew), y+h], [x-Math.min(0, skew), y+h-5]];
}

const viewport = [[0,0], [W,0], [W,H], [0,H]];
const mapPoints = points => {
  const m = X.getTransform();
  return points.map(([x,y]) => [m.a*x + m.c*y + m.e, m.b*x + m.d*y + m.f]);
};
const cross = ([ax,ay], [bx,by], [x,y]) => (bx-ax)*(y-ay)-(by-ay)*(x-ax);

// All clipping shapes in the layouts are clockwise convex quadrilaterals.
function clipPolygon(subject, clip) {
  for (let i = 0; i < clip.length && subject.length; i++) {
    const a = clip[i], b = clip[(i+1) % clip.length];
    const input = subject;
    subject = [];
    let previous = input[input.length - 1];
    let dp = cross(a, b, previous);
    for (const point of input) {
      const d = cross(a, b, point);
      if ((dp < 0) !== (d < 0)) {
        const q = dp / (dp - d);
        subject.push([previous[0] + q*(point[0]-previous[0]), previous[1] + q*(point[1]-previous[1])]);
      }
      if (d >= 0) subject.push(point);
      previous = point;
      dp = d;
    }
  }
  return subject;
}

function addFace(id, x0, y0, x1, y1, clip) {
  let polygon = mapPoints([[x0,y0], [x1,y0], [x1,y1], [x0,y1]]);
  if (clip) polygon = clipPolygon(polygon, clip);
  polygon = clipPolygon(polygon, viewport);
  if (polygon.length < 3) return;
  const [left, top, right, bottom] = bbox(polygon);
  if (right > left && bottom > top) FACE_BOXES.push({ name: id, x0: left, y0: top, x1: right, y1: bottom });
}

export function fillArt(id, points, options = {}) {
  if (manifest.get(id)?.mode !== 'full') throw new Error('Full plate required: ' + id);
  const clip = mapPoints(points);
  if (!clipPolygon(clip, viewport).length) return;
  const [x0,y0,x1,y1] = bbox(points);
  const w = x1-x0, h = y1-y0;
  X.save();
  path(points);
  X.clip();
  cover(id, x0, y0, w, h, options);
  if (options.enterFlash > 0) {
    X.globalAlpha = options.enterFlash * 0.28;
    X.fillStyle = options.flashColor || PAPER;
    X.fillRect(x0, y0, w, h);
  }
  X.restore();
  const land = LANDMARKS[id];
  if (land) {
    const a = coverPt(id, x0,y0,w,h,options,land[0],land[1]);
    const b = coverPt(id, x0,y0,w,h,options,land[2],land[3]);
    addFace(id, ...a, ...b, clip);
  }
  DRAWN.push(id);
  frame(points);
  if (options.enterFlash > 0.15) {
    X.save();
    X.globalAlpha = options.enterFlash * 0.82;
    frame(points, 4, options.flashColor || ACC);
    X.restore();
  }
}

export function fullPose(id, x, y, height, { clip, rotation = 0, outline = true, sx = 1, sy = 1, ghost = 0, ghostDx = -18, ghostDy = 10 } = {}) {
  const art = manifest.get(id);
  const sprite = IMG[id];
  if (art?.mode !== 'key') throw new Error('Key pose required: ' + id);
  const bleed = art.bleed_bottom;
  const mask = clip ? mapPoints(clip) : null;
  if (bleed) {
    if (!clip || rotation) throw new Error(id + ' must be clipped flush to the panel floor');
    const floor = Math.max(...clip.map(point => point[1]));
    y = floor + 14;
    BLEEDS.push({ id, edge: y, floor });
  }
  const src = outline ? rims.get(id) : sprite;
  const anchor = bleed ? 1 : .5;
  const width = height * sprite.width / sprite.height;

  X.save();
  if (clip) {
    path(clip);
    X.clip();
  }
  // 1-2 frame stylized speed afterimage during rapid snaps (animation-craft #7)
  if (ghost > 0.02) {
    X.save();
    X.globalAlpha = ghost * 0.45;
    X.translate(x + ghostDx, y + ghostDy);
    X.rotate(rotation);
    X.scale(sx, sy);
    put(src, .5, anchor, 0, 0, height, 0);
    X.restore();
  }
  // Contact-pivot squash & stretch around (x, y)
  X.translate(x, y);
  X.rotate(rotation);
  X.scale(sx, sy);
  put(src, .5, anchor, 0, 0, height, 0);
  const [u0,v0,u1,v1] = LANDMARKS[id];
  addFace(id, (u0-.5)*width, (v0-anchor)*height, (u1-.5)*width, (v1-anchor)*height, mask);
  X.restore();
  DRAWN.push(id);
}

export function tonePanel(points, color = PAPER, seed = 1) {
  const [x0,y0,x1,y1] = bbox(points);
  X.save();
  path(points);
  X.clip();
  X.fillStyle = color;
  X.fillRect(x0,y0,x1-x0,y1-y0);
  X.fillStyle = INK;
  X.globalAlpha = .16;
  X.beginPath();
  for (let y = y0+8, row = 0; y < y1; y += 14, row++) {
    for (let x = x0+(row % 2)*7; x < x1; x += 14) {
      const radius = 1.15 + (1+Math.sin(x*.009+y*.011+seed))*.7;
      X.moveTo(x+radius,y);
      X.arc(x,y,radius,0,Math.PI*2);
    }
  }
  X.fill();
  X.restore();
  frame(points);
}

export function bolt(x0,y0,x1,y1,time,seed) {
  const phase = Math.floor(time*18);
  const points = [[x0,y0]];
  for (let i=1;i<9;i++) {
    const q=i/9;
    points.push([x0+(x1-x0)*q + Math.sin(i*13.7+phase+seed)*35, y0+(y1-y0)*q]);
  }
  points.push([x1,y1]);
  X.save();
  X.beginPath();
  for (const [i,[x,y]] of points.entries()) i ? X.lineTo(x,y) : X.moveTo(x,y);
  X.lineJoin = 'bevel';
  for (const [width,color] of [[23,INK],[14,ACC],[3,PAPER]]) {
    X.lineWidth = width;
    X.strokeStyle = color;
    X.stroke();
  }
  X.restore();
}
