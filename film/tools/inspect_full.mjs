import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { PROJECT, serve, pageURL } from './serve_full.mjs';

const targets = [
  [0.40,'intro-cover'],[2.65,'uno'],[4.15,'shuffle'],[7.73,'deal'],[10.40,'intro-three'],
  [12.90,'bad-hand'],[23.85,'probe-choice'],[28.23,'cards-tower'],[33.43,'coward'],
  [43.63,'s1-thought'],[47.86,'s3-options'],[49.85,'s4-hold'],[50.69,'s5-zako'],
  [53.53,'s6-four'],[53.806,'s7-eight'],[56.70,'s8-crack-one'],[56.91,'s8-crack-two'],
  [57.23,'s8-shards'],[63.75,'bad-end-one'],
  [65.59,'reload-hearts'],[70.40,'reload-hand'],[74.47,'card-orbit'],[79.86,'cards-build'],
  [83.90,'starlight-bubble'],[87.10,'bubble-pop'],
  [102.98,'deadpan'],[104.47,'zako-two'],[106.6,'zako-four'],[108.84,'zako-six'],
  [116.93,'whisper-choice'],[123.69,'verdict-wings'],
  [127.20,'burn-ace'],[131.28,'card-storm'],[141.37,'crazy-eyes-hold'],[144.60,'b2-four'],
  [148.42,'b2-crack-two'],[148.67,'b2-shards'],[155.62,'final-bow'],[163.32,'throne'],
  [171.92,'quiet-panel'],[173.61,'surrender'],
  [176.18,'hammer-one'],[176.68,'hammer-two'],[177.16,'hammer-three'],
  [177.64,'hammer-four'],[178.75,'defeat-declaration'],[179.74,'bad-end-two'],[181.30,'colophon'],
];

const out = path.resolve(PROJECT, '_tasks/full_preview_frames');
const quick = process.argv.includes('--geometry-only');
const { server, port } = await serve();
let browser;
try {
  const bundled = chromium.executablePath();
  const shell = bundled.replace(/chromium-(\d+)[/\\]chrome-win64[/\\]chrome\.exe$/i,
    'chromium_headless_shell-$1/chrome-headless-shell-win64/chrome-headless-shell.exe');
  const executablePath = process.env.PLAYWRIGHT_CHROME || (shell!==bundled && await fs.stat(shell).catch(()=>null) ? shell : undefined);
  browser = await chromium.launch({ executablePath, headless:true, args:['--disable-gpu','--disable-background-networking'] });
  const page = await browser.newPage({ viewport:{width:1920,height:1080},deviceScaleFactor:1 });
  const errors = [];
  page.on('console', message=>{ if (message.type()==='error') errors.push({console:message.text()}); });
  page.on('pageerror', error=>errors.push({page:error.message}));
  page.on('response', response=>{ if(response.status()>=400) errors.push({url:response.url(),status:response.status()}); });
  await page.goto(pageURL(PROJECT,port,path.join(PROJECT,'film/full'))+'?frame=0');
  await page.waitForFunction(()=>window.READY || undefined,null,{timeout:45000});
  const report = await page.evaluate(async () => {
    const meta=window.__FULL_FILM__;
    const usage=Object.fromEntries(meta.assetIds.map(id=>[id,0]));
    const edgeHits=[],faceHits=[],bleedHits=[],duplicates=[];
    const shots={},acts={},zako={},black=[],freezes={};
    const canvas=document.getElementById('out');
    const ctx=canvas.getContext('2d');
    const digest=async rgba=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',rgba)),b=>b.toString(16).padStart(2,'0')).join('');
    const claps=[1699,1706,1713,4442,4449,4456];
    const clapStates=[];
    for (let frame=0;frame<meta.frames;frame++) {
      window.render(frame/meta.fps);
      const state=window.FRAME_STATE;
      if (state.frame!==frame) throw new Error('Wrong frame at '+frame);
      const faces=window.FACES();
      const texts=window.TEXTS();
      acts[state.act]=(acts[state.act]||0)+1;
      shots[state.shot]??={first:frame,art:[...state.art]};
      for (const id of new Set(state.art)) usage[id]++;
      if (new Set(state.art).size!==state.art.length) duplicates.push(frame);
      for (const item of state.bleeds) if (!(item.edge>item.floor)) bleedHits.push({frame,...item});
      for (const record of texts) {
        for (const piece of record.glyphs || [record]) {
          if (piece.x0<0 || piece.y0<0 || piece.x1>1920 || piece.y1>1080) edgeHits.push({frame,id:record.id,box:piece});
          for (const face of faces) {
            const w=Math.min(face.x1,piece.x1)-Math.max(face.x0,piece.x0);
            const h=Math.min(face.y1,piece.y1)-Math.max(face.y0,piece.y0);
            if (w>0 && h>0) faceHits.push({frame,id:record.id,art:face.name,w:Math.round(w),h:Math.round(h)});
          }
        }
      }
      if (claps.includes(frame)) clapStates.push({frame,hearts:state.hearts,cracks:state.cracks,shards:state.shatter});
      if (state.zako) zako[state.zako]??=frame;
      if (state.frozen || state.still || state.black) {
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        if (state.black) {
          let pure=true;
          for (let i=0;i<pixels.length;i+=4) if (pixels[i] || pixels[i+1] || pixels[i+2] || pixels[i+3]!==255) { pure=false;break; }
          black.push({frame,pure});
        } else {
          const hash=await digest(pixels);
          freezes[state.shot]??=[];
          freezes[state.shot].push({frame,hash,texts:texts.length,clock:state.artTime});
        }
      }
      if (frame%125===124) await new Promise(resolve=>setTimeout(resolve,0));
    }
    return {meta,usage,edgeHits,faceHits,bleedHits,duplicates,shots,acts,zako,black,freezes,clapStates};
  });
  report.errors=errors;
  report.targets=targets.map(([time,name])=>({time,name,frame:Math.round(time*report.meta.fps)}));
  await fs.mkdir(out,{recursive:true});
  if (!quick) {
    for (const [i,target] of report.targets.entries()) {
      target.file=String(i+1).padStart(2,'0')+'_'+target.name+'_f'+String(target.frame).padStart(4,'0')+'.png';
      target.state=await page.evaluate(frame=>window.__renderFrame(frame),target.frame);
      await page.screenshot({path:path.join(out,target.file),type:'png'});
    }
  }
  await fs.writeFile(path.join(out,'geometry.json'),JSON.stringify(report,null,2)+'\n');
  const originalCount=report.meta.originalIds.filter(id=>report.usage[id]>0).length;
  const holdCount=Object.values(report.freezes).filter(frames=>new Set(frames.map(f=>f.hash)).size===1).length;
  const expectedClaps=[[1699,0,1,0],[1706,0,2,0],[1713,0,0,8],
    [4442,0,1,0],[4449,0,2,0],[4456,0,0,10]];
  const actualClaps=report.clapStates.map(x=>[x.frame,x.hearts,x.cracks,x.shards]);
  const artFor=shot=>report.shots[shot]?.art.length;
  console.log(JSON.stringify({
    frames:report.meta.frames,acts:report.acts,loaded:report.meta.loaded,originalCount,
    edgeHits:report.edgeHits.length,faceHits:report.faceHits.length,errors:errors.length,
    duplicates:report.duplicates.length,bleedHits:report.bleedHits.length,stillRanges:holdCount,
    black:report.black.length,keyframes:quick?0:targets.length,claps:report.clapStates,
  },null,2));
  if (report.meta.frames!==5519 || report.meta.loaded!==52 || originalCount!==50 ||
      Object.values(report.usage).some(count=>count===0) || Object.keys(report.acts).length!==8 ||
      Object.keys(report.zako).length!==24 || artFor('b1_s7_eight')!==8 ||
      holdCount!==4 || report.freezes.last_card_still.some(f=>f.texts) ||
      report.black.length!==9 || report.black.some(f=>!f.pure) ||
      JSON.stringify(actualClaps)!==JSON.stringify(expectedClaps) || errors.length ||
      report.edgeHits.length || report.faceHits.length || report.bleedHits.length || report.duplicates.length ||
      targets.length!==48) process.exitCode=1;
} finally {
  await browser?.close();
  server.close();
}
