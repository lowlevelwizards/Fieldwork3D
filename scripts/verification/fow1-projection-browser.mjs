import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
const port=4423,base='http://127.0.0.1:'+port,out='artifacts/fow1';
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(base+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
 if(!ready)throw Error('FOW1 Vite unavailable');
 const chrome=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome'].find(existsSync);
 browser=await chromium.launch({headless:true,...(chrome?{executablePath:chrome}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
 await page.route('**/fow1-probe*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body style="margin:0"></body></html>'}));
 await page.goto(base+'/fow1-probe');
 const result=await page.evaluate(async ()=>{
  const {paintFogMemory,paintFogVisibility,maskBounds}=await import('/src/breach-fog-mask.ts');
  const {TacticalScene3D}=await import('/src/breach-3d.ts');
  const {createBreach2DVisibilityRenderer}=await import('/src/breach-2d-visibility-renderer.ts');
  const {newSession,team}=await import('/src/breach-game.ts');
  const {generateSite}=await import('/src/breach-site.ts');
  const {activateSite}=await import('/src/breach-core.ts');
  const {windowPresentationKnown}=await import('/src/breach-presentation.ts');
  const {windowBarrierMatches}=await import('/src/worldgen/window-geometry-contract.ts');
  // Import the same Three package using Vite's served module. A separate
  // helper module imports the bare specifier via Vite's dependency resolver.
  const {probeFogProjection}=await import('/scripts/verification/fow1-projection-probe.ts');
  const check=(v,m)=>{if(!v)throw Error(m);};
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const room=(id,x,y,w,h)=>({id,x,y,w,h,kind:'room',tone:0});
  const site={bounds:{minX:0,minY:0,maxX:300,maxY:300},rooms:[
    room('left',20,40,80.5,180),room('right',100.5,60,150,140)
  ]};
  paintFogMemory(ctx,{site,intel:{mode:'exterior-known'},seenGround:new Set()});
  const seam=ctx.getImageData(99,80,3,100).data;
  let seamMin=255;for(let i=3;i<seam.length;i+=4)seamMin=Math.min(seamMin,seam[i]);
  check(seamMin===255,'Opaque room union contains an internal fractional seam: '+seamMin);
  check(ctx.getImageData(200,35,1,1).data[3]===0,'Outside got concealed');
  // FOW2: a remote sampled tile and the adjacent unsampled tile are both
  // in live LOS. Staggered discovery must not look like a bright hole.
  const remoteSite={bounds:{minX:0,minY:0,maxX:1200,maxY:400},rooms:[],walls:[],cover:[]};
  const remote={site:remoteSite,intel:{mode:'true-blind'},seenGround:new Set(['fine:35,7']),doors:[],
    operators:[{id:'probe',side:'blue',health:2,heading:0,p:{x:50,y:150},posture:'stand'}]};
  paintFogMemory(ctx,remote);paintFogVisibility(ctx,remote);
  const alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
  const distant={remembered:alpha(710,150),unsampled:alpha(730,150),outside:alpha(20,150)};
  check(distant.unsampled<=26&&distant.unsampled-distant.remembered<=15,'Distant live ground remains fragmented '+JSON.stringify(distant));
  check(distant.outside===255,'Live contrast change exposed unseen ground');
  // FOW6: briefed ground has one uniform opacity all the way to the
  // map edge, without a blurred dark border or repeated tile coverage.
  const brief={...remote,site:{...remoteSite,bounds:{minX:-13,minY:-17,maxX:1187,maxY:383}},
    intel:{mode:'floor-plan'},seenGround:new Set(),operators:[]};
  paintFogMemory(ctx,brief);
  const blueprint=[alpha(0,0),alpha(1199,399),alpha(600,200),alpha(0,200)];
  check(blueprint.every(a=>a===153),'Floor Plan tint is not uniform '+JSON.stringify(blueprint));
  const scene=new TacticalScene3D();scene.resize(390,844);document.body.appendChild(scene.canvas);
  const records=[];
  let currentSession,planCanvas,parityChecks=0;
  const plan=createBreach2DVisibilityRenderer({draw:{drawImage(source){planCanvas=source;}},
    getState:()=>currentSession,isReplaying:()=>false,getViewMode:()=> 'plan2d',
    replayKnowledge:{},replayPlayback:{},debugPalette:false});
  const readAlpha=source=>{
    const copy=document.createElement('canvas');copy.width=source.width;copy.height=source.height;
    const read=copy.getContext('2d',{willReadFrequently:true});read.drawImage(source,0,0);
    return read.getImageData(0,0,copy.width,copy.height).data;
  };
  const comparePlan=s=>{
    currentSession=s;plan.renderFog();
    check(planCanvas.width===scene.fogCanvas.width&&planCanvas.height===scene.fogCanvas.height,'Cross-view fog dimensions differ');
    const a=readAlpha(planCanvas),b=readAlpha(scene.fogCanvas);
    let max=0;for(let i=3;i<a.length;i+=4)max=Math.max(max,Math.abs(a[i]-b[i]));
    check(max===0,'Cross-view alpha mismatch '+max);parityChecks++;
  };
  let windowChecks=0,windowTransitions=0;
  let disposed=0;
  for(const [archetype,seed,scale] of [['house',44,'standard'],['townhouse',45,'standard'],['apartment',123,'expanded'],['house',44,'standard']]){
   const site=generateSite(seed,scale,undefined,{mission:'intel'},{archetype});
   activateSite(site);
   for(const mode of ['exterior-known','true-blind','floor-plan']){
    const s=newSession(0,seed,mode,scale,undefined,site);
    const retired=scene.fogTexture;
    let disposals=0;
    const onDispose=()=>disposals++;
    retired.addEventListener('dispose',onDispose);
    const oldSize=scene.fogCanvas.width+'x'+scene.fogCanvas.height;
    scene.applySite(site);scene.setMode('iso');scene.update(s,team(s)[0].id,1,null,false);
    const size=scene.fogCanvas.width+'x'+scene.fogCanvas.height;
    const resized=size!==oldSize;
    check((scene.fogTexture!==retired)===resized,'Texture identity must change only on resize');
    check(disposals===(resized?1:0),'Retired texture must be disposed exactly once');
    check(scene.smoothFog.material.map===scene.fogTexture&&scene.exteriorKnownFog.material.map===scene.fogTexture,'Fog meshes must share replacement texture');
    retired.removeEventListener('dispose',onDispose);
    disposed+=disposals;
    const mesh=mode==='exterior-known'?scene.exteriorKnownFog:scene.smoothFog;
    const witness=probeFogProjection(scene.renderer,mesh,scene.fogCanvas,maskBounds(site));
    records.push({archetype,seed,scale,mode,size,resized,...witness});
    comparePlan(s);
    const verifyWindows=()=>{
      for(const [id,glass] of scene.windowGlass){
        const current=s.windows.find(w=>w.id===id);
        check(!!glass.parent&&glass.parent.visible===!!(current&&windowPresentationKnown(s,current)),
          '3D window disclosure differs from shared 2D policy '+id+' '+mode);
        windowChecks++;
      }
    };
    verifyWindows();
    if(mode==='true-blind'){
      // Known nearby walls must not expose an undiscovered window; a
      // discovered physical window must not depend on nearby wall intel.
      s.intel.cover.clear();
      site.walls.forEach((_,i)=>s.intel.walls.add(i));
      scene.update(s,team(s)[0].id,1,null,false);verifyWindows();
      const current=s.windows.find(w=>site.cover.some(o=>windowBarrierMatches(w,o)));
      if(current){
        const index=site.cover.findIndex(o=>windowBarrierMatches(current,o));
        s.intel.walls.clear();s.intel.cover.add(index);
        scene.update(s,team(s)[0].id,1,null,false);verifyWindows();
        check(scene.windowGlass.get(current.id)?.parent.visible===true,'Discovered window hidden by unrelated wall intel');
        windowTransitions++;
      }
    }
   }
  }
  check(disposed>=3,'Expected initial, expanded and return-to-standard texture swaps');
  check(windowChecks>0&&windowTransitions>0,'Missing real window disclosure witnesses');
  // Exercise a short timeline rewind using the actual persistent renderer.
  // No physics is stepped: this is the refresh boundary itself.
  const lifecycleSite=generateSite(44,'standard',undefined,{mission:'intel'},{archetype:'house'});
  activateSite(lifecycleSite);
  const lifecycle=newSession(0,44,'true-blind','standard',undefined,lifecycleSite);
  scene.applySite(lifecycleSite);scene.setMode('iso');
  const paint=()=>scene.update(lifecycle,team(lifecycle)[0].id,.001,null,false);
  lifecycle.seconds=10;paint();
  const beforeRewind=scene.fogMemoryPaints;
  lifecycle.seconds=10.03;paint();
  check(scene.fogMemoryPaints===beforeRewind,'Ordinary short forward observation rebuilt memory');
  lifecycle.seconds=10.02;paint();
  check(scene.fogMemoryPaints===beforeRewind+1,'Short rewind did not rebuild actual memory texture');
  scene.update(lifecycle,team(lifecycle)[0].id,.001,null,true);
  check(!scene.smoothFog.visible&&!scene.exteriorKnownFog.visible,'Omniscient mask remains visible');
  paint();
  check(scene.smoothFog.visible&&scene.fogMemoryPaints===beforeRewind+2,'Returning from omniscience did not restore fog');
  const other=newSession(0,44,'true-blind','standard',undefined,lifecycleSite);
  other.seconds=lifecycle.seconds;
  scene.update(other,team(other)[0].id,.001,null,false);
  check(scene.fogMemoryPaints===beforeRewind+3,'Same-site replacement session reused old fog memory');
  const beforeObjects=scene.fogMemoryPaints;
  other.intel.walls.add(9999);other.objectRevision++;
  scene.update(other,team(other)[0].id,.001,null,false);
  check(scene.fogMemoryPaints===beforeObjects,'Unrelated object discovery rebuilt ground memory');
  comparePlan(other);
  other.seenGround.add('fine:0,0');other.seenGroundRevision++;
  scene.update(other,team(other)[0].id,.001,null,false);
  check(scene.fogMemoryPaints===beforeObjects+1,'Ground memory revision did not repaint');
  comparePlan(other);
  return {seamMin,disposed,distant,blueprint,windowChecks,windowTransitions,lifecycleChecks:4,parityChecks,records};
 });
 writeFileSync(out+'/summary.json',JSON.stringify(result,null,2));
 console.log('FOW1 '+JSON.stringify(result));
 await page.screenshot({path:out+'/last-residential.png'});
 if(result.records.some(r=>r.samples===0||r.mismatches>0))throw Error('Fog mesh/texture GPU projection mismatch');
}finally{await browser?.close();server.kill('SIGTERM');}
