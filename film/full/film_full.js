import {
  W,H,X,cv,TX,PAPER,INK,ACC,LOVE,BLUSH,clamp,lerp,eo,eio,seg,hash,boil,path,frame,focus,
  grain,makeGrain,speed,star,heart,beginFrame,
} from './kit.js';
import { GRID,SCRIPT,FPS,FRAME_COUNT,DURATION,CLAPS,at,frameAt,stateAt,within } from './timing_full.js';
import {
  ART_IDS,ORIGINALS,HOLD_IDS,FACE_BOXES,DRAWN,BLEEDS,quad,fillArt,fullPose,loadFullArt,resetArt,
  tonePanel,card,bolt,invertManga,warpFlame,pulse,
} from './art_full.js';
import { BOX_STRIKE,drawFullUI,label,labelBounds,prepareLabel } from './ui_full.js';
import {
  ease,spring,ring,beatState,applyCameraRig,panelEntrance,poseDynamics,
  drawBgPulse,warpEmbers,shockwave,microBurst,drawTransition,shoutMotion,drawShoutAura,
} from './motion_fx.js';

const WIDE=quad(62,117,1796,686);
const SPREAD=quad(51,33,1820,1002,18);
const LETTERBOX=quad(106,210,1708,582,32);
const DISPLAY='FullDisplay, FullUI, "Yu Gothic", sans-serif';
const KEY=new Set(ORIGINALS.filter(art=>art.mode==='key').map(art=>art.id));
const BLEED=new Set(ORIGINALS.filter(art=>art.bleed_bottom).map(art=>art.id));
const shots=[];
let LIVE=null;

const centerArt=(id,view,options={})=>{
  const {t,start,beat,frozen,still}=view;
  const age=Math.max(0,t-start);
  const ent=(frozen||still||!beat||beat.energy<=0)
    ? {zBoost:0,flash:0}
    : panelEntrance(t,start,{zoom:0.075,dur:0.24});
  const drift=still?0:Math.min(.115,age/18);
  const beatZ=(frozen||still||!beat)?0:beat.kick*0.022*beat.energy;
  const baseZ=options.z??(1+drift);
  const pan=(frozen||still||!beat||beat.energy<=0)?0:Math.sin(age*1.45+start)*0.014*beat.energy;
  const baseFu=options.fu??0.5;
  return fillArt(id,options.points||WIDE,{
    fv:.42,...options,
    z:baseZ+ent.zBoost+beatZ,
    fu:clamp(baseFu+pan,0.08,0.92),
    enterFlash:options.enterFlash??ent.flash,
    flashColor:options.flashColor||ACC,
  });
};

function cut(point,id,art,draw=null) {
  const images=Array.isArray(art)?art:[art];
  if (new Set(images).size!==images.length) throw new Error('Duplicate plate within '+id);
  shots.push({start:at(point),frame:frameAt(point),id,images,draw:draw||((view)=>centerArt(images[0],view))});
}

function spirit(x,y,scale,t,seed=0) {
  const phase=boil(t,12);
  for (let i=0;i<12;i++) {
    const a=hash(seed+i)*Math.PI*2+t*.7;
    const radius=(.27+hash(seed+i+15)*.73)*scale;
    const px=x+Math.cos(a)*radius;
    const py=y+Math.sin(a)*radius*.61;
    const opacity=.13+.62*hash(seed+i+phase);
    X.save();
    X.globalAlpha=opacity;
    star(px,py,2+hash(seed+50+i)*scale*.042,a,i%3?PAPER:ACC,null);
    X.restore();
  }
}

// Non-overlapping depth-sorted card swarm (uniform lanes for rain, separated orbits for float)
function cards(t,start,x,y,spread,count,{rain=false,charged=false}={}) {
  const elapsed=Math.max(0,t-start);
  const items=[];
  if (rain) {
    for (let i=0;i<count;i++) {
      const lane=(i+.5)/count-.5;
      const speedMul=.42+(i%3)*.11;
      const phase=(elapsed*speedMul+(i*.37)%1)%1;
      const px=x+lane*spread+Math.sin(phase*Math.PI*2+i)*26+phase*70;
      const py=y-60+phase*780;
      const depth=.4+(i%3)*.3;
      const size=78+depth*48;
      const tilt=.78+.22*Math.cos(elapsed*3.2+i*1.7);
      const rot=-.45+Math.sin(elapsed*2.4+i)*0.55+phase*1.6;
      items.push({px,py,size,rot,rank:i,charged:charged && i%3!==0,depth,scaleX:tilt});
    }
  } else {
    const outerN=Math.ceil(count*.62);
    const innerN=count-outerN;
    for (let i=0;i<count;i++) {
      const isOuter=i<outerN;
      const ringIdx=isOuter?i:i-outerN;
      const ringCount=Math.max(1,isOuter?outerN:innerN);
      const baseAngle=(ringIdx/ringCount)*Math.PI*2+(isOuter?0:Math.PI/ringCount);
      const omega=isOuter?.62:-.88;
      const a=baseAngle+elapsed*omega;
      const rx=spread*(isOuter?.44:.23);
      const ry=spread*(isOuter?.24:.13);
      const px=x+Math.cos(a)*rx;
      const py=y+Math.sin(a)*ry;
      const depth=isOuter?(.68+.32*Math.sin(a)):(.42+.22*Math.sin(a));
      const size=isOuter?(94+26*depth):(74+16*depth);
      const rot=Math.sin(a)*.38+(isOuter?.18:-.18);
      items.push({px,py,size,rot,rank:i,charged:charged && i%3!==0,depth,scaleX:1});
    }
  }
  items.sort((a,b)=>a.depth-b.depth);
  for (const it of items) {
    card(it.px,it.py,it.size,it.rot,it.rank,it.charged,{scaleX:it.scaleX});
  }
}

// 19.74-25.48s left panel: 3-act fanned tactical hand -> option lock -> slam play ("ドサッ")
function probeHandPanel(v,outline) {
  const x=69, y=125, w=824, h=425;
  const cx=x+w*.50, cy=y+h*.54;
  const age=Math.max(0,v.t-v.start);
  const beat=v.beat || {kick:0,energy:0};
  const lockT=at(22.80), playT=at(23.68);
  const lockAge=v.t-lockT, playAge=v.t-playT;
  const lockU=lockAge>0 ? clamp(spring(lockAge,0.58,24),0,1.12) : 0;
  const playU=playAge>0 ? clamp(playAge/0.24,0,1) : 0;
  const slamK=playAge>0.06 ? ease.expoOut(clamp((playAge-0.06)/0.16,0,1)) : 0;

  tonePanel(outline,PAPER,v.phase);
  X.save();
  path(outline);
  X.clip();

  // Perspective card-table grid & subtle blush vignette so there is zero empty dead space
  const bgGrad=X.createRadialGradient(cx,cy+30,40,cx,cy,w*.68);
  bgGrad.addColorStop(0,'rgba(255,228,236,0.46)');
  bgGrad.addColorStop(0.65,'rgba(243,238,230,0.08)');
  bgGrad.addColorStop(1,'rgba(21,18,26,0.12)');
  X.fillStyle=bgGrad;
  X.fillRect(x-10,y-10,w+20,h+20);

  // Perspective tabletop lines receding toward upper center
  X.strokeStyle=INK;
  X.globalAlpha=0.11;
  X.lineWidth=2;
  for (let i=-4;i<=4;i++) {
    X.beginPath();
    X.moveTo(cx+i*62,y+30);
    X.lineTo(cx+i*155,y+h+30);
    X.stroke();
  }
  for (let row=0;row<4;row++) {
    const gy=y+110+row*88;
    X.beginPath(); X.moveTo(x,gy); X.lineTo(x+w,gy); X.stroke();
  }

  // Soft pulsing psychic target ring on the tabletop mat
  const ringR=132+beat.kick*14+(lockU*18);
  X.globalAlpha=0.18+beat.kick*0.14;
  X.strokeStyle=lockAge>0?ACC:LOVE;
  X.lineWidth=3.5;
  X.setLineDash([16,12]);
  X.beginPath();
  X.ellipse(cx,cy+24,ringR*1.45,ringR*.68,0,0,Math.PI*2);
  X.stroke();
  X.setLineDash([]);

  // Speed lines intensify upon play slam
  if (playAge>0) {
    X.globalAlpha=0.22;
    focus(cx+110,y+178,190,115,28,v.phase+19,INK,3.5,640);
  } else {
    X.globalAlpha=0.07+beat.kick*0.04;
    speed(x,y,w,h,-0.45,14,32,v.t,420,ACC,2.2);
  }

  // Crisp top-left tabletop header tag (uses glyphs already in font subset)
  X.globalAlpha=1;
  X.save();
  X.translate(x+32,y+24);
  X.beginPath(); X.roundRect(4,4,196,36,8); X.fillStyle=INK; X.fill();
  X.beginPath(); X.roundRect(0,0,196,36,8); X.fillStyle=playAge>0?ACC:INK; X.fill();
  X.strokeStyle=INK; X.lineWidth=3; X.stroke();
  label('probe_badge',playAge>0?'CARD PLAY!':'YOUR TURN',98,26,20,{
    align:'center',font:DISPLAY,weight:400,color:playAge>0?INK:PAPER,track:false,
  });
  X.restore();

  // 5 well-spaced large UNO hand cards in a clean non-overlapping fan (ranks: 7, 9, +2, ⊘, +4)
  const handRanks=[4,5,1,2,0];
  const activeIdx=2; // center card (+2) locked & slammed onto table
  const drawOrder=[0,4,1,3,2]; // outer-to-center painter order so center card always reads cleanly on top

  // Hesitation scan highlight before option lock (19.74-22.80s)
  const scanIdx=lockAge<0 ? Math.floor((age*2.2)%5) : activeIdx;

  for (const i of drawOrder) {
    const slot=i-2; // -2, -1, 0, +1, +2
    const kIn=clamp(spring(age-i*0.065,0.58,22),0,1.10);
    const fanSpread=lerp(0,134,kIn);
    const baseRot=slot*0.145*kIn;
    const baseArcY=Math.abs(slot)*Math.abs(slot)*13*kIn;
    const bob=Math.sin(v.t*5.4+i*1.2)*6*beat.energy;
    const scanLift=(i===scanIdx && lockAge<0)?-18:0;

    let px=cx+slot*fanSpread;
    let py=lerp(y+h+110,y+308+baseArcY+bob+scanLift,kIn);
    let rot=baseRot;
    let size=188;
    let sx=1, sy=1;
    let isCharged=(i===activeIdx && lockAge>0) || (i===4);
    let isGlow=(i===activeIdx && lockAge>0);

    if (i!==activeIdx) {
      // Non-selected cards politely fan slightly outward on lock & recoil on play shockwave
      const recoil=playAge>0.06 ? ring(playAge-0.06,9,24)*24 : 0;
      px+=Math.sign(slot)*(lockU*26+recoil);
      py+=lockU*22+Math.abs(recoil)*.45;
      rot+=Math.sign(slot)*(lockU*0.06+recoil*0.004);
    } else {
      // Selected center card: Act 2 lift -> Act 3 anticipation pullback -> arc slam onto table
      if (lockAge>0 && playAge<=0) {
        py-=lockU*54;
        size=188*(1+lockU*0.13);
        rot=Math.sin(lockAge*8)*0.04;
      } else if (playAge>0) {
        const pull=playAge<0.06 ? (playAge/0.06) : (1-clamp((playAge-0.06)/0.08,0,1));
        const startX=cx, startY=y+254+pull*28;
        const targetX=cx+115, targetY=y+182;
        px=lerp(startX,targetX,slamK);
        py=lerp(startY,targetY,slamK)-Math.sin(Math.PI*slamK)*54;
        rot=lerp(0,0.22,slamK);
        // Squash & stretch upon table impact (Disney principle)
        const landAge=playAge-0.16;
        const sq=landAge>0 ? ring(landAge,12,34)*0.14 : (slamK>0.1 && slamK<0.9 ? -0.09 : 0);
        sx=1+sq;
        sy=1-sq*0.85;
        size=lerp(212,202,slamK);
        // 1-2 frame motion smear trail mid-flight
        if (slamK>0.12 && slamK<0.92) {
          X.save();
          X.globalAlpha=0.38;
          card(lerp(startX,px,0.58),lerp(startY,py,0.58),size,rot-0.12,handRanks[i],true,{shadow:false});
          X.restore();
        }
      }
    }

    card(px,py,size,rot,handRanks[i],isCharged,{scaleX:sx,scaleY:sy,glow:isGlow});

    // Target lock corner brackets around selected card during choice window (22.80-23.68s)
    if (i===activeIdx && lockAge>0 && playAge<=0) {
      const bw=size*.44, bh=size*.58;
      X.save();
      X.translate(px,py);
      X.strokeStyle=ACC;
      X.lineWidth=4.5;
      X.globalAlpha=0.85+0.15*Math.sin(v.t*16);
      for (const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
        X.beginPath();
        X.moveTo(dx*bw,dy*(bh-20)); X.lineTo(dx*bw,dy*bh); X.lineTo(dx*(bw-20),dy*bh);
        X.stroke();
      }
      X.restore();
    }
  }

  // Impact shockwave & sparks right when the card slams onto the table
  if (playAge>=0.14) {
    shockwave(v.t,playT+0.14,cx+115,y+182,{maxR:210,dur:0.30,color:ACC,seed:236,sparks:12});
    microBurst(v.t,playT+0.14,cx+115,y+182,{count:8,maxR:140,dur:0.36,color:LOVE,seed:237});
  }

  // Subtle floating psychic sparkles inside tabletop frame
  warpEmbers(v.t,x+24,y+40,w-48,h-60,8,197,ACC);
  X.restore();
  frame(outline);
}

// 44.292-46.194s right panel: psychic ritual orbit -> smooth 3-card fan under eye cut-in
function psychicCardPanel(v,outline) {
  const x=1241, y=116, w=611, h=685;
  const cx=x+w*.50;
  const age=Math.max(0,v.t-v.start);
  const beat=v.beat || {kick:0,energy:0};
  const eyesIn=at(45.72);
  const morph=v.t>=eyesIn ? ease.expoOut(clamp((v.t-eyesIn)/0.26,0,1)) : 0;

  tonePanel(outline,PAPER,v.phase);
  X.save();
  path(outline);
  X.clip();

  // Concentric rotating psychic ritual circles (fills full panel cleanly)
  const ringCy=lerp(y+h*.49,y+h*.76,morph);
  const ringScale=lerp(1,0.68,morph);
  X.save();
  X.translate(cx,ringCy);
  X.strokeStyle=ACC;
  X.globalAlpha=0.34+beat.kick*0.18;
  X.lineWidth=3.5;
  X.rotate(age*0.55);
  X.setLineDash([22,14]);
  X.beginPath(); X.arc(0,0,228*ringScale,0,Math.PI*2); X.stroke();
  X.rotate(-age*1.35);
  X.strokeStyle=INK;
  X.globalAlpha=0.18;
  X.lineWidth=2;
  X.setLineDash([10,10]);
  X.beginPath(); X.arc(0,0,162*ringScale,0,Math.PI*2); X.stroke();
  X.setLineDash([]);
  X.restore();

  // Rising psychic cyan embers inside panel
  warpEmbers(v.t,x+24,y+24,w-48,h-48,14,442,ACC);

  // 4 evenly spaced orbiting outer cards (zero overlap: exact 90-deg separation)
  const kIn=clamp(spring(age,0.58,22),0,1.08);
  const orbitRanks=[1,2,3,4]; // +2, ⊘, ⇄, 7
  for (let i=0;i<4;i++) {
    const a=(i/4)*Math.PI*2+age*1.25-0.35;
    const ox=cx+Math.cos(a)*208*kIn;
    const oy=(y+h*.49)+Math.sin(a)*218*kIn;
    // After 45.72s, cards 0..2 smoothly settle into a crisp lower 3-card fan; card 3 zips out cleanly
    if (i<3) {
      const fanSlot=i-1; // -1, 0, +1
      const fx=cx+fanSlot*166;
      const fy=y+522+Math.abs(fanSlot)*16+Math.sin(v.t*8+i)*5;
      const px=lerp(ox,fx,morph);
      const py=lerp(oy,fy,morph);
      const rot=lerp(Math.cos(a)*0.30,fanSlot*0.18,morph);
      const sz=lerp(122,174,morph);
      card(px,py,sz,rot,orbitRanks[i],i!==1,{glow:i===1});
    } else if (morph<0.95) {
      X.save();
      X.globalAlpha=1-morph;
      card(ox,oy-morph*80,122*(1-morph*0.25),Math.cos(a)*0.30,orbitRanks[i],true);
      X.restore();
    }
  }

  // Hero center +4 cyan-charged card before eye cut-in (44.292-45.72s)
  if (morph<0.92) {
    const heroScale=(1+beat.kick*0.06)*(1-morph*0.35);
    X.save();
    X.globalAlpha=1-morph;
    card(cx,y+h*.49+Math.sin(age*4.8)*10,192*heroScale,Math.sin(age*2.2)*0.09,0,true,{glow:true});
    X.restore();
  }

  X.restore();
  frame(outline);
}

function livePose(id,x,y,height,view,options={}) {
  const isBleed=BLEED.has(id);
  const dyn=(!view||view.frozen||view.still)
    ? {sx:1,sy:1,dy:0,rot:0,ghost:0}
    : poseDynamics(view.t,options.start??view.start,view.beat,{
        isBleed,energyScale:options.energyScale??1,
      });
  const baseRot=isBleed?0:(options.rotation??0)+dyn.rot;
  return fullPose(id,x,y+dyn.dy,height,{
    ...options,
    rotation:baseRot,
    sx:(options.sx??1)*dyn.sx,
    sy:(options.sy??1)*dyn.sy,
    ghost:options.ghost??dyn.ghost,
  });
}

function printPanel(id,points,view,{color=PAPER,scale=1,angle=0,delay=0,flashColor=ACC,...cover}={}) {
  const ent=(view.frozen||view.still||!view.beat||view.beat.energy<=0)
    ? {zBoost:0,flash:0}
    : panelEntrance(view.t,view.start,{delay,zoom:0.085,dur:0.24});
  if (!KEY.has(id)) {
    const zBase=cover.z??(1+Math.min(.07,(view.t-view.start)/28));
    return fillArt(id,points,{
      fv:.41,...cover,
      z:zBase+ent.zBoost+(view.beat?view.beat.kick*0.014*view.beat.energy:0),
      enterFlash:cover.enterFlash??ent.flash,
      flashColor,
    });
  }
  tonePanel(points,color,view.phase);
  const x0=Math.min(...points.map(p=>p[0])), x1=Math.max(...points.map(p=>p[0]));
  const y0=Math.min(...points.map(p=>p[1])), y1=Math.max(...points.map(p=>p[1]));
  const isBleed=BLEED.has(id);
  livePose(id,(x0+x1)/2,(y0+y1)/2,(y1-y0)*scale,view,{
    clip:isBleed?points:undefined,rotation:isBleed?0:angle,start:view.start+delay,
  });
  if (isBleed) frame(points);
  if (ent.flash>0.18) {
    X.save();
    X.globalAlpha=ent.flash*0.8;
    frame(points,4,flashColor);
    X.restore();
  }
}

function pair(ids,view,{split=960,h=687,y=116,skew=30,color=PAPER,keyScale=1.03,cover=[]}={}) {
  const shape=(x,w)=>quad(x,y,w,h,skew);
  // Asymmetric 2-frame stagger (animation-craft #8)
  printPanel(ids[0],shape(63,split-74),view,{color,scale:keyScale,delay:0,flashColor:ACC,...cover[0]});
  printPanel(ids[1],shape(split+10,1847-split),view,{color,scale:keyScale,delay:0.068,flashColor:LOVE,...cover[1]});
  // Crisp cyan seam flash as the two panels lock together
  const seamAge=view.t-view.start;
  if (!view.frozen && !view.still && seamAge>=0.05 && seamAge<0.24) {
    const u=(seamAge-0.05)/0.19;
    X.save();
    X.globalAlpha=(1-u)*0.85;
    X.strokeStyle=ACC;
    X.lineWidth=lerp(14,2,u);
    X.beginPath();
    X.moveTo(split-3+Math.max(0,skew),y);
    X.lineTo(split-3-Math.max(0,skew),y+h);
    X.stroke();
    X.restore();
  }
}

function mangaGrid(ids,view,cols,rows,{stagger=[],fold=0,accent=-1,tone=BLUSH,scale=1.12,rowGap,top=117}={}) {
  const left=61,right=1859,bottom=814;
  const gutter=lerp(20,7,fold);
  const w=(right-left-(cols-1)*gutter)/cols;
  const gapY=rowGap??gutter;
  const h=(bottom-top-(rows-1)*gapY)/rows;
  for (const [index,id] of ids.entries()) {
    const row=Math.floor(index/cols);
    const col=cols-1-index%cols;
    const x=left+col*(w+gutter);
    const y=top+row*(h+gapY);
    const points=quad(x,y,w,h,lerp(row%2?-16:16,row%2?-5:5,fold));
    if (stagger[index]!=null && view.time<at(stagger[index])) tonePanel(points,PAPER,index+1);
    else {
      const revealStart=stagger[index]!=null?at(stagger[index]):view.start;
      const isAcc=index===accent;
      const beatPop=(isAcc && view.beat)?view.beat.kick*0.065:0;
      const ent=(view.frozen||view.still)
        ? {zBoost:0,flash:0}
        : panelEntrance(view.t,revealStart,{zoom:0.12,dur:0.22});
      printPanel(id,points,view,{
        color:tone,
        scale:scale*(1+beatPop),
        angle:Math.sin(view.t*13+index)*.085,
        z:1.02+ent.zBoost+beatPop,
        enterFlash:isAcc?Math.max(ent.flash,view.beat?view.beat.kick*0.55:0):ent.flash,
        flashColor:isAcc?LOVE:ACC,
      });
      if (isAcc) {
        frame(points,8,PAPER);
        frame(points,4,LOVE);
        frame(points,2,INK);
        // Corner beat star accent
        star(x+w-22,y+24,10+(view.beat?view.beat.kick*7:0),view.t*3+index,ACC,INK);
      }
    }
  }
}

function shout(id,copy,size,anchors,options={}) {
  const v=LIVE;
  const staticMode=!v || v.frozen || v.still;
  let idHash=1;
  for (let i=0;i<id.length;i++) idHash=(idHash*31+id.charCodeAt(i))%997;
  const startT=options.start??(v?v.start:0);
  const mot=staticMode
    ? {pop:1,bx:0,by:0,brot:0,ghost:0,age:1}
    : shoutMotion(v.t,startT,idHash);
  const isLove=options.color===LOVE || copy.includes('♡');
  const style={font:DISPLAY,weight:400,align:'center',outline:Math.max(3,size*.083),
    color:PAPER,pass:true,...options};
  const layout=prepareLabel(copy,size,style);
  const scales=mot.pop>1.01?[mot.pop,1.0]:[1.0];

  for (const [x,y,angle=0] of anchors) {
    for (const sc of scales) {
      X.save();
      X.translate(x+mot.bx,y+mot.by);
      X.rotate(angle+mot.brot);
      X.scale(sc,sc);
      const box=labelBounds(layout,0,0,style);
      const inside=box.x0>=21 && box.x1<=W-21 && box.y0>=15 && box.y1<=H-16;
      const overlap=FACE_BOXES.some(face=>box.x0<face.x1+8 && box.x1>face.x0-8 &&
        box.y0<face.y1+8 && box.y1>face.y0-8);
      if (inside && !overlap) {
        if (mot.ghost>0.05) {
          X.save();
          X.globalAlpha=mot.ghost*0.55;
          label(id+'_gh',copy,8,-6,size,{...style,color:isLove?ACC:LOVE,track:false,outline:0});
          X.restore();
        }
        label(id,copy,0,0,size,style);
        X.restore();
        if (!staticMode) {
          drawShoutAura(box,{color:style.color,age:mot.age,t:v.t,seed:idHash,isLove});
        }
        return true;
      }
      X.restore();
    }
  }
  return false;
}

function thoughtConfession(v,x,y,w,h) {
  const row=v.dialogue;
  const age=Math.max(0,v.t-v.start);
  const outline=quad(x,y,w,h,14);
  const pop=u=>u<1 ? 1.36-.36*eo(u)+Math.sin(u*Math.PI)*.13 : 1;
  tonePanel(outline,BLUSH,v.phase);
  X.save();
  path(outline);
  X.clip();
  // Soft moving warm sheen bands
  X.fillStyle='rgba(255,255,255,0.44)';
  for (let i=0;i<3;i++) {
    const sx=x-90+((age*120+i*290)%(w+240));
    X.beginPath();
    X.moveTo(sx,y-20); X.lineTo(sx+68,y-20);
    X.lineTo(sx-40,y+h+20); X.lineTo(sx-108,y+h+20);
    X.closePath(); X.fill();
  }
  // Top-left pink MISSION badge
  const uTag=eo(clamp(age/.20,0,1));
  if (uTag>0) {
    X.save();
    X.translate(x+32-(1-uTag)*34,y+28);
    X.rotate(-.035);
    X.globalAlpha=uTag;
    X.beginPath(); X.roundRect(4,5,194,38,10); X.fillStyle=INK; X.fill();
    X.beginPath(); X.roundRect(0,0,194,38,10); X.fillStyle=LOVE; X.fill();
    X.strokeStyle=INK; X.lineWidth=3.5; X.stroke();
    heart(24,19,16,PAPER,INK,2);
    label(row.id+'_tag','MISSION',44,27,20,{color:PAPER,font:DISPLAY,weight:400,track:false});
    X.restore();
  }
  // Decorative pulsing hearts & sparkles
  const bob=Math.sin(v.t*9)*5;
  heart(x+w-68,y+64+bob,26,LOVE,INK,2.5);
  heart(x+w-108,y+96-bob*.7,16,PAPER,LOVE,2.2);
  star(x+66,y+h-58-bob*.6,14,v.t*.9,LOVE,INK);
  star(x+w-54,y+h-44+bob*.5,11,-v.t*1.1,PAPER,LOVE);
  // Line 1: 今天 (elastic pop from left)
  const u1=clamp(age/.22,0,1);
  if (u1>0) {
    const s1=pop(u1);
    X.save();
    X.translate(x+176-(1-eo(u1))*46,y+138);
    X.rotate(-.045);
    X.scale(s1,s1);
    X.globalAlpha=clamp(u1*2.4,0,1);
    label(row.id+'_l1_sh','今天',5,5,76,{align:'center',weight:900,color:LOVE,track:false});
    label(row.id+'_l1','今天',0,0,76,{align:'center',weight:900,color:INK,outline:10,stroke:PAPER,track:false});
    X.restore();
  }
  // Line 2: 一定要 (vivid pink spring pop)
  const u2=clamp((age-.24)/.24,0,1);
  if (u2>0) {
    const s2=pop(u2);
    X.save();
    X.translate(x+374,y+224);
    X.rotate(-.022);
    X.scale(s2,s2);
    X.globalAlpha=clamp(u2*2.4,0,1);
    label(row.id+'_l2_sh','一定要',6,6,94,{align:'center',weight:900,color:INK,track:false});
    label(row.id+'_l2','一定要',0,0,94,{align:'center',weight:900,color:LOVE,outline:12,stroke:PAPER,track:false});
    X.restore();
  }
  // Line 3: 攻略她！ (big bold slam + sweeping pink brush underline + subtle boil)
  const u3=clamp((age-.54)/.26,0,1);
  if (u3>0) {
    const s3=pop(u3);
    const uBar=eo(clamp((age-.68)/.28,0,1));
    const bx=(hash(v.phase+13)-.5)*3, by=(hash(v.phase+29)-.5)*3;
    X.save();
    X.translate(x+448+bx,y+342+by);
    X.rotate(-.032);
    if (uBar>0) {
      X.fillStyle=LOVE;
      X.globalAlpha=.88;
      X.beginPath();
      X.roundRect(-232,10,464*uBar,18,6);
      X.fill();
    }
    X.scale(s3,s3);
    X.globalAlpha=clamp(u3*2.6,0,1);
    label(row.id+'_l3_sh','攻略她！',8,8,112,{align:'center',weight:900,color:LOVE,track:false});
    label(row.id+'_l3','攻略她！',0,0,112,{align:'center',weight:900,color:INK,outline:14,stroke:PAPER,track:false});
    X.restore();
  }
  X.restore();
  frame(outline,5);
  TX.push({id:row.id,text:row.text,x0:x+22,y0:y+19,x1:x+w-20,y1:y+h-12});
}

function thoughtTactical(v,x,y,w,h) {
  const row=v.dialogue;
  const age=Math.max(0,v.t-v.start);
  const outline=quad(x,y,w,h,12);
  const cx=x+w/2;
  path(outline);
  X.fillStyle=PAPER;
  X.fill();
  X.save();
  path(outline);
  X.clip();
  // Subtle rising diagonal speed lines + tactical hairline grid
  X.save();
  X.globalAlpha=.11;
  speed(x-20,y,w+40,h,-.86,20,24,v.t,440,INK,2.2);
  X.restore();
  X.strokeStyle=ACC;
  X.globalAlpha=.16;
  X.lineWidth=1.5;
  for (let gy=y+48;gy<y+h;gy+=56) {
    X.beginPath(); X.moveTo(x,gy); X.lineTo(x+w,gy); X.stroke();
  }
  // Slow vertical cyan scanner beam sweeping cleanly across panel
  const scanY=y+((age*175)%(h+80))-40;
  const grad=X.createLinearGradient(0,scanY-28,0,scanY+28);
  grad.addColorStop(0,'rgba(31,209,230,0)');
  grad.addColorStop(.5,'rgba(31,209,230,0.22)');
  grad.addColorStop(1,'rgba(31,209,230,0)');
  X.globalAlpha=1;
  X.fillStyle=grad;
  X.fillRect(x,scanY-28,w,56);
  // Crisp tactical corner brackets
  X.strokeStyle=INK; X.lineWidth=4;
  const bLen=22;
  for (const [bx,by,dx,dy] of [[x+18,y+18,1,1],[x+w-18,y+24,-1,1],[x+14,y+h-18,1,-1],[x+w-22,y+h-16,-1,-1]]) {
    X.beginPath();
    X.moveTo(bx,by+dy*bLen); X.lineTo(bx,by); X.lineTo(bx+dx*bLen,by);
    X.stroke();
  }
  // Tier 1: Horizontal mechanical shutter-wipe dark banner -> 第二局
  const u1=eo(clamp(age/.30,0,1));
  if (u1>0) {
    X.save();
    X.beginPath();
    X.rect(x+18,y+26,(w-36)*u1,126);
    X.clip();
    const b1=quad(x+22,y+30,w-46,114,-8);
    path(b1); X.fillStyle=INK; X.fill();
    X.fillStyle=ACC;
    X.fillRect(x+24,y+32,10,110);
    label(row.id+'_t0','ROUND 02 // ANALYSIS',x+48,y+60,17,{color:ACC,font:DISPLAY,weight:400,track:false});
    label(row.id+'_t1','第二局',cx+6-(1-u1)*38,y+128,66,{align:'center',weight:900,color:PAPER,track:false});
    X.restore();
  }
  // Tier 2a: Kinetic scan-lock reveal -> 看穿她的
  const u2a=eo(clamp((age-.46)/.38,0,1));
  if (u2a>0) {
    const rw=w-44;
    const rx=x+22;
    X.save();
    X.beginPath();
    X.rect(rx,y+178,rw*u2a,98);
    X.clip();
    label(row.id+'_t2a','看穿她的',cx,y+254,70,{align:'center',weight:900,color:INK,outline:5,stroke:PAPER,track:false});
    X.restore();
    if (u2a<1) {
      X.fillStyle=ACC;
      X.fillRect(rx+rw*u2a-4,y+186,7,80);
    }
  }
  // Tier 2b: Tilted cyan highlighter ribbon wipe + geometric chevrons -> 习惯
  const u2b=eo(clamp((age-.86)/.34,0,1));
  if (u2b>0) {
    X.save();
    X.translate(cx,y+330);
    X.rotate(-.028);
    X.fillStyle=ACC;
    X.globalAlpha=.92;
    X.fillRect(-176,-34,352*u2b,64);
    // Flanking geometric chevrons (pure paths, zero Unicode risk)
    X.fillStyle=INK;
    X.globalAlpha=u2b;
    const off=126+24*(1-u2b);
    X.beginPath(); X.moveTo(-off-18,-14); X.lineTo(-off+4,0); X.lineTo(-off-18,14); X.closePath(); X.fill();
    X.beginPath(); X.moveTo(off+18,-14); X.lineTo(off-4,0); X.lineTo(off+18,14); X.closePath(); X.fill();
    label(row.id+'_t2b','习惯',0,26,84,{align:'center',weight:900,color:INK,outline:7,stroke:PAPER,track:false});
    X.restore();
  }
  // Tier 3: Razor-sharp zoom-lock slam + 2-frame localized cyan invert flash -> 就能赢！
  const u3=clamp((age-1.50)/.20,0,1);
  if (u3>0) {
    const slam=lerp(1.52,1,eo(u3));
    const flash=age>=1.50 && age<1.58;
    const throb=u3>=1 ? 1+.016*Math.sin((age-1.70)*8.5) : 1;
    X.save();
    X.translate(cx,y+470);
    X.scale(slam*throb,slam*throb);
    const p3=quad(-204,-72,408,144,-12);
    // Hard cyan offset shadow
    X.save();
    X.translate(8,8);
    path(p3); X.fillStyle=flash?INK:ACC; X.fill();
    X.restore();
    path(p3); X.fillStyle=flash?ACC:INK; X.fill();
    frame(p3,4,flash?INK:PAPER);
    label(row.id+'_t3_sh','就能赢！',5,37,88,{align:'center',weight:900,color:flash?PAPER:ACC,track:false});
    label(row.id+'_t3','就能赢！',0,32,88,{align:'center',weight:900,color:flash?INK:PAPER,track:false});
    star(-178,-50,12,v.t*2.4,ACC,INK);
    star(176,52,11,-v.t*2.1,PAPER,ACC);
    X.restore();
  }
  // Bottom tactical notched confidence gauge (active 1.85s..5.60s)
  const uGauge=clamp((age-1.85)/3.4,0,1);
  if (uGauge>0) {
    const segs=12, gx=x+28, gy=y+h-38, gw=w-58, gap=6;
    const sw=(gw-(segs-1)*gap)/segs;
    const lit=Math.ceil(uGauge*segs);
    for (let i=0;i<segs;i++) {
      X.fillStyle=i<lit ? (i>=segs-2 ? ACC : INK) : 'rgba(21,18,26,0.14)';
      X.fillRect(gx+i*(sw+gap),gy,sw,14);
    }
  }
  X.restore();
  frame(outline,5);
  TX.push({id:row.id,text:row.text,x0:x+22,y0:y+19,x1:x+w-20,y1:y+h-12});
}

function impact(view,point,amount=17,decay=.13) {
  const p=pulse(view.t,at(point),decay);
  const dt=view.t-at(point);
  X.translate(amount*p*Math.cos(dt*112),amount*p*.6*Math.sin(dt*143));
}

function lightRain(view,x,y,w,h,weight=1) {
  X.save();
  X.globalAlpha=.38*weight;
  speed(x,y,w,h,-.94,33,36,view.t,1380,INK,5);
  X.restore();
}

const OUTER_SHOUT=[[391,382,-.13],[1532,376,.11],[378,693,-.11],[1526,722,.10],[952,758,-.06]];
const LOW_SHOUT=[[950,763,-.06],[1536,712,.08],[388,722,-.12],[960,932,-.045]];
const SMALL_RIGHT=[[1537,270,.08],[1570,450,.08],[1568,757,.05],[436,282,-.08]];

// M1 · 静音暗幕序章 → 1.18s起音切眼 → 2.60sウノッ♡ → 3.20s深静暗幕聚光洗牌 → 5.00s爆拍开局
cut(0,'intro_cover','f_intro_cover',v=>{
  X.fillStyle=INK;
  X.fillRect(0,0,W,H);
  if (v.time<at(1.18)) {
    // 0.00-1.18s pure silence: restrained dark-ink Galgame title card
    const uLine=eio(clamp(v.t/.72,0,1));
    const uSub=eo(clamp((v.t-.08)/.42,0,1));
    const uTitle=eo(clamp((v.t-.18)/.52,0,1));
    const pulseStar=.55+.45*Math.sin(v.t*4.5);
    const rg=X.createRadialGradient(960,520,40,960,520,560);
    rg.addColorStop(0,'rgba(243,238,230,0.08)');
    rg.addColorStop(1,'rgba(21,18,26,0)');
    X.fillStyle=rg;
    X.fillRect(0,0,W,H);
    X.save();
    X.strokeStyle=PAPER;
    X.globalAlpha=.42*uLine;
    X.lineWidth=2;
    const hw=360*uLine;
    X.beginPath();
    X.moveTo(960-hw,406); X.lineTo(960+hw,406);
    X.moveTo(960-hw,626); X.lineTo(960+hw,626);
    X.stroke();
    X.globalAlpha=.82*uSub;
    label('intro_ep','—  '+SCRIPT.strings.chapter[0]+'  —',960,466,30,{align:'center',color:PAPER,track:false});
    X.globalAlpha=uTitle;
    label('intro_title',SCRIPT.strings.title,960,552-14*uTitle,68,{align:'center',font:DISPLAY,weight:400,color:PAPER,track:false});
    X.globalAlpha=.80*uTitle;
    label('intro_sub','NEW GAME  ·  GALGAME PROLOGUE',960,598,21,{align:'center',font:DISPLAY,weight:400,color:ACC,track:false});
    X.globalAlpha=pulseStar*uTitle;
    star(960,664,12,v.t*.6,ACC,null);
    X.restore();
  } else {
    // 1.18-2.38s first song hit -> crisp horizontal manga eyes-smirk teaser slit
    const uOpen=eo(clamp((v.t-at(1.18))/.18,0,1));
    const sh=Math.max(16,476*uOpen);
    const slit=quad(76,510-sh/2,1768,sh,26);
    fillArt('f_intro_cover',slit,{fv:.23,z:1.12+seg(v.t,at(1.18),at(2.38))*.05});
    frame(slit,7,PAPER);
    frame(slit,3,INK);
    if (v.t-at(1.18)<.11) {
      const fAlpha=1-(v.t-at(1.18))/.11;
      X.save();
      X.globalAlpha=fAlpha*.85;
      X.fillStyle=ACC;
      X.fillRect(76,506,1768,8);
      X.restore();
    }
    if (v.t>=at(1.38)) {
      const g=.35+.45*Math.sin((v.t-at(1.38))*5.2);
      X.save();
      X.globalAlpha=g;
      star(1420,510,16,v.t*.8,ACC,INK);
      X.restore();
    }
  }
});
cut(2.38,'intro_uno',['f_intro_cover','k_chibi_uno'],v=>{
  const uSpread=eio(seg(v.t,at(2.38),at(2.62)));
  if (uSpread<1) {
    X.fillStyle=INK;
    X.fillRect(0,0,W,H);
    const pts=quad(lerp(76,51,uSpread),lerp(272,33,uSpread),lerp(1768,1820,uSpread),lerp(476,1002,uSpread),lerp(26,18,uSpread));
    fillArt('f_intro_cover',pts,{fv:lerp(.23,.5,uSpread),z:lerp(1.16,1.045,uSpread)});
    frame(pts,lerp(7,3,uSpread),PAPER);
    frame(pts,3,INK);
  } else {
    centerArt('f_intro_cover',v,{points:SPREAD,fv:.5,z:1.045});
  }
  if (v.time>=at(2.60)) {
    const age=Math.max(0,v.t-at(2.60));
    const uPop=eo(clamp(age/.20,0,1));
    const cell=quad(1129,399,680,414,-26);
    X.save();
    X.globalAlpha=uPop;
    tonePanel(cell,BLUSH,v.phase);
    fullPose('k_chibi_uno',1466,621-82*Math.sin(Math.PI*clamp(age/.46,0,1)),541*lerp(.82,1,uPop),{rotation:-.11});
    X.restore();
    shout('uno','ウノッ♡',105,[[1425,391,-.13],[1367,775,-.1]],{color:LOVE});
  }
});
cut(3.20,'intro_shuffle','f_intro_shuffle',v=>{
  // 3.20-4.87s deep pre-drop silence -> dark-ink cinema surround + poised spotlight shuffle
  // 4.87-5.00s pick-up rush -> zoom surge + radial tension lines into 5.00s beat drop
  X.fillStyle=INK;
  X.fillRect(0,0,W,H);
  const calm=eio(seg(v.t,at(3.20),at(4.86)));
  const rush=eo(seg(v.t,at(4.86),at(5.00)));
  const zoom=1+.038*calm+.11*rush;
  const box=quad(lerp(106,56,rush),lerp(194,116,rush),lerp(1708,1808,rush),lerp(568,690,rush),lerp(30,22,rush));
  fillArt('f_intro_shuffle',box,{fv:.52,z:zoom});
  frame(box,7,PAPER);
  frame(box,3,INK);
  // 3.83-4.08s single quiet cyan glint synced to the -43 dB card flick
  if (v.t>=at(3.83) && v.t<=at(4.10)) {
    const g=Math.sin(Math.PI*clamp((v.t-at(3.83))/.27,0,1));
    X.save();
    X.globalAlpha=g;
    star(960,520,28*g+8,v.t*2.2,ACC,PAPER);
    X.restore();
  }
  // 4.86-5.00s pick-up tension focus lines launching into 5.00s drop
  if (rush>0) {
    X.save();
    X.globalAlpha=rush*.75;
    focus(960,480,360,210,38,v.phase+12,PAPER,4.5,1260);
    X.restore();
  }
});
cut(5,'intro_open','f_intro_table',v=>{
  centerArt('f_intro_table',v,{points:SPREAD,fv:.44});
  warpEmbers(v.t,120,120,1680,680,16,51,ACC);
});
cut(7.12,'intro_deal',['f_intro_table','f_intro_shuffle'],v=>{
  pair(v.images,v,{split:1150,skew:-26,cover:[{fv:.43},{fv:.62}]});
  warpEmbers(v.t,1160,150,660,620,10,72,ACC);
  for (let i=0;i<5;i++) {
    const t0=at(7.12)+i*.12;
    const u=ease.expoOut(seg(v.t,t0,t0+.36));
    if (u>0) {
      const cx=lerp(1360,1235+i*110,u), cy=lerp(315,713+8*Math.abs(i-2),u);
      const rot=-.58+u*(.32+i*.10);
      if (u<0.85) {
        X.save();
        X.globalAlpha=(1-u)*0.45;
        card(cx-16,cy-22,113,rot-0.08,i,true);
        X.restore();
      }
      card(cx,cy,113,rot,i,true);
      if (u>0.82 && v.t-t0<0.52) microBurst(v.t,t0+0.30,cx,cy,{count:5,maxR:44,dur:0.22,color:ACC,seed:140+i});
    }
  }
});
cut(8.26,'intro_three',['f_intro_shuffle','f_intro_table','f_v1_hand_flood'],v=>{
  for (const [i,id] of v.images.entries()) {
    const active=Math.min(2,Math.floor((v.t-v.start)/1.11));
    fillArt(id,quad(64+i*600,123+i*13,590,659-i*7,i%2?-24:24),
      {fv:i===0?.58:.43,z:1+(i===active?.045:0)});
  }
});

// M2 · 手牌洪水、选项试探、烂牌崩塔
cut(11.66,'verse_bad_hand',['f_v1_hand_flood','f_v1_smug_chin'],v=>{
  centerArt(v.images[0],v,{points:quad(62,122,1796,666),fv:.62});
  if (v.time>=at(12.38)) fillArt(v.images[1],quad(1113,435,728,366,-22),{fv:.34});
  shout('card_laugh','クッソワロタ',80,[[480,721,-.10],[1452,262,.13]]);
});
cut(14.04,'verse_point',['f_v1_point_laugh','k_chibi_mock'],v=>{
  centerArt(v.images[0],v,{points:quad(62,117,1238,680,22),fv:.40});
  if (v.time>=at(15.98)) {
    const panel=quad(1314,378,538,410,-15);
    tonePanel(panel,BLUSH,v.phase);
    livePose(v.images[1],1586,593+Math.sin(v.t*12)*9,412,v,{start:at(15.98),rotation:Math.sin(v.t*8)*.11});
  }
  if (v.time>=at(18.01)) shout('worm','う・じ・む・し・ちゃ・ん♡',52,[[1515,284,.09],[702,746,-.06]],{start:at(18.01)});
});
cut(19.74,'verse_choice',['k_v1_cheer','f_v1_smug_chin'],v=>{
  printPanel(v.images[0],quad(919,116,931,698,-23),v,{color:BLUSH,scale:1.16});
  const left=quad(69,125,824,425,20);
  if (v.time>=at(25.48)) {
    const ent=panelEntrance(v.t,at(25.48),{zoom:0.12,dur:0.22});
    fillArt(v.images[1],left,{fv:.36,z:1+ent.zBoost,enterFlash:ent.flash,flashColor:LOVE});
  } else {
    probeHandPanel(v,left);
    if (v.time>=at(23.68)) shout('probe_draw','ドサッ',74,[[305,270,-.11],[471,512,-.09]],{start:at(23.68),color:PAPER});
  }
});
cut(27.4,'verse_tower',['f_v1_cards_tower','f_v1_hand_flood'],v=>{
  pair(v.images,v,{split:746,skew:-31,cover:[{fv:.47},{fv:.73}]});
  cards(v.t,v.start,1265,100,870,13,{rain:true});
  if (Math.floor((v.t-v.start)*4)%3!==2) shout('tower_fault','!? +10',88,[[1380,731,-.1],[1530,359,.12]]);
});
cut(31.18,'verse_loom','f_v1_coward_loom',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.42});
  if (v.time>=at(33.29) && v.time<at(34.33)) {
    shout('coward','い・く・じ・な・し♡',83,[[1334,739,-.06],[1015,772,-.07]]);
  }
});

// M3 · B1 retains the sample's S1–S8 cue positions.
cut(36.67,'b1_laugh',['f_v1_point_laugh','ref_char'],v=>{
  pair(v.images,v,{split:938,skew:42,color:BLUSH,keyScale:1.06});
  shout('b1_laugh_mark','ハハハ♡',88,[[1585,438,.12],[349,716,-.13]]);
});
cut(39.10,'b1_chin','f_b1_grid_chin_up',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.32});
  shout('insult',"You're an idiot",77,LOW_SHOUT);
});
cut(40.83,'b1_shhh','f_b1_shhh',v=>{
  centerArt(v.images[0],v,{points:LETTERBOX,fv:.32,z:1.02});
  shout('shhh','シーッ…',66,SMALL_RIGHT);
});
cut(42.389,'b1_s1',['p_pov','p_chibi'],v=>{
  fillArt(v.images[0],quad(68,118,1790,478),{fv:.32,z:1.01+seg(v.t,42.389,44.292)*.055+(v.beat?v.beat.kick*0.015:0)});
  const cell=quad(68,613,843,389,-18);
  tonePanel(cell,BLUSH,v.phase);
  livePose(v.images[1],482,803,460,v,{rotation:-.07+Math.sin(v.t*11)*.045});
  thoughtConfession(v,1030,619,745,380);
  v.panelThought=true;
});
cut(44.292,'b1_s2',['ref_char','p_eyes'],v=>{
  printPanel(v.images[0],quad(58,117,1160,692,36),v,{color:BLUSH,scale:1.02});
  psychicCardPanel(v,quad(1241,116,611,685,-18));
  if (v.time>=at(45.72)) {
    const ent=panelEntrance(v.t,at(45.72),{zoom:0.14,dur:0.20});
    fillArt(v.images[1],quad(1240,161,607,304,-18),{fv:.61,z:1+ent.zBoost,enterFlash:ent.flash,flashColor:ACC});
  }
});
cut(46.194,'b1_s3_fan','f_b1_grid_fan',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.33});
  warpEmbers(v.t,220,160,1480,680,14,461,ACC);
});
cut(46.67,'b1_s3_slam','p_slam',v=>{
  tonePanel(WIDE,BLUSH,v.phase);
  focus(1360,486,340,230,34,34+v.phase,INK,4,1130);
  warpEmbers(v.t,760,150,960,620,18,466,ACC);
  livePose(v.images[0],1276,466,718,v,{rotation:-.08*(1-eo(seg(v.t,v.start,v.start+.3))),energyScale:1.25});
  shockwave(v.t,v.start,1276,560,{maxR:340,dur:0.32,color:ACC,seed:46});
  if (v.time<at(47.145)) shout('slam','ドンッ',127,[[426,477,-.13],[1558,735,.11]]);
  else shout('game_set','GAME SET!',92,[[490,420,-.13],[1494,746,.08]],{start:at(47.145)});
  if (within(v.time,47.859,48.02)) shout('picker','ピッ',45,[[741,518,-.08]],{start:at(47.859)});
});
cut(48.096,'b1_s4_eyes',['p_eyes','p_eyes_hold'],v=>{
  const f=freezeOn(v,0);
  const open=eio(seg(v.t,at(48.41),at(48.78)));
  const cell=quad(lerp(833,62,open),136,lerp(1018,1796,open),669,21);
  if (open<1) tonePanel(WIDE,BLUSH,v.phase);
  fillArt(v.images[f?1:0],cell,{fv:.54,z:1+seg(v.t,at(48.72),at(49.72))*.065});
});
cut(49.999,'b1_s5_zako','p_zako',v=>{
  printPanel(v.images[0],WIDE,v,{color:BLUSH,scale:1.07});
  warpEmbers(v.t,160,140,1600,640,18,499,ACC);
  if (v.time>=at(50.28)) {
    for (const x of [510,1390]) warpFlame(x,585,104,v.t,58+x,x>900?-1:1);
  }
  if (v.time>=at(50.49)) shout('zako_first','ざぁーこ♡',115,OUTER_SHOUT,{color:LOVE,start:at(50.49)});
});
cut(50.95,'b1_s5_split',['p_zako','f_b1_grid_smirk_side'],v=>{
  pair(v.images,v,{split:1136,skew:-35,keyScale:1.02,color:BLUSH});
  shout('zako_first','ざぁーこ♡',108,[[444,733,-.08],[1513,735,.07]],{color:LOVE});
});
const B1_FOUR=['f_b1_grid_wink','f_b1_grid_cardburn','f_b1_grid_lean','f_b1_grid_chin_up'];
const B1_EIGHT=['f_b1_grid_wink','f_b1_grid_cardburn','f_b1_grid_lean','f_b1_grid_smirk_side',
  'f_b1_grid_fan','f_b1_grid_chin_up','p_eyes','p_chibi'];
cut(51.902,'b1_s6_four',B1_FOUR,v=>{
  const stagger=[51.902,52.38,52.85,53.33];
  mangaGrid(v.images,v,2,2,{stagger,accent:stagger.findLastIndex(t=>v.time>=at(t))});
  shout('grid_ta','たぁ♡',84,[[439,356,-.10],[1384,755,.08]]);
});
cut(53.806,'b1_s7_eight',B1_EIGHT,v=>{
  const fold=eio(seg(v.t,at(55.234),at(55.634)));
  const beat=Math.min(7,Math.floor((v.t-v.start+1/90)/.238));
  mangaGrid(v.images,v,4,2,{fold,accent:beat,scale:1.08,rowGap:lerp(204,191,fold)});
  shout('grid_burst','ざぁーこ♡',160,[[963,522,-.035],[960,521,0]],{color:LOVE});
});
cut(55.71,'b1_s8_claps','p_slam',v=>{
  tonePanel(WIDE,PAPER,v.phase);
  lightRain(v,0,110,W,726);
  warpEmbers(v.t,200,140,1520,660,18,557,ACC);
  livePose(v.images[0],995,480,728,v,{rotation:-.055,energyScale:1.15});
  clapFX(v,0,[]);
});
cut(57.615,'b1_turn_page','f_b1_grid_lean',v=>{
  const open=eo(seg(v.t,v.start,v.start+.34));
  const points=quad(74,110,lerp(280,1775,open),694,34);
  fillArt(v.images[0],points,{fv:.38});
});
cut(58.12,'b1_taunt',['f_b1_grid_lean','p_zako'],v=>{
  pair(v.images,v,{split:1026,skew:39,color:BLUSH});
  shout('b1_baka','ばぁー♡',122,LOW_SHOUT,{color:LOVE});
});
cut(59.94,'b1_wink','f_b1_grid_wink',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.30});
  shout('b1_baka_complete','ばぁー・か♡',130,LOW_SHOUT,{color:LOVE});
});
cut(61.79,'b1_exhale','f_b1_grid_fan',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.22,z:1.10});
  focus(960,471,481,276,45,v.phase+24,INK,6,1350);
});
cut(63.29,'b1_boom','f_b1_dynamite',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.42,z:1.05});
  if (v.time<at(63.33)) shout('b1_dynamite','DYNAMITE 33-4!!',111,LOW_SHOUT);
  if (v.time>=at(63.33)) {
    X.save();
    X.globalAlpha=clamp((v.t-at(63.33))*.95+.22,0,.92);
    X.fillStyle=INK;
    X.fillRect(0,0,W,H);
    X.restore();
  }
});

function clapFX(v,index,origins) {
  const events=CLAPS[index];
  const stage=events.findLastIndex(event=>v.frame>=event.frame30);
  const glow=stage<0?.30:pulse(v.t,events[stage].frame30/FPS,.20);
  X.save();
  X.globalAlpha=.30+.70*glow;
  for (const [i,[x,y]] of origins.entries()) bolt(x,y,BOX_STRIKE[0]+i*51,BOX_STRIKE[1],v.t,i+index*3);
  X.restore();
  if (stage>=0) {
    const hitT=events[stage].frame30/FPS;
    shockwave(v.t,hitT,BOX_STRIKE[0],BOX_STRIKE[1]-42,{
      maxR:stage===2?380:260,dur:0.30,color:stage===2?ACC:LOVE,seed:620+index*10+stage,sparks:stage===2?16:11,
    });
    if (v.t-hitT<.21) {
      shout('clap_'+index+'_'+stage,'パンッ',84,[[1529,389,.13],[399,371,-.12],[1478,728,-.10]],
        {color:stage===2?ACC:PAPER,start:hitT});
    }
  }
}

// M4 · 读档、格缝横移、星窗偷瞄
cut(65.21,'reload_wipe','f_c1_reload_hand',v=>{
  const u=eo(seg(v.t,v.start,v.start+.65));
  fillArt(v.images[0],quad(lerp(1746,62,u),126,1796,673,-33),{fv:.70});
  if (v.t-v.start<.47) shout('reload_pick','ピコン♡',96,[[551,467,-.13],[1456,673,.12]],{color:LOVE});
  if (v.t-v.start<.43) shout('retry_yes',SCRIPT.strings.retry_yes,55,[[1424,753,-.05],[476,749,-.06]],{color:LOVE});
});
cut(67,'reload_hand','f_c1_reload_hand',v=>{
  fillArt(v.images[0],quad(594,118,1262,688,-27),{fv:.63,z:1+seg(v.t,v.start,72.6)*.05});
  thoughtTactical(v,87,153,461,609);
  v.panelThought=true;
});
cut(72.6,'reload_pause','f_c1_reload_hand',v=>{
  fillArt(v.images[0],quad(338,272,1244,529,3),{fv:.77});
  if (v.t-v.start<.17) star(1035,585,17,-.1,ACC,INK);
});

const TRAVEL=['f_c1_card_float','f_c1_kicking_legs','f_c1_card_tower_build'];
cut(73.57,'reload_travel',TRAVEL,v=>{
  const points=[73.57,76.5,79.0].map(at);
  const index=points.findLastIndex(start=>v.t>=start);
  const lateral=index+eio(seg(v.t,points[index]+.08,points[index]+.66))-1;
  const position=index===0?0:Math.max(0,lateral);
  X.save();
  X.translate(-position*1610,0);
  for (const [i,id] of v.images.entries()) {
    const x=136+i*1610;
    fillArt(id,quad(x,114,1540,706,i%2?-24:24),{fv:[.48,.71,.48][i]});
    if (i===0) spirit(x+784,490,410,v.t,65);
    if (i===2) {
      const count=clamp(1+Math.floor((v.t-at(79))/.478),1,6);
      for (let n=0;n<count;n++) card(x+1125+(n%2)*19,727-n*63,88,n%2?.37:-.30,n,true);
    }
  }
  X.restore();
});
cut(81.63,'reload_starlight','f_c1_side_glimpse',v=>{
  fillArt(v.images[0],quad(66,116,1790,688,12),{fv:.33,z:1+seg(v.t,v.start,87.13)*.035});
  spirit(520,373,330,v.t*.48,122);
  spirit(1431,405,247,v.t*.37,208);
});
cut(87.13,'reload_void','f_c1_sweat_freeze',v=>{
  fillArt(v.images[0],quad(362,247,1196,566,5),{fv:.74});
});
cut(88.81,'reload_sweat','f_c1_sweat_freeze',v=>{
  const beat=within(v.time,90.92,91.94)?1:v.time>=at(91.94)?2:0;
  const k=beat===2?seg(v.t,at(91.94),at(95.89)):0;
  const points=quad(62+258*k,117+81*k,1796-516*k,686-200*k,beat===1?-37:29);
  fillArt(v.images[0],points,{fv:[.51,.66,.73][beat],z:1+.045*beat});
  if (beat===2) {
    const turn=(v.t-at(91.94))*(4+k*8);
    X.save();
    X.strokeStyle=INK;
    X.lineWidth=4;
    X.beginPath();
    X.arc(1579,688,47,0,Math.PI*2);
    X.moveTo(1579,688);
    X.lineTo(1579+Math.sin(turn)*37,688-Math.cos(turn)*37);
    X.stroke();
    X.restore();
  }
});

// M5 · 第二次静止拍、24 连字、赌约、审判
cut(95.89,'verse2_tap','f_a3_impatient_tap',v=>centerArt(v.images[0],v,{points:SPREAD,fv:.44}));
cut(97.89,'verse2_sweat','f_c1_sweat_freeze',v=>centerArt(v.images[0],v,{fv:.64,z:1.08}));
cut(99.82,'verse2_press','f_a3_impatient_tap',v=>{
  fillArt(v.images[0],quad(63,117,1796,690,-41),{fv:.37,z:1.10+seg(v.t,v.start,102.65)*.11});
  if (v.time>=at(101.63)) shout('verse2_press_mark','あ・く・し・ろ・よ',84,LOW_SHOUT);
});
cut(102.65,'verse2_freeze','f_a3_tsk_glare',v=>{
  fillArt(v.images[0],quad(73,120,1774,824,-5),{fv:.49,z:1.07});
  shout('tsk','チッ',64,[[1596,95,.08]]);
});

const ZAKO_LINES=[[103.68,105.81],[105.81,107.67],[107.67,109.62]];
const ZAKO=[['k_a3_zako_lean','f_a3_zako_zoom'],
  ['f_a3_zako_zoom','k_chibi_zako_spin','f_b1_grid_wink','p_zako'],
  ['f_a3_zako_zoom','k_chibi_zako_spin','f_b1_grid_wink','p_zako','f_b1_grid_lean','f_b1_grid_smirk_side']];
for (const [line,ids] of ZAKO.entries()) {
  const [start,end]=ZAKO_LINES[line];
  cut(start,'zako_'+(line+1),ids,v=>{
    const hit=Array.from({length:8},(_,i)=>frameAt(start+i*(end-start)/8))
      .findLastIndex(frame=>frame<=v.frame);
    const word=line*8+hit;
    mangaGrid(v.images,v,line===2?3:2,line===0?1:2,{accent:hit%ids.length,scale:1.08,
      rowGap:154,top:line===0?183:119});
    const x=hit%2===0?510:1410;
    const age=v.t-at(start+hit*(end-start)/8);
    const size=88+17*(1-eo(clamp(age/.16,0,1)));
    const marks=line===0?[[x,171,0],[960,171,0]]:[[x,511,-.035],[960,511,0]];
    if (shout('zako_barrage_'+word,'ざこ',size,marks,{color:word%2?PAPER:LOVE})) v.zako=word+1;
    shout('zako_counter','×'+(word+1)+'/24',38,[[960,91,-.045]],{color:LOVE});
  });
}
cut(109.62,'verse2_bet','f_a3_whisper_bet',v=>{
  const q=eio(seg(v.t,v.start,v.start+4.6));
  fillArt(v.images[0],quad(64,128,1792,672,14),{fv:.37,z:1+.055*q,fu:lerp(.49,.39,q)});
});
cut(116.89,'verse2_bet_mock',['f_a3_whisper_bet','k_chibi_mock'],v=>{
  fillArt(v.images[0],quad(62,117,1359,684,23),{fv:.37,z:1.04});
  const cell=quad(1364,475,492,322,-19);
  tonePanel(cell,BLUSH,v.phase);
  fullPose(v.images[1],1595,609-45*(1-eo(seg(v.t,v.start,v.start+.25))),362,{rotation:.14});
  shout('bet_confirm','ピコン♡',68,[[531,493,-.1],[1501,413,.1]],{color:LOVE});
});
cut(118.83,'verse2_appoint',['f_v1_point_laugh','f_v1_cards_tower'],v=>{
  const q=eio(seg(v.t,at(120.73),at(120.73)+.42));
  pair(v.images,v,{split:lerp(1280,904,q),skew:-34,cover:[{fv:.34},{fv:.54}]});
});
cut(122.67,'verse2_verdict','f_a3_loser_verdict',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.49});
  spirit(1010,409,532,v.t,266);
  warpEmbers(v.t,240,120,1440,680,18,1226,ACC);
  if (v.time>=at(124.69)) shout('verdict','は・い・ぼ・く・しゃ♡',85,LOW_SHOUT,{color:LOVE,start:at(124.69)});
});
cut(124.9,'verse2_vacuum','f_a3_loser_verdict',v=>{
  fillArt(v.images[0],quad(214,145,1492,722,5),{fv:.48});
  if (Math.floor((v.t-v.start)*7)%3===0) spirit(794,283,106,v.t*.24,144);
});

// M6 · B2 has its own staging, plate rhythm and ten-piece shatter.
cut(126.29,'b2_burn_ace','f_b2_burn_ace',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.47,z:1.02+seg(v.t,v.start,130.58)*.08});
  spirit(1442,521,267,v.t,292);
  warpEmbers(v.t,220,140,1480,680,20,1262,ACC);
});
cut(130.58,'b2_card_storm','k_b2_card_storm',v=>{
  const cell=quad(248,114,1420,699,-62);
  tonePanel(cell,PAPER,v.phase);
  focus(957,473,311,241,45,v.phase+332,INK,5,1450);
  warpEmbers(v.t,280,130,1360,660,20,1305,ACC);
  cards(v.t,v.start,956,478,1280,18,{charged:true});
  const age=v.t-v.start;
  livePose(v.images[0],968,495+Math.sin(age*9)*21,793,v,{rotation:Math.sin(age*4)*.11,energyScale:1.25});
});
cut(132.12,'b2_shhh','f_b1_shhh',v=>{
  fillArt(v.images[0],quad(302,116,1319,688,-35),{fu:.53,fv:.37,z:1.10});
  shout('b2_shhh_mark','シーッ…',108,[[501,703,-.08],[1501,723,.11]]);
});
cut(133.94,'b2_steps',['f_a3_zako_zoom','f_b1_grid_fan','p_slam'],v=>{
  const q=eio(seg(v.t,at(135.2),at(135.2)+.3));
  const p=eo(seg(v.t,at(136.07),at(136.07)+.26));
  const lead=eio(seg(v.t,at(137.45),at(138.06)));
  const leftPts=quad(64,118,lerp(1796,957,q),689,37);
  fillArt(v.images[0],leftPts,{fv:.38});
  if (lead>0) {
    X.save();
    path(leftPts); X.clip();
    X.fillStyle=PAPER; X.globalAlpha=lead*.52;
    X.fillRect(40,100,1040,720);
    X.restore();
    frame(leftPts);
  }
  if (q>0) {
    const rightPts=quad(lerp(1823,1041,q),123,lerp(50,812,q),674,-33);
    if (p>0) {
      X.save();
      path(rightPts); X.clip();
      X.filter='blur('+(p*9).toFixed(1)+'px)';
      fillArt(v.images[1],rightPts,{fv:.33});
      X.filter='none';
      X.fillStyle=BLUSH; X.globalAlpha=p*.44+lead*.20;
      X.fillRect(1000,100,900,720);
      X.fillStyle=PAPER; X.globalAlpha=p*.36+lead*.24;
      X.fillRect(1000,100,900,720);
      X.globalAlpha=p*.62;
      focus(lerp(1485,1340,lead),475,260,185,34,v.phase+41,INK,3.5,980);
      X.restore();
      frame(rightPts);
    } else {
      fillArt(v.images[1],rightPts,{fv:.33});
    }
  }
  if (v.time>=at(136.07)) {
    const pop=lerp(.84,1,p);
    const px=lerp(1490,1260,lead);
    const py=lerp(502,486,lead);
    const ph=lerp(625,715,lead)*pop;
    const rot=lerp(-.14,-.08,p)+lead*.11;
    X.save();
    X.globalAlpha=clamp(p*1.25,0,1);
    X.shadowColor='rgba(21,18,26,0.42)';
    X.shadowBlur=22;
    X.shadowOffsetX=12;
    X.shadowOffsetY=14;
    fullPose(v.images[2],px,py,ph,{rotation:rot});
    X.restore();
  }
});
cut(138.06,'b2_game_set','p_slam',v=>{
  tonePanel(quad(240,117,1450,686,-38),PAPER,v.phase);
  focus(1040,416,383,238,55,v.phase+55,INK,5,1210);
  warpEmbers(v.t,280,140,1360,640,20,1380,ACC);
  livePose(v.images[0],1085,481,755,v,{rotation:.06,energyScale:1.3});
  shockwave(v.t,v.start,1085,540,{maxR:380,dur:0.32,color:ACC,seed:138});
  shout('b2_game_over','GAME SET! ハイ!',104,[[497,709,-.16],[1340,747,.12]]);
});
cut(139.95,'b2_eyes',['f_b2_eyes_crazy','f_b2_eyes_crazy_hold'],v=>{
  const frozen=freezeOn(v,2);
  fillArt(v.images[frozen?1:0],quad(97,112,1766,705,-18),{fv:.55,z:1+.056*seg(v.t,at(139.95),at(141.17))});
});
cut(141.66,'b2_double',['f_a3_zako_zoom','k_b2_card_storm'],v=>{
  pair(v.images,v,{split:1280,skew:-70,color:PAPER,keyScale:1.04,cover:[{fv:.48,z:1.05}]});
  shout('b2_taunt_one','ざぁーこ♡',126,[[1230,765,.08],[528,760,-.07]],{color:LOVE});
});
cut(143.69,'b2_four',['f_b1_grid_smirk_side','k_chibi_zako_spin','f_b2_burn_ace','f_a3_impatient_tap'],v=>{
  mangaGrid(v.images,v,2,2,{accent:Math.floor((v.t-v.start)*4)%4,tone:PAPER,fold:.7});
  shout('b2_taunt_two','わぁ♡',106,[[976,568,-.07],[960,977,-.06]],{color:LOVE});
});
cut(145.62,'b2_six',['f_b2_eyes_crazy','f_a3_zako_zoom','f_b1_grid_fan','f_a3_impatient_tap','f_b2_burn_ace','k_b2_card_storm'],v=>{
  mangaGrid(v.images,v,3,2,{accent:Math.floor((v.t-v.start)*4)%6,tone:PAPER,fold:.95});
  shout('b2_taunt_three','けぇ♡',113,[[958,594,.06],[960,977,-.06]],{color:LOVE});
});
cut(147.40,'b2_claps','f_a3_loser_verdict',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.41,z:1.03});
  lightRain(v,0,117,W,700,.67);
  warpEmbers(v.t,160,120,1600,680,18,1474,ACC);
  clapFX(v,1,[]);
});
cut(149.61,'b2_chin','f_b1_grid_chin_up',v=>{
  centerArt(v.images[0],v,{points:quad(287,117,1346,689,-37),fv:.31,z:1.1});
  shout('b2_baa','ばぁー♡',132,OUTER_SHOUT,{color:LOVE});
});
cut(151.36,'b2_laugh_eyes','f_b2_eyes_crazy',v=>{
  centerArt(v.images[0],v,{points:quad(133,128,1652,668,38),fv:.55});
  shout('b2_kaa','かぁ♡',132,[[1505,698,-.12],[1537,384,.1]],{color:LOVE});
});
cut(153.18,'b2_dynamite_chibi','k_chibi_dynamite',v=>{
  tonePanel(quad(229,112,1461,698,47),BLUSH,v.phase);
  const u=seg(v.t,v.start,v.start+.49);
  livePose(v.images[0],995,483-76*Math.sin(Math.PI*u),730,v,{rotation:.12*Math.cos(u*7),energyScale:1.3});
  spirit(704,366,272,v.t,363);
  warpEmbers(v.t,340,140,1220,620,14,1531,LOVE);
});
cut(154.75,'b2_final_bow','f_b2_final_bow',v=>{
  centerArt(v.images[0],v,{points:quad(291,110,1340,714,-21),fv:.49,z:1+seg(v.t,v.start,156.62)*.06});
  spirit(934,480,448,v.t*.63,382);
  warpEmbers(v.t,340,140,1240,640,12,1547,ACC);
});
cut(156.62,'b2_last_prep','f_b2_burn_ace',v=>centerArt(v.images[0],v,{points:LETTERBOX,fv:.61,z:1.09}));
cut(157.12,'b2_final_zako','p_zako',v=>{
  printPanel(v.images[0],quad(293,116,1331,695,-53),v,{color:PAPER,scale:1.12});
  warpEmbers(v.t,320,140,1280,640,14,1571,LOVE);
  shout('b2_last_zako_a','ざぁーこ♡',140,OUTER_SHOUT,{color:LOVE});
});
cut(158.82,'b2_final_zoom','f_a3_zako_zoom',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.47,z:1.09});
  shout('b2_last_zako_b','ざぁーこ♡',145,LOW_SHOUT,{color:LOVE});
});
cut(160.67,'b2_final_storm','k_b2_card_storm',v=>{
  tonePanel(quad(185,111,1553,693,52),PAPER,v.phase);
  warpEmbers(v.t,220,130,1480,660,20,1606,ACC);
  cards(v.t,v.start,991,128,1560,22,{charged:true,rain:true});
  livePose(v.images[0],1051,497,789,v,{rotation:-.15,energyScale:1.3});
  shout('b2_last_zako_c','ざぁーこ♡',132,OUTER_SHOUT,{color:LOVE});
});
cut(162.27,'b2_throne','f_b2_throne_boom',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.49,z:1.03+seg(v.t,v.start,166.9)*.075});
  const focusAge=v.t-v.start;
  warpEmbers(v.t,160,120,1600,720,22,1622,ACC);
  if (focusAge<1.7) {
    cards(v.t,v.start,950,57,1790,12,{rain:true,charged:true});
    spirit(960,433,750,v.t,511);
  }
  shout('dynamite_final','=DYNAMITE= 33-4!!',110,LOW_SHOUT,{color:ACC});
});

// M7 · The empty beat is a single print on bare paper.
cut(166.9,'last_card_setup',['f_c1_sweat_freeze','f_d1_last_card_still'],v=>{
  const split=lerp(1200,735,eio(seg(v.t,v.start,v.start+3.65)));
  pair(v.images,v,{split,skew:-29,cover:[{fv:.63},{fv:.61}]});
});
cut(171.65,'last_card_still','f_d1_last_card_still',v=>
  fillArt(v.images[0],quad(234,291,1453,506,3),{fv:.73}));
cut(172.23,'surrender','f_d1_surrender_lean',v=>{
  centerArt(v.images[0],v,{points:SPREAD,fv:.43,z:1+seg(v.t,v.start,176.13)*.06});
  spirit(443,455,288,v.t*.39,583);
});

// M8 · Four distinct plates on the four hits, then stamp, colophon and black.
const HAMMERS=[
  [176.13,'f_b3_drop_it_1'],[176.60,'f_b3_drop_it_2'],
  [177.08,'f_b2_eyes_crazy'],[177.55,'f_a3_impatient_tap'],
];
for (const [i,[point,id]] of HAMMERS.entries()) {
  cut(point,'hammer_'+(i+1),id,v=>{
    const shape=quad(56+i*16,109+i*8,1808-i*33,672-i*12,i%2?-40:37);
    centerArt(id,v,{points:shape,fv:[.37,.36,.64,.40][i],z:1.03});
    focus(964,476,436,268,31,268+v.phase,INK,5,1370);
    if (i===3) for (const x of [440,1510]) warpFlame(x,690,141,v.t,122+x,x>900?-1:1);
    shout('drop_it_'+i,'出せっ♡',131,OUTER_SHOUT,{color:LOVE});
  });
}
cut(177.98,'defeat_declaration','f_b3_defeat_spread',v=>{
  const stamped=v.time>=at(179.60);
  centerArt(v.images[0],v,{points:SPREAD,fv:.42,z:1.03});
  warpEmbers(v.t,160,120,1600,720,18,1779,ACC);
  if (stamped) {
    focus(960,608,569,175,39,619,INK,7,1530);
    shockwave(v.t,at(179.60),960,608,{maxR:440,dur:0.34,color:LOVE,seed:1796,sparks:16});
  } else {
    bolt(190,202,299,778,v.t,4);
    bolt(1739,211,1614,780,v.t,8);
    cards(v.t,v.start,962,80,1740,12,{rain:true,charged:true});
    shout('defeat_call','敗北宣言',145,LOW_SHOUT);
  }
});
cut(180.35,'colophon','k_end_chibi_victory',v=>{
  const age=Math.max(0,v.t-v.start);
  const k=clamp(spring(age,0.52,22),0,1.12);
  const sq=ring(age,10,24)*0.05;
  fullPose(v.images[0],455,500-(1-k)*38+Math.sin(age*4.2)*6,800,{
    outline:false,sx:1+sq,sy:1-sq,rotation:Math.sin(age*2.8)*0.025,
  });
});
cut(183.667,'black',[],()=>{});

const staticUse=new Set(shots.flatMap(shot=>shot.images));
const missing=ART_IDS.filter(id=>!staticUse.has(id));
const unexpected=[...staticUse].filter(id=>!ART_IDS.includes(id));
if (missing.length || unexpected.length || staticUse.size-HOLD_IDS.length!==50) {
  throw new Error('Timeline artwork mismatch: missing '+missing+' / unknown '+unexpected);
}
if (shots.some((s,i)=>i>0 && s.frame<=shots[i-1].frame) || shots[0].frame!==0 ||
    FRAME_COUNT!==5519 || FPS!==30 || DURATION!==FRAME_COUNT/FPS) {
  throw new Error('Invalid full film shot or frame clock');
}

const INVERT=[5,36.67,47.621,49.999,63.29,126.29,138.06,162.27,177.98].map(frameAt);
const IMPACTS=[[5,23],[36.67,24],[46.67,20],[49.999,23],[53.806,18],[63.29,32],
  [126.29,28],[138.06,27],[162.27,36],...HAMMERS.map(([point])=>[point,19]),[177.98,25],[179.6,28]];
// Curated 6-style manga transitions mapped by narrative rhythm (never on holds/freezes/black)
const SHOT_TRANSITIONS={
  intro_open:'zoom_flash',
  verse_bad_hand:'ink_slash',
  verse_choice:'halftone_wave',
  verse_tower:'echo_bars',
  verse_loom:'shutter_open',
  b1_laugh:'warp_arc',
  b1_s1:'halftone_wave',
  b1_s3_slam:'warp_arc',
  b1_s5_zako:'zoom_flash',
  b1_s6_four:'echo_bars',
  b1_s7_eight:'zoom_flash',
  b1_taunt:'ink_slash',
  b1_boom:'zoom_flash',
  reload_hand:'halftone_wave',
  reload_travel:'ink_slash',
  reload_starlight:'shutter_open',
  verse2_tap:'ink_slash',
  zako_1:'echo_bars',
  zako_2:'echo_bars',
  zako_3:'echo_bars',
  verse2_bet:'shutter_open',
  verse2_verdict:'warp_arc',
  b2_burn_ace:'warp_arc',
  b2_card_storm:'zoom_flash',
  b2_game_set:'warp_arc',
  b2_double:'ink_slash',
  b2_four:'echo_bars',
  b2_six:'echo_bars',
  b2_final_zako:'warp_arc',
  b2_throne:'zoom_flash',
  surrender:'shutter_open',
  hammer_1:'echo_bars',
  hammer_2:'echo_bars',
  hammer_3:'echo_bars',
  hammer_4:'echo_bars',
  defeat_declaration:'zoom_flash',
};
const freezeOn=(view,index)=>{
  const [start,end]=GRID.visual_freezes[index];
  return view.frame>=Math.ceil(start*FPS) && view.frame<frameAt(end);
};

export function render(time) {
  const view=stateAt(time);
  const shot=shots.findLast(item=>item.frame<=view.frame);
  const act=GRID.sections.findLast(section=>view.frame>=frameAt(section.start));
  const still=shot.id==='last_card_still';
  const frozen=GRID.visual_freezes.some((_,i)=>freezeOn(view,i));
  view.t=still?shot.start:view.artTime;
  view.phase=boil(view.t);
  view.images=shot.images;
  view.start=shot.start;
  view.frozen=frozen;
  view.still=still;
  view.beat=beatState(view.t);
  LIVE=view;
  resetArt();
  beginFrame(view.black?'#000000':PAPER);
  const inverted=INVERT.some(start=>view.frame>=start && view.frame<start+2);
  if (!view.black) {
    if (!frozen && !still && !view.colophon) {
      drawBgPulse(view.t,view.beat,act.name);
    }
    X.save();
    if (!frozen && !still && !view.colophon) {
      applyCameraRig(view.t,shot.start,view.beat,{frozen,still,colophon:view.colophon});
      const hit=IMPACTS.findLast(([t])=>view.t>=at(t));
      if (hit && view.t-at(hit[0])<.52) impact(view,hit[0],hit[1]);
    }
    shot.draw(view);
    if (!frozen && !still && !view.colophon) {
      const hit=IMPACTS.findLast(([t])=>view.t>=at(t));
      const localWave=shot.id==='b1_s3_slam' || shot.id==='b2_game_set' || shot.id==='defeat_declaration';
      if (hit && !localWave && view.t-at(hit[0])<.28) {
        shockwave(view.t,at(hit[0]),W/2,470,{
          maxR:310+hit[1]*7,dur:0.26,color:hit[1]>=25?ACC:LOVE,seed:Math.round(hit[0]*10),sparks:14,
        });
      }
      const transKind=SHOT_TRANSITIONS[shot.id];
      if (transKind) drawTransition(view.t,shot.start,transKind,shot.frame);
    }
    X.restore();
    if (!still && !view.colophon) grain();
    if (inverted) invertManga();
    drawFullUI(view);
  }
  LIVE=null;
  window.FRAME_STATE={
    frame:view.frame,time:view.time,act:act.name,shot:shot.id,artTime:view.artTime,round:view.round,
    hearts:view.hearts,art:[...DRAWN],bleeds:[...BLEEDS],frozen,still,black:view.black,inverted,
    shatter:view.box && view.frame>=frameAt(view.box.shatter) && view.time<at(view.box.shatter)+.48
      ? view.box.pieces : 0,
    cracks:view.box && view.frame<frameAt(view.box.shatter) ? (view.frame>=frameAt(view.box.crack2)?2:1):0,
    choice:view.choice?.id,zako:view.zako,
  };
  return window.FRAME_STATE;
}

export async function startFilm() {
  const [assets]=await Promise.all([loadFullArt(),Promise.all([...document.fonts].map(font=>font.load()))]);
  await document.fonts.ready;
  makeGrain();
  window.DUR=DURATION;
  window.render=render;
  window.TEXTS=()=>TX.slice();
  window.FACES=()=>FACE_BOXES.slice();
  window.__FULL_FILM__={fps:FPS,frames:FRAME_COUNT,duration:DURATION,size:[cv.width,cv.height],
    ...assets,staticUsed:staticUse.size-HOLD_IDS.length, originalIds:ORIGINALS.map(art=>art.id),
    assetIds:ART_IDS};
}
