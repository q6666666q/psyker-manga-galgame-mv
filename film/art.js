import { X, IMG, W, H, PAPER, INK, ACC, path, screenBox, cover, coverPt, put, boil, rng, star } from './kit.js';

// Eye-to-mouth landmarks measured on the generated drawings, after the crops in prepare.py.
const LANDMARKS = {
  ref_char: [.423, .150, .633, .337],
  p_pov: [.525, .137, .653, .326],
  p_slam: [.426, .085, .611, .202],
  p_eyes: [.226, .357, .759, .910],
  p_eyes_hold: [.226, .357, .759, .910],
  p_zako: [.309, .220, .667, .505],
  p_chibi: [.338, .136, .635, .363],
  chibi_small: [.255, .174, .710, .496],
  slam_face: [.255, .230, .665, .624],
  zako_face: [.249, .311, .706, .794],
  eyes_small: [.205, .321, .776, 1],
};

export const FACE_BOXES = [];
export const HEART_MARKS = [];

function face(name, x0, y0, x1, y1) {
  if (x1 - x0 < 8 || y1 - y0 < 8) return;
  FACE_BOXES.push({ name, ...screenBox(x0, y0, x1, y1) });
}

export function fillArt(name, x, y, w, h, options = {}) {
  X.save();
  X.beginPath();
  X.rect(x, y, w, h);
  X.clip();
  cover(name, x, y, w, h, options);
  X.restore();
  const points = LANDMARKS[name];
  if (!points || options.face === false) return;
  const [u0, v0, u1, v1] = points;
  const a = coverPt(name, x, y, w, h, options, u0, v0);
  const b = coverPt(name, x, y, w, h, options, u1, v1);
  face(name, Math.max(x, a[0]), Math.max(y, a[1]), Math.min(x + w, b[0]), Math.min(y + h, b[1]));
}

export function pose(name, x, y, height, { u = .5, v = .5, rot = 0, rim, showFace = true } = {}) {
  put(rim || name, u, v, x, y, height, rot);
  const im = IMG[name];
  const width = height * im.width / im.height;
  const land = LANDMARKS[name];
  if (land && showFace) {
    X.save();
    X.translate(x, y);
    X.rotate(rot);
    const [x0, y0, x1, y1] = land;
    face(name, (x0 - u) * width, (y0 - v) * height, (x1 - u) * width, (y1 - v) * height);
    X.restore();
  }
  return (a, b) => {
    const dx = (a - u) * width, dy = (b - v) * height;
    return [x + dx * Math.cos(rot) - dy * Math.sin(rot), y + dx * Math.sin(rot) + dy * Math.cos(rot)];
  };
}

export function box(x, y, w, h, skew = 0) {
  return [[x + Math.max(0, skew), y], [x + w, y + Math.abs(skew) * .20],
    [x + w - Math.abs(skew), y + h], [x, y + h - Math.abs(skew) * .17]];
}

export function card(x, y, size, rotation, rank = 0, charged = false) {
  X.save();
  X.translate(x, y);
  X.rotate(rotation);
  const w = size * .65, h = size;
  X.beginPath();
  X.roundRect(-w / 2, -h / 2, w, h, size * .045);
  X.fillStyle = PAPER;
  X.fill();
  X.strokeStyle = INK;
  X.lineWidth = Math.max(2, size * .044);
  X.stroke();
  X.strokeStyle = charged ? ACC : INK;
  X.lineWidth = Math.max(1.5, size * .018);
  X.strokeRect(-w / 2 + size * .09, -h / 2 + size * .086, w - size * .18, h - size * .17);
  star(0, 0, size * .176, Math.PI / 4, charged ? ACC : INK, null);
  for (const [sx, sy] of [[-1, -1], [1, 1]]) {
    for (let i = 0; i <= rank % 3; i++) {
      X.fillStyle = INK;
      X.fillRect(sx * w * .28 - 2, sy * (h * .35 - i * size * .065), 4, 4);
    }
  }
  X.restore();
}

export function warpFlame(x, y, size, time, seed, direction = 1) {
  const random = rng(seed + 79 * boil(time));
  X.save();
  X.translate(x, y);
  X.scale(direction, 1);
  X.rotate((random() - .5) * .35);
  const a = .34 + random() * .16, b = .36 + random() * .28;
  X.beginPath();
  X.moveTo(-.34 * size, .17 * size);
  X.bezierCurveTo(-.67 * size, -.12 * size, -.25 * size, -.34 * size, -.42 * size, -.61 * size);
  X.quadraticCurveTo(-.09 * size, -.44 * size, -.12 * size, -.19 * size);
  X.bezierCurveTo(.25 * size, -.36 * size, -.16 * size, -.68 * size, a * size, -size);
  X.bezierCurveTo(.20 * size, -.68 * size, .75 * size, -.53 * size, .39 * size, -.18 * size);
  X.quadraticCurveTo(.62 * size, -.15 * size, b * size, -.37 * size);
  X.bezierCurveTo(.78 * size, -.06 * size, .36 * size, .22 * size, -.34 * size, .17 * size);
  X.closePath();
  X.fillStyle = ACC;
  X.strokeStyle = INK;
  X.lineWidth = Math.max(2.8, size * .065);
  X.lineJoin = 'round';
  X.fill();
  X.stroke();
  X.restore();
}

export function lightning(origin, target, time, strength) {
  const rand = rng(8640 + boil(time) * 31);
  const [x, y] = origin;
  const nodes = [origin, [x + 91, y + 24], [x + 65, y + 67], [x + 143, y + 93],
    [x + 108, y + 142], [x + 130, y + 170], [x + 59, 759], target];
  for (let i = 1; i < nodes.length - 1; i++) {
    nodes[i][0] += (rand() - .5) * 28;
    nodes[i][1] += (rand() - .5) * 19;
  }
  X.save();
  for (const [width, color] of [[24 + 17 * strength, INK], [13 + 16 * strength, ACC]]) {
    X.beginPath();
    nodes.forEach(([px, py], i) => i ? X.lineTo(px, py) : X.moveTo(px, py));
    X.lineWidth = width;
    X.strokeStyle = color;
    X.lineJoin = 'miter';
    X.miterLimit = 3.5;
    X.stroke();
  }
  for (const n of [2, 4]) {
    const [cx, cy] = nodes[n];
    path([[cx, cy], [cx + 59, cy - 20], [cx + 55, cy - 46], [cx + 118, cy - 62],
      [cx + 80, cy - 38], [cx + 76, cy - 13]]);
    X.fillStyle = ACC;
    X.fill();
    X.strokeStyle = INK;
    X.lineWidth = 3.6;
    X.stroke();
  }
  X.restore();
}

export function invertManga() {
  const frame = X.getImageData(0, 0, W, H);
  const data = frame.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1];
    // Project the pixel onto the paper/ink line and leave the cyan component in place.
    const warp = Math.max(0, Math.min(1, (g - r + 1) / 178));
    const inkPart = Math.max(0, Math.min(1 - warp, (r - 21 - 10 * warp) / 222));
    const paperPart = 1 - warp - inkPart;
    data[i] = paperPart * 243 + inkPart * 21 + warp * 31;
    data[i + 1] = paperPart * 238 + inkPart * 18 + warp * 209;
    data[i + 2] = paperPart * 230 + inkPart * 26 + warp * 230;
  }
  X.putImageData(frame, 0, 0);
}

export function pulse(t, at, decay = .13) {
  return t < at ? 0 : Math.exp(-(t - at) / decay);
}
