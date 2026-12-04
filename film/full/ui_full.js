import {
  W, X, TX, PAPER, INK, ACC, LOVE, BLUSH, clamp, lerp, eo, hash, heart, heartPath, path, reg, screenBox, star,
} from './kit.js';
import { SCRIPT, at, reached, stateAt, within } from './timing_full.js';
import { spring, ring, ease, beatState, microBurst } from './motion_fx.js';

export const BOX = { x: 124, y: 834, w: 1672, h: 198 };
export const BOX_STRIKE = [930, BOX.y];
const BODY = 'FullUI, "Microsoft YaHei", sans-serif';
const DISPLAY = 'FullDisplay, FullUI, "Yu Gothic", sans-serif';
const HEART_X = 1558;
const HEART_Y = 73;
const HEART_STEP = 53;

function roundRect(x, y, w, h, radius, fill, stroke, weight = 4) {
  X.beginPath();
  X.roundRect(x, y, w, h, radius);
  if (fill) {
    X.fillStyle = fill;
    X.fill();
  }
  if (stroke) {
    X.strokeStyle = stroke;
    X.lineWidth = weight;
    X.stroke();
  }
}

export function prepareLabel(copy, size, options = {}) {
  const font = (options.weight || 700) + ' ' + size + 'px ' + (options.font || BODY);
  X.font = font;
  const runs = copy.split('♡');
  const heartWidth = size * .94;
  const width = runs.reduce((sum, run, i) => sum + X.measureText(run).width + (i ? heartWidth : 0), 0);
  return { font, runs, width, heartWidth, size };
}

export function labelBounds(layout, x, y, { align = 'left', outline = 0 } = {}) {
  const { size, width } = layout;
  if (align === 'center') x -= width / 2;
  return screenBox(x-outline/2-2, y-size-outline/2, x+width+outline/2+2, y+size*.23+outline/2);
}

export function label(id, copy, x, y, size, options = {}) {
  const { color = INK, align = 'left', track = true, outline = 0, pass = false } = options;
  const layout = prepareLabel(copy, size, options);
  const left = align === 'center' ? x - layout.width/2 : x;
  X.textAlign = 'left';
  X.textBaseline = 'alphabetic';
  X.lineJoin = 'round';
  X.strokeStyle = options.stroke || INK;
  X.lineWidth = outline;
  let cursor = left;
  let top = 0;
  let bottom = 0;
  let minX = left;
  let maxX = left;
  for (const [index, run] of layout.runs.entries()) {
    if (index) {
      const heartSize = size * .74;
      const center = cursor + layout.heartWidth / 2;
      heart(center, y - size*.30, heartSize, PAPER, LOVE, size*.088);
      minX = Math.min(minX, center-heartSize*.56);
      maxX = Math.max(maxX, center+heartSize*.56);
      top = Math.max(top, size*.30+heartSize*.46);
      bottom = Math.max(bottom, heartSize*.50-size*.30);
      cursor += layout.heartWidth;
      X.strokeStyle = options.stroke || INK;
      X.lineWidth = outline;
    }
    if (!run) continue;
    const measure = X.measureText(run);
    minX = Math.min(minX, cursor-measure.actualBoundingBoxLeft);
    maxX = Math.max(maxX, cursor+measure.actualBoundingBoxRight);
    top = Math.max(top, measure.actualBoundingBoxAscent);
    bottom = Math.max(bottom, measure.actualBoundingBoxDescent);
    if (outline) X.strokeText(run,cursor,y);
    X.fillStyle = color;
    X.fillText(run,cursor,y);
    cursor += measure.width;
  }
  if (track && copy) {
    const padding = outline / 2;
    reg(id, copy, minX-padding, y-top-padding, maxX+padding, y+bottom+padding);
    if (pass) TX.at(-1).pass = true;
  }
}

function dotPatch(x, y, dx, dy) {
  X.fillStyle = LOVE;
  X.beginPath();
  for (let row=0;row<4;row++) {
    for (let col=0;col<4-row;col++) {
      const px=x+dx*(col+row*.47)*8;
      const py=y+dy*row*8;
      X.moveTo(px+1.9,py);
      X.arc(px,py,1.9,0,Math.PI*2);
    }
  }
  X.fill();
}

function dialogueShell(row, track, nameLag = 0) {
  const { x,y,w,h } = BOX;
  roundRect(x+8,y+9,w,h,22,INK);
  roundRect(x,y,w,h,22,BLUSH,INK,5);
  roundRect(x+10,y+10,w-20,h-20,15,null,LOVE,3);
  for (const dx of [-1,1]) for (const dy of [-1,1]) {
    dotPatch(x+(dx === 1 ? 25 : w-25), y+(dy === 1 ? 25 : h-25), dx,dy);
  }
  if (row.kind === 'dialogue' || row.kind === 'glitch') {
    X.save();
    X.translate(x+34,y-48+nameLag*5);
    X.rotate(-Math.PI/45+nameLag*0.032);
    roundRect(6,7,215,61,13,INK);
    roundRect(0,0,215,61,13,LOVE,INK,4);
    heart(31,31,23,PAPER,INK,2.3);
    if (track) label('speaker',SCRIPT.speaker,123,43,37,{ color:PAPER,align:'center',outline:4 });
    X.restore();
  }
}

function dialogue(row, time, staticMode = false) {
  const { x,y,w } = BOX;
  const age = Math.max(0, time - at(row.start));
  const popDy = staticMode ? 0 : (1 - clamp(spring(age, 0.56, 30), 0, 1.1)) * 9;
  const nameLag = staticMode ? 0 : ring(age - 0.04, 11, 26);
  X.save();
  X.translate(0, popDy);
  dialogueShell(row, true, nameLag);
  const chars = [...row.text];
  const rate = chars.length / Math.max(1/30, row.end-row.start-1/30);
  const cps = Math.max(SCRIPT.type_cps, rate);
  const shown = chars.slice(0, Math.max(1,1+Math.floor((time-at(row.start))*cps+1e-6))).join('');
  let size = row.kind === 'system' ? 43 : 49;
  const fullWidth = prepareLabel(row.text,size).width;
  size = Math.min(size, size*(w-150)/fullWidth);
  const jitter = row.kind === 'glitch' ? (hash(Math.round(time*30))-.5)*8 : 0;
  const baseline = y + 117;
  label(row.id,shown,x+65+jitter,baseline,size,{ track:false });
  TX.push({ id:row.id, text:row.text, ...labelBounds(prepareLabel(row.text,size), x+65+jitter,baseline) });
  if (shown === row.text) {
    const cx = x+w-54;
    const bob = staticMode ? 0 : Math.sin(time * 11) * 5;
    const cy = y+151 + bob;
    path([[cx-13,cy-7],[cx+13,cy-7],[cx,cy+11]]);
    X.fillStyle = LOVE;
    X.fill();
  }
  X.restore();
}

function head(view) {
  if (!view.showHead) return;
  const { time, artTime, round, hearts } = view;
  const animT = view.still ? view.start : artTime;
  const beat = beatState(animT);
  const slide = 1-eo(clamp((time-at(5))/.20,0,1));
  const { breaks,revive,bubble } = SCRIPT.affection;
  // Subtle micro-shake on the affection pill when a heart breaks
  let shakeX = 0, shakeY = 0;
  for (const hit of breaks) {
    const dt = animT - at(hit.time);
    if (dt >= 0 && dt < 0.32) {
      shakeX += ring(dt, 14, 65) * 9;
      shakeY += ring(dt, 16, 48) * 5;
    }
  }
  X.save();
  X.translate(0,-slide*18);
  X.globalAlpha = 1-slide*.62;
  roundRect(68,42,406,55,11,INK);
  roundRect(74,49,7,41,3,beat.kick > 0.45 ? ACC : LOVE);
  label('round_'+round,SCRIPT.strings.rounds[round-1],96,79,25,{ color:PAPER,font:DISPLAY,weight:400 });
  X.save();
  X.translate(shakeX, shakeY);
  roundRect(1388,41,452,65,19,BLUSH,INK,4);
  roundRect(1395,48,438,51,13,null,LOVE,2);
  label('affection',SCRIPT.strings.affection,1410,83,27);
  for (let i=0;i<5;i++) {
    const dt = animT-at(revive.times[i]);
    const pop = round === 2 && dt >= 0 && dt < .32 && i < hearts;
    const pulseBeat = (i < hearts && !view.frozen && !view.still) ? beat.kick * 4.5 : 0;
    const size = (pop ? 37+13*Math.sin(Math.PI*dt/.32) : 37) + pulseBeat;
    const hx = HEART_X+i*HEART_STEP;
    if (pop) {
      const u = clamp(dt / .32, 0, 1);
      X.save();
      X.globalAlpha = (1 - u) * 0.78;
      X.beginPath();
      X.arc(hx, HEART_Y, 16 + u * 26, 0, Math.PI * 2);
      X.strokeStyle = ACC;
      X.lineWidth = 4 * (1 - u) + 1;
      X.stroke();
      X.restore();
    }
    heart(hx,HEART_Y,size,i<hearts?LOVE:PAPER,INK,2.5);
  }
  for (const hit of breaks) {
    const dt = animT-at(hit.time);
    if (dt<0 || dt>=.45) continue;
    const x=HEART_X+hit.to*HEART_STEP;
    microBurst(animT, at(hit.time), x, HEART_Y, { count: 7, maxR: 62, dur: 0.36, color: LOVE, seed: 30 + hit.to, hearts: true });
    X.save();
    X.globalAlpha=1-dt/.45;
    for (const side of [-1,1]) {
      X.save();
      X.translate(x+side*(3+dt*70),HEART_Y+dt*dt*135);
      X.rotate(side*dt*2.8);
      const split=[[0,-22],[side*26,-22],[side*26,25],[0,25],
        [side*4,7],[side*-3,-2],[side*4,-10]];
      path(split);
      X.clip();
      heart(0,0,37,LOVE,INK,2);
      X.stroke();
      X.restore();
    }
    X.restore();
  }
  X.restore();
  if (within(time,bubble.start,bubble.end)) {
    const y=131+4*Math.sin((animT-at(bubble.start))*6);
    if (reached(time,bubble.pop)) {
      X.strokeStyle=LOVE;
      X.lineWidth=4;
      X.beginPath();
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        X.moveTo(1769+Math.cos(a)*31,y+Math.sin(a)*22);
        X.lineTo(1769+Math.cos(a)*63,y+Math.sin(a)*36);
      }
      X.stroke();
    } else {
      X.globalAlpha=.89;
      roundRect(1698,y-18,142,45,22,BLUSH,LOVE,3);
      label('bubble',SCRIPT.strings.bubble,1769,y+14,25,{align:'center',color:INK});
    }
  }
  X.restore();
}

const CRACKS = [
  [[930,834],[948,878],[926,887],[965,950],[957,1004],[987,1031]],
  [[965,950],[1010,928],[1061,958],[1110,937],[1144,967]],
  [[926,887],[898,896],[820,956],[794,981],[751,987]],
];
function cracks(second) {
  X.save();
  X.lineJoin='bevel';
  for (const points of CRACKS.slice(0,second?3:1)) {
    X.beginPath();
    points.forEach(([x,y],i) => i ? X.lineTo(x,y) : X.moveTo(x,y));
    for (const [lineWidth,color] of [[10,INK],[4,ACC],[1,PAPER]]) {
      X.lineWidth=lineWidth;
      X.strokeStyle=color;
      X.stroke();
    }
  }
  X.restore();
}

function fractureGrid(count) {
  const {x,y,w,h}=BOX;
  const cols=count/2;
  const first=x-9, last=x+w+14;
  const chain=(line,seed)=>Array.from({length:cols+1},(_,i)=>[
    i===0?first:i===cols?last:first+(last-first)*i/cols+(hash(seed+i)-.5)*92,
    line+(seed===20?(hash(seed+i*2)-.5)*80:0),
  ]);
  const edges=[chain(y-66,10),chain(y+86,20),chain(y+h+16,30)];
  return edges.slice(0,2).flatMap((line,j)=>line.slice(0,-1).map((point,i)=>
    [point,line[i+1],edges[j+1][i+1],edges[j+1][i]]));
}
const SHARDS=Object.fromEntries([8,10].map(count=>[count,fractureGrid(count)]));

function pieces(row, amount, count, rebuilding) {
  if (!row) return;
  const progress=eo(clamp(amount,0,1));
  const travel=rebuilding?1-progress:progress;
  for (const [i,points] of SHARDS[count].entries()) {
    const cx=points.reduce((sum,p)=>sum+p[0],0)/4;
    const cy=points.reduce((sum,p)=>sum+p[1],0)/4;
    X.save();
    X.globalAlpha=rebuilding?.35+.65*progress:1-progress*.78;
    const gravity=travel*travel*253-109*Math.sin(Math.PI*travel);
    X.translate((cx-W/2)*.32*travel,gravity+travel*(-33+hash(i+1)*75));
    X.translate(cx,cy);
    X.rotate((hash(i+61)-.5)*travel*1.28);
    X.translate(-cx,-cy);
    path(points);
    X.clip();
    dialogueShell(row,false);
    if (!rebuilding) cracks(true);
    X.restore();
  }
}

function boxLayer(view) {
  const { box,time }=view;
  if (box && reached(time,box.shatter)) {
    const age=time-at(box.shatter);
    if (reached(time,box.rebuild)) {
      const progress=(time-at(box.rebuild))/.34;
      if (progress<.52) pieces(view.dialogue,progress*1.7,box.pieces,true);
      if (progress>=.52 && view.dialogue) dialogue(view.dialogue,view.artTime);
    } else if (age<.48) {
      pieces(stateAt(at(box.shatter)-1/30).dialogue,age/.48,box.pieces,false);
    } else if (view.dialogue) {
      roundRect(139,907,855,83,19,PAPER,INK,4);
      label(view.dialogue.id,view.dialogue.text,173,961,35);
    }
    return;
  }
  if (!view.dialogue || view.hideText || view.panelThought) return;
  X.save();
  if (within(time,5.4,5.59)) X.translate(0,14*(1-eo(clamp((time-at(5.4))/.19,0,1))));
  dialogue(view.dialogue,view.artTime, Boolean(view.frozen || view.still));
  if (box) cracks(reached(time,box.crack2));
  X.restore();
}

function choice(menu,time) {
  let highlight=0, switchTime=at(menu.start);
  for (const [point,index] of menu.cursor) {
    if (reached(time,point)) { highlight=index; switchTime=at(point); }
  }
  const locked=reached(time,menu.confirm);
  const x=124,w=685,h=65,y=768-menu.options.length*h;
  menu.options.forEach((copy,i)=>{
    const selected=i===(locked?menu.selected:highlight);
    const rowY=y+i*h;
    const itemAge = time - at(menu.start) - i * 0.045;
    const kIn = clamp(spring(itemAge, 0.62, 28), 0, 1.08);
    const slideX = (1 - kIn) * -42;
    const selAge = Math.max(0, time - switchTime);
    const selBump = selected ? (1 + ring(selAge, 13, 30) * 0.035) : 1;
    const confirmFlash=selected && locked && Math.floor((time-at(menu.confirm))*20)<4 &&
      Math.floor((time-at(menu.confirm))*20)%2===0;
    X.save();
    X.globalAlpha = clamp(kIn * 1.5, 0, 1);
    X.translate(x + w/2 + slideX + (selected ? 8 : 0), rowY + (h-8)/2);
    X.scale(selBump, selBump);
    X.translate(-(x + w/2), -(rowY + (h-8)/2));
    roundRect(x+5,rowY+6,w,h-8,29,INK);
    roundRect(x,rowY,w,h-8,29,confirmFlash?PAPER:selected?LOVE:BLUSH,INK,selected?4:3);
    if (selected) {
      // Sweeping glossy sheen across the active option pill
      const sheenU = clamp(selAge / 0.28, 0, 1);
      if (sheenU < 1) {
        X.save();
        X.beginPath();
        X.roundRect(x, rowY, w, h-8, 29);
        X.clip();
        const sx = x - 80 + sheenU * (w + 180);
        X.fillStyle = 'rgba(255,255,255,0.48)';
        path([[sx, rowY], [sx+54, rowY], [sx+22, rowY+h], [sx-32, rowY+h]]);
        X.fill();
        X.restore();
      }
      heart(x+34,rowY+28,24 + Math.sin(time*12)*2,PAPER,INK,2.6);
    }
    label(menu.id+'_'+i,(i+1)+'. '+copy,x+63,rowY+38,31);
    X.restore();
    if (selected && locked) {
      microBurst(time, at(menu.confirm), x+34, rowY+28, { count: 8, maxR: 68, dur: 0.30, color: ACC, seed: 80+i, hearts: true });
    }
  });
}

function retry(time,colophon=false) {
  const y=colophon?977:731;
  const blink=colophon
    ? [SCRIPT.colophon.retry_time,SCRIPT.colophon.retry_flash].some(point=>within(time,point,point+.28))
    : Math.floor(time*4)%2===0;
  const pulse = 1 + (blink ? 0.032 : 0.012 * Math.sin(time * 7));
  X.save();
  X.translate(960, y);
  X.scale(pulse, pulse);
  X.translate(-960, -y);
  roundRect(753,y-31,414,63,31,blink?LOVE:BLUSH,LOVE,4);
  label(colophon?'retry_final':'retry_first',SCRIPT.strings.retry,960,y+11,30,{align:'center'});
  if (blink) heart(1120,y,19,PAPER,INK,2);
  X.restore();
}

function ending(item,time) {
  const age=Math.max(0,time-at(item.time));
  if (item.title.endsWith('01')) {
    const k=clamp(spring(age,0.52,25),0,1.14);
    const s=lerp(1.24,1,k);
    const jx=ring(age,14,72)*12;
    X.save();
    X.translate(949+jx,487);
    X.scale(s,s);
    X.translate(-949,-487);
    roundRect(546,352,834,298,23,INK);
    roundRect(532,338,834,298,23,BLUSH,INK,5);
    // Subtle moving blush sheen stripes inside card
    X.save();
    X.beginPath();
    X.roundRect(532,338,834,298,23);
    X.clip();
    X.fillStyle='rgba(255,255,255,0.34)';
    for (let i=0;i<3;i++) {
      const sx=480+((age*220+i*320)%1040);
      path([[sx,330],[sx+58,330],[sx-30,645],[sx-88,645]]);
      X.fill();
    }
    X.restore();
    roundRect(545,351,808,272,17,null,LOVE,4);
    label('ending_01',item.title,949,476,90,{font:DISPLAY,weight:400,align:'center'});
    label('ending_subtitle_01',item.subtitle,949,569,42,{align:'center'});
    X.restore();
    retry(time);
    return;
  }
  const k=eo(clamp(age/.22,0,1));
  X.save();
  X.translate(960+21*(1-k)*Math.sin(age*96),608);
  X.rotate(-.13-.06*(1-k));
  X.scale(1+.12*(1-k),1+.12*(1-k));
  roundRect(-562,-152,1124,304,7,PAPER,LOVE,15);
  roundRect(-540,-131,1080,262,4,null,INK,8);
  X.setLineDash([14,13]);
  roundRect(-523,-114,1046,228,3,null,LOVE,3);
  X.setLineDash([]);
  label('ending_02',item.title,0,-8,117,{font:DISPLAY,weight:400,align:'center'});
  label('ending_subtitle_02','· '+item.subtitle,0,84,65,{color:LOVE,align:'center'});
  X.restore();
}

function colophon(time) {
  const x=880,y=206,w=920;
  const age=Math.max(0,time-at(SCRIPT.colophon.start));
  const kCard=clamp(spring(age,0.68,20),0,1.06);
  const {heading,credits}=SCRIPT.colophon;
  X.save();
  X.translate(x+w/2,y+282);
  X.scale(lerp(0.94,1,kCard),lerp(0.94,1,kCard));
  X.translate(-(x+w/2),-(y+282));
  X.globalAlpha=clamp(kCard*1.8,0,1);
  roundRect(x,y,w,564,2,PAPER,INK,6);
  roundRect(x+14,y+14,w-28,536,1,null,INK,1.5);
  label('colophon_heading',heading,x+52,y+106,68,{font:'FullSerif, FullUI'});
  label('colophon_latin','COLOPHON',x+548,y+102,32,{font:DISPLAY,weight:400});
  const lineW=(w-104)*ease.expoOut(clamp(age/0.35,0,1));
  X.fillStyle=INK;
  X.fillRect(x+52,y+136,lineW,3.5);
  credits.forEach(([key,value],i)=>{
    const kRow=clamp(spring(age-0.08-i*0.065,0.65,24),0,1.04);
    const dy=(1-kRow)*16;
    const baseline=y+214+i*86+dy;
    X.save();
    X.globalAlpha=clamp(kRow*2,0,1);
    label('credit_name_'+i,key,x+52,baseline,32);
    label('credit_value_'+i,value,x+182,baseline,36);
    if (i<credits.length-1) X.fillRect(x+52,baseline+26,w-104,1.2);
    X.restore();
  });
  X.restore();
  retry(time,true);
}

export function drawFullUI(view) {
  if (view.black) return;
  if (view.colophon) return colophon(view.time);
  if (view.ending) return ending(view.ending,view.time);
  if (reached(view.time,1.18) && !reached(view.time,2.38)) {
    const enter=eo(clamp((view.time-at(1.18))/.22,0,1));
    X.save();
    X.translate((1-enter)*64,0);
    X.globalAlpha=enter;
    roundRect(1570,122,228,382,3,PAPER,INK,5);
    roundRect(1579,131,210,364,2,null,INK,1);
    label('chapter',SCRIPT.strings.chapter[0],1684,199,44,{align:'center'});
    const title=SCRIPT.strings.chapter[1];
    [...title].forEach((char,i)=>label('chapter_title_'+i,char,1684,236+23*i,23,{align:'center'}));
    X.restore();
  }
  head(view);
  boxLayer(view);
  if (view.choice) choice(view.choice,view.artTime);
}
