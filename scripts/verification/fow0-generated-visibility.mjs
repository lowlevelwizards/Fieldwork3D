// FOW0: diagnostic baseline, not a change to gameplay or disclosure.
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const port=4421,base='http://127.0.0.1:'+port;
const out='artifacts/fow0';mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const archetypes=['house','townhouse','apartment','retail','office','garage','warehouse','restaurant','motel','utility','clinic'];
const cases=archetypes.map((archetype,i)=>({archetype,seed:44+i,scale:'standard'}));
cases.push({archetype:'house',seed:97,scale:'small'},{archetype:'apartment',seed:123,scale:'expanded'},{archetype:'townhouse',seed:23,scale:'standard'});
const modes=['exterior-known','true-blind','floor-plan','full-view'];
let browser;
const results=[],errors=[];
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(base+'/index.html')).ok){ready=true;break;}}catch{}await delay(200);}
 if(!ready)throw Error('FOW0 Vite unavailable');
 const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].find(existsSync);
 browser=await chromium.launch({headless:true,...(chrome?{executablePath:chrome}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [viewport,width,height] of [['phone',390,844],['desktop',1280,800]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(viewport+': '+e.message));
  await page.route('**/fow0-probe*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
  await page.goto(base+'/fow0-probe?production=1');
  await page.evaluate(async ({width,height})=>{
   const {TacticalScene3D}=await import('/src/breach-3d.ts');
   const scene=new TacticalScene3D();scene.resize(width,height);document.body.appendChild(scene.canvas);
   scene.setMode('iso');window.fow0Scene=scene;
  },{width,height});
  // One renderer across every site/mode intentionally exercises map swapping.
  for(const item of cases){
   for(const mode of modes){
    const record=await page.evaluate(async ({item,mode})=>{
     const {generateSite}=await import('/src/breach-site.ts');
     const {newSession,team}=await import('/src/breach-game.ts');
     const {activateSite}=await import('/src/breach-core.ts');
     const {inspectFogPoint}=await import('/src/breach-visibility-diagnostics.ts');
     const {paintFogMask,paintFogMemory,paintFogVisibility,maskBounds}=await import('/src/breach-fog-mask.ts');
     const {exteriorKnownFogRects,fogUvAt}=await import('/src/breach-fog-domain.ts');
     const {visionPolygon}=await import('/src/breach-vision-polygon.ts');
     const {sessionWorldGeometry}=await import('/src/breach-world-context.ts');
     const {effectiveEyeHeight}=await import('/src/breach-cover-height.ts');
     const {windowCoveringSightSegments}=await import('/src/breach-window-covering-optics.ts');
     const {sightRangeForSite}=await import('/src/breach-visibility-range-policy.ts');
     const {liveVisibility}=await import('/src/breach-game.ts');
     const scene=window.fow0Scene;
     // Standard seed cases use the actual fresh-session generator (including seeded door starts).
     // Additional forced archetype cases use the explicit generated site path.
     const native=item.seed>=44&&item.seed<=54;
     const prebuilt=native?undefined:generateSite(item.seed,item.scale,undefined,{mission:'intel'},{archetype:item.archetype});
     const s=newSession(0,item.seed,mode,item.scale,undefined,prebuilt,{mission:'intel'});
     const site=s.site;if(!site||site.archetype!==item.archetype)throw Error('Unexpected generated archetype '+item.archetype);
     activateSite(site);
     const snapshot=()=>JSON.stringify({seen:[...s.seenGround],walls:[...s.intel.walls],doors:[...s.intel.doors],cover:[...s.intel.cover],rooms:[...s.intel.rooms]});
     const before=snapshot();
     scene.applySite(site);scene.setMode('iso');scene.update(s,team(s)[0].id,1,null,mode==='full-view');
     const b=maskBounds(site),canvas=scene.fogCanvas;
     const w=canvas.width,h=canvas.height;
     // Read back copies, not the persistent production canvas: repeated
     // getImageData can move Chromium's canvas between GPU and CPU rasterizers.
     const read=(source)=>{
      const copy=document.createElement('canvas');copy.width=w;copy.height=h;
      const target=copy.getContext('2d',{willReadFrequently:true});
      target.drawImage(source,0,0);return target.getImageData(0,0,w,h).data;
     };
     const reference=document.createElement('canvas'),ref=reference.getContext('2d');
     reference.width=w;reference.height=h;
     const memory=document.createElement('canvas'),mem=memory.getContext('2d');
     memory.width=w;memory.height=h;paintFogMemory(mem,s);
     ref.drawImage(memory,0,0);paintFogVisibility(ref,s);
     // Compare cache to an independent freshly rebuilt two-layer mask.
     // Keep direct 2D composition as a distinct raster-path comparison.
     const direct=document.createElement('canvas'),directCtx=direct.getContext('2d');
     direct.width=w;direct.height=h;paintFogMask(directCtx,s);
     const live=read(canvas),expected=read(reference),oneShot=read(direct);
     let directMaxDelta=0,directOver16=0;
     let cachedAlphaMismatch=0,cacheDeltaMax=0,cacheDeltaOver4=0,cacheDeltaOver16=0,cacheOpaqueContradictions=0;
     // Canvas backing stores and drawImage may quantize premultiplied alpha.
     // Preserve the old >1 counter for comparison but distinguish a material
     // visibility contradiction from a small compositing-rounding difference.
     if(mode!=='full-view')for(let i=3;i<live.length;i+=4){
      const d=Math.abs(live[i]-expected[i]);
      const directDelta=Math.abs(live[i]-oneShot[i]);
      directMaxDelta=Math.max(directMaxDelta,directDelta);
      if(directDelta>16)directOver16++;
      cacheDeltaMax=Math.max(cacheDeltaMax,d);
      if(d>1)cachedAlphaMismatch++;
      if(d>4)cacheDeltaOver4++;
      if(d>16)cacheDeltaOver16++;
      if(d>16&&(live[i]===255||expected[i]===255))cacheOpaqueContradictions++;
     }
     const counts={visible:0,explored:0,unknown:0,briefed:0,visibleDark:0,exploredDark:0,unknownClear:0,unknownPartial:0,footprintMiss:0};
     const samples=[];
     const rects=exteriorKnownFogRects(site);
     // FOW2: compare continuous polygon geometry with the authoritative
     // point oracle independently of remembered cells or canvas rasterization.
     const world=sessionWorldGeometry(s),range=sightRangeForSite(site);
     const polygons=mode==='full-view'?[]:team(s).filter(a=>a.health>0).map(a=>{
      const low=a.posture==='crouch'||effectiveEyeHeight(a)<25;
      return visionPolygon(a.p,a.heading,range,world.walls,s.doors,low,world.cover,windowCoveringSightSegments(s,low));
     });
     const inside=(poly,x,y)=>{
      let hit=false;
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
       const a=poly[i],b=poly[j];
       if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)hit=!hit;
      }
      return hit;
     };
     const polygonVisible=(x,y)=>polygons.some(poly=>inside(poly,x,y));
     const sight={tested:0,polygonFalseDark:0,polygonFalseClear:0,boundaryDisagreement:0,stableDisagreement:0,examples:[]};
     const offsets=[[2,0],[-2,0],[0,2],[0,-2]];
     const classifySight=(x,y,actual)=>{
      const vector=polygonVisible(x,y);
      sight.tested++;
      if(vector===actual)return;
      sight[actual?'polygonFalseDark':'polygonFalseClear']++;
      const stable=offsets.every(([dx,dy])=>liveVisibility(s,{x:x+dx,y:y+dy})===actual&&polygonVisible(x+dx,y+dy)===vector);
      sight[stable?'stableDisagreement':'boundaryDisagreement']++;
      if(sight.examples.length<20)sight.examples.push({x,y,actual,vector,stable});
     };
     const pixelAt=(x,y)=>{
      const px=Math.floor((x-b.minX)*w/(b.maxX-b.minX)),py=Math.floor((y-b.minY)*h/(b.maxY-b.minY));
      return px>=0&&py>=0&&px<w&&py<h?live[(py*w+px)*4+3]:null;
     };
     for(const room of site.rooms)for(let y=Math.ceil((room.y+8)/10)*10+5;y<room.y+room.h-8;y+=10)for(let x=Math.ceil((room.x+8)/10)*10+5;x<room.x+room.w-8;x+=10){
      const info=inspectFogPoint(s,{x,y}),a=pixelAt(x,y);
      if(a===null)continue;
      const key=info.reason==='currently-visible'?'visible':info.reason;
      counts[key]++;
      if(mode==='full-view')continue;
      classifySight(x,y,info.currentlyVisible);
      const mismatch=key==='visible'&&a===255?'visibleDark':key==='explored'&&a>=245?'exploredDark':key==='unknown'&&a<20?'unknownClear':key==='unknown'&&a<245?'unknownPartial':null;
      if(mismatch){counts[mismatch]++;if(samples.length<24)samples.push({room:room.id,x,y,alpha:a,reason:info.reason,mismatch});}
      if(mode==='exterior-known'&&!rects.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h))counts.footprintMiss++;
     }
     let uvMismatch=0;
     const geo=scene.exteriorKnownFog.geometry,p=geo.getAttribute('position'),uv=geo.getAttribute('uv');
     for(let i=0;i<p.count;i++){
      const v=fogUvAt({x:p.getX(i),y:p.getZ(i)},b);
      if(Math.abs(v.u-uv.getX(i))>1e-5||Math.abs(v.v-uv.getY(i))>1e-5)uvMismatch++;
     }
     const expectedExterior=mode==='exterior-known';
     const meshModeCorrect=scene.exteriorKnownFog.visible===expectedExterior&&scene.smoothFog.visible===(mode!=='full-view'&&!expectedExterior);
     return {...item,name:site.name,planFamily:site.planFamily,mode,bounds:b,rooms:site.rooms.length,seenGround:s.seenGround.size,counts,samples,sight,cachedAlphaMismatch,cacheDeltaMax,cacheDeltaOver4,cacheDeltaOver16,cacheOpaqueContradictions,directMaxDelta,directOver16,uvMismatch,meshModeCorrect,knowledgeUnchanged:before===snapshot()};
    },{item,mode});
    results.push({viewport,...record});
    if(mode==='exterior-known'&&['house','townhouse','apartment'].includes(item.archetype)){
     await page.screenshot({path:out+'/'+viewport+'-'+item.archetype+'-'+item.seed+'.png'});
    }
    writeFileSync(out+'/summary.json',JSON.stringify({results,errors},null,2));
    console.log('FOW0 '+JSON.stringify({viewport,...record,samples:record.samples.slice(0,3)}));
   }
  }
  await page.close();
 }
 const failures=results.filter(r=>r.cacheDeltaOver16||r.uvMismatch||!r.meshModeCorrect||!r.knowledgeUnchanged||r.counts.footprintMiss||r.sight.stableDisagreement);
 // FOW0 records LOS-vs-mask discrepancies, not all boundary samples are valid
 // hard gates yet (cell rasterization, distant grading and live ray edges).
 // Structural/cache/ownership contradictions and stable LOS disagreement
 // are hard gates; retain boundary diagnostics for later visual evaluation.
 if(failures.length||errors.length)throw Error('FOW0 exact invariant failures: '+failures.length+'; browser errors: '+errors.join(' | '));
}finally{await browser?.close();server.kill('SIGTERM');}
