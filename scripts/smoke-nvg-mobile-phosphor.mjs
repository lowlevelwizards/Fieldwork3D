import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webkit,chromium} from 'playwright';
import {PNG} from 'pngjs';
const css=readFileSync(new URL('../src/breach-style.css',import.meta.url),'utf8');
const rgb=(png,x,y)=>{
 const p=PNG.sync.read(png);let c=[0,0,0],count=0;
 for(let j=y-12;j<y+12;j++)for(let i=x-12;i<x+12;i++){
  const k=(j*p.width+i)*4;for(let n=0;n<3;n++)c[n]+=p.data[k+n];count++;
 }
 return c.map(v=>Math.round(v/count));
};
for(const engine of [webkit,chromium]){
 const browser=await engine.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:780},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><canvas id="breach3dCanvas" width="390" height="780" style="position:fixed;inset:0;width:100%;height:100%;z-index:0"></canvas><canvas id="breachCanvas" width="390" height="780"></canvas><div id="nvgOptics"></div><div style="position:fixed;top:20px;left:30px;width:60px;height:60px;background:#c9b17d;z-index:6"></div>');
  const kind=await page.evaluate(()=>{
   const c=document.getElementById('breach3dCanvas');
   const gl=c.getContext('webgl',{preserveDrawingBuffer:true});
   if(gl){gl.clearColor(70/255,60/255,44/255,1);gl.clear(gl.COLOR_BUFFER_BIT);return 'WebGL';}
   const ctx=c.getContext('2d');ctx.fillStyle='#463c2c';ctx.fillRect(0,0,c.width,c.height);return '2D fallback';
  });
  const off=await page.screenshot();
  async function optical(model){
   await page.evaluate(model=>{
    document.body.className='nvg-selected-view nvg-dark-view'+(model==='dual'?' nvg-dual-view':'');
    document.body.style.setProperty('--nvg-gain','1.38');document.body.style.setProperty('--nvg-contrast','.98');
   },model);
   const filter=await page.locator('#breach3dCanvas').evaluate(el=>getComputedStyle(el).filter);
   assert.match(filter,/grayscale\(/);assert.doesNotMatch(filter,/url\(/);
   return page.screenshot();
  }
  const mono=await optical('mono'),dual=await optical('dual');
  const a=rgb(off,195,360),b=rgb(mono,195,360),d=rgb(dual,195,360);
  assert.ok(a[0]>a[1]&&a[1]>a[2],'normal floor is warm');
  assert.ok(b[1]>b[0]+10&&b[1]>b[2]+10,'green phosphor must be visible: '+b);
  assert.ok(d[2]>d[0]+4&&d[1]>d[0]+8,'dual-tube phosphor must be cool: '+d);
  assert.ok(b[1]>a[1]+12,'NVG must brighten the floor: '+b+' vs '+a);
  assert.deepEqual(rgb(mono,60,50),rgb(off,60,50),'HUD swatch unchanged');
  await page.evaluate(()=>document.body.className='');
  assert.equal(await page.locator('#breach3dCanvas').evaluate(el=>getComputedStyle(el).filter),'none');
  // Synthetic compositor witness, not a real-device gameplay FPS claim.
  // Exercise changing canvas frames at the same viewport and compare the
  // ordinary, mono and dual optical layers. No GPU readback in the loop.
  const timings=await page.evaluate(async()=>{
   const c=document.getElementById('breach3dCanvas');
   const gl=c.getContext('webgl',{preserveDrawingBuffer:true});
   const ctx=gl?null:c.getContext('2d');
   const measure=async mode=>{
    document.body.className=mode==='off'?'':'nvg-selected-view nvg-dark-view'+(mode==='dual'?' nvg-dual-view':'');
    const intervals=[];let prior=0;
    for(let i=0;i<60;i++)await new Promise(resolve=>requestAnimationFrame(now=>{
     if(i>=10&&prior)intervals.push(now-prior);prior=now;
     const value=.22+.035*Math.sin(i*.23);
     if(gl){gl.clearColor(value,.22,.17,1);gl.clear(gl.COLOR_BUFFER_BIT);}
     else{ctx.fillStyle='rgb('+Math.round(value*255)+',56,43)';ctx.fillRect(0,0,c.width,c.height);}
     resolve();
    }));
    intervals.sort((a,b)=>a-b);
    return {medianMs:intervals[Math.floor(intervals.length*.5)],p95Ms:intervals[Math.floor(intervals.length*.95)],samples:intervals.length};
   };
   const off=await measure('off'),mono=await measure('mono'),dual=await measure('dual');
   document.body.className='';
   return {off,mono,dual};
  });
  assert.ok(Object.values(timings).every(t=>t.samples>=45&&Number.isFinite(t.p95Ms)));
  console.log(engine.name(),kind,{off:a,mono:b,dual:d,hudUnchanged:true,syntheticCompositorTimings:timings});
 }finally{await browser.close();}
}
