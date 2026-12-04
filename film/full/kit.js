// Use the shared deterministic drawing primitives with the final print directory.
export * from '../kit.js';
import { IMG, W, H, X, cv, TX, cover } from '../kit.js';

export function load(id) {
  if (IMG[id]) return Promise.resolve(IMG[id]);
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => { IMG[id] = image; resolve(image); };
    image.onerror = () => resolve(null);
    image.src = new URL('../img_full/' + id + '.png', import.meta.url).href;
  });
}

export function beginFrame(color) {
  TX.length = 0;
  X.setTransform(1, 0, 0, 1, 0, 0);
  X.globalAlpha = 1;
  X.globalCompositeOperation = 'source-over';
  X.fillStyle = color;
  X.fillRect(0, 0, W, H);
}

export function fillArt(id, x, y, width, height, options) {
  if (IMG[id]) cover(id, x, y, width, height, options);
}

export function containArt(id, centerX, centerY, width, height) {
  const image = IMG[id];
  if (!image) return;
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  X.drawImage(image, centerX - w / 2, centerY - h / 2, w, h);
}

export function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  cv.style.width = (W * scale) + 'px';
  cv.style.height = (H * scale) + 'px';
}
