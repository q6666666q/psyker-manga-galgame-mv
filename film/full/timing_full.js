// Full-film frame clock. Audio events retain their original sample coordinates.
async function readJSON(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error(name + ' returned HTTP ' + response.status);
  return response.json();
}

export const [GRID, SCRIPT] = await Promise.all([
  readJSON('beats_full.json'), readJSON('dialogue_full.json'),
]);
export const { fps: FPS, frames: FRAME_COUNT, duration: DURATION, sample_rate: SAMPLE_RATE } = GRID;
export const frameAt = t => Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(t * FPS)));
export const frameTime = frame => Math.max(0, Math.min(FRAME_COUNT - 1, Math.trunc(frame))) / FPS;
export const at = t => frameTime(frameAt(t));
export const reached = (t, start) => t >= at(start);
export const within = (t, start, end) => reached(t, start) && (end >= DURATION || !reached(t, end));
export const CLAPS = [GRID.claps_chorus1, GRID.claps_chorus2];
export const BEATS = GRID.beats.map(at);
export const BARS = GRID.bars.map(bar => ({ ...bar, frame: frameAt(bar.start) }));

export function freezeTime(t) {
  for (const [start, end] of GRID.visual_freezes) {
    const first = Math.ceil(start * FPS) / FPS;
    if (t >= first && t < at(end)) return first;
  }
  return t;
}

export function stateAt(t) {
  const time = at(t);
  const { affection, colophon, box_damage: damage } = SCRIPT;
  const round = reached(time, affection.revive.start) ? 2 : 1;
  let hearts = reached(time, affection.initial.time) ? affection.initial.value : 0;
  if (round === 2) {
    hearts = affection.revive.times.filter(event => reached(time, event)).length;
  }
  for (const hit of affection.breaks) {
    const sameRound = (hit.time >= affection.revive.start ? 2 : 1) === round;
    if (sameRound && reached(time, hit.time)) hearts = hit.to;
  }
  return {
    time, frame: frameAt(time), round, hearts,
    artTime: freezeTime(time),
    dialogue: SCRIPT.dialogue.find(row => within(time, row.start, row.end)),
    choice: SCRIPT.choices.find(row => within(time, row.start, row.end)),
    box: damage.find(event => within(time, event.start, event.rebuild + .34)),
    ending: SCRIPT.endings.find(event => within(time, event.time, event.end)),
    showHead: reached(time, affection.initial.time) && !SCRIPT.head_hidden.some(([a, b]) => within(time, a, b)),
    hideText: SCRIPT.visual_pauses.some(([a, b]) => within(time, a, b)) &&
      !(within(time, 49.72, 49.999) || within(time, 141.17, 141.66)),
    colophon: within(time, colophon.start, colophon.end),
    black: reached(time, GRID.tail.black_start),
  };
}
