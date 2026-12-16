/** Exercise the actual TacticalScene3D renderer, not an imitation pose
 * adapter. Browser viewport is mobile-shaped; SwiftShader is not phone FPS. */
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const port=4288,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;
 for(let i=0;i<120;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
 assert.ok(ready,'Vite not available');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 // Use the dev server's real modules in a blank same-origin page rather
 // than starting a second full application or exposing a production hook.
 await page.route(origin+'/__c1-scene',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'}));
 await page.goto(origin+'/__c1-scene');
 const result=await page.evaluate(async()=>{
  const [{TacticalScene3D},game,{MissionRecorder,applyReplayFrame},{adoptPresentationWorldSession},{renderSnapshot,interpolatedActor,interpolatedPoseTime}]=await Promise.all([
   import('/src/breach-3d.ts'),import('/src/breach-game.ts'),import('/src/breach-replay.ts'),
   import('/src/breach-world-context.ts'),import('/src/breach-frame-interpolation.ts')]);
  const pt=(x,y)=>({x,y});
  const site={seed:1807,name:'C1 BROWSER',layout:'corridor',training:true,rooms:[],roomCount:0,doors:[],cover:[],walls:[],
   entrance:pt(120,120),spawn:[pt(120,120),pt(115,220),pt(135,240),pt(145,260)],enemies:[],windows:[],
   objective:pt(330,120),extract:pt(330,120),bounds:{minX:0,minY:0,maxX:400,maxY:320}};
  const s=game.newSession(0,undefined,'full-view','standard','hold',site),actor=game.team(s)[0];
  actor.heading=0;actor.weaponYaw=0;
  for(const p of [pt(185,120),pt(185,175),pt(120,175)])if(!game.planMove(s,actor.id,p))throw Error('fixture route rejected');
  if(!game.planWait(s,actor.id,3))throw Error('fixture WAIT rejected');
  adoptPresentationWorldSession(s);
  const recorder=new MissionRecorder(),stage=new TacticalScene3D({site:s.site});
  const h=1/60,ids=s.operators.map(a=>a.id),samples=[];
  const sample=(alpha,previous,label,replayPresentation)=>{
   const frame=alpha===undefined?null:{alpha,previous};
   const time=interpolatedPoseTime(s.seconds,alpha);
   const motion=replayPresentation??recorder.presentation(time,ids,false,true,true);
   const before=recorder.motion.stepEventCount;
   const expected=interpolatedActor(actor,frame);
   stage.update(s,actor.id,h,null,true,replayPresentation??null,frame,replayPresentation?null:motion);
   const object=stage.actors.get(actor.id);
   if(!object?.physical?.lastPose)throw Error('actual tactical rig missing');
   const rig=object.physical;
   rig.root.updateMatrixWorld(true);
   const v=rig.root.position.clone(),q=rig.root.quaternion.clone();
   const axis=(node,x,y,z)=>v.clone().set(x,y,z).applyQuaternion(node.getWorldQuaternion(q.clone())).toArray();
   const root=rig.root.getWorldPosition(v.clone()).toArray();
   const actual=rig.feet.map(f=>f.shoe.getWorldPosition(v.clone()).toArray());
   const pose=rig.lastPose,recorded=motion.feet[actor.id];
   if(!recorded||!pose.replayFeet)throw Error('recorded contacts not forwarded');
   if(rig.footsteps.initialized)throw Error('integrated rig advanced standalone gait');
   if(pose.contactTimeline!==(replayPresentation?'historical':'live'))throw Error('tactical contact ownership not labelled');
   const evidence=recorder.motion.contactEvidence(actor.id,time,{x:expected.x,y:expected.z});
   if(!evidence||JSON.stringify(evidence.map(f=>f.target))!==JSON.stringify(recorded))throw Error('support witness differs from recorded timeline');
   if(Math.abs(pose.seconds-time)>1e-7)throw Error('pose clock differs from recorder clock');
   if(Math.hypot(root[0]-expected.x,root[2]-expected.z)>1e-3)throw Error('scene root differs from interpolated motor');
   if(JSON.stringify(pose.replayFeet)!==JSON.stringify(recorded))throw Error('scene uses different contact facts');
   if(recorder.motion.stepEventCount!==before)throw Error('render advanced recorded gait');
   samples.push({label,tick:s.seconds,alpha,time,root,expected,heading:pose.heading,
    pelvisYaw:rig.legacyYaw,rootAxis:axis(rig.root,0,0,-1),chestAxis:axis(rig.chest,1,0,0),
    weaponAxis:axis(rig.weapon,1,0,0),hip:rig.hip.position.toArray(),
    worldHip:rig.hip.getWorldPosition(v.clone()).toArray(),chest:rig.chest.position.toArray(),
    recorded,actual,contactEvidence:evidence,gaps:[...rig.legGap]});
   return samples.at(-1);
  };
  try{
   recorder.capture(s,true);sample(undefined,null,'planning');
   game.toggling(s);
   for(let tick=0;tick<250&&s.phase==='running';tick++){
    const previous=renderSnapshot(s.operators);
    game.stepSession(s,h);recorder.capture(s);
    if([12,42,72,96,120,150,180,210].includes(tick)&&s.phase==='running'){
     // Explicit subframe probes at the same actual tick, not a second motor.
     for(const alpha of [0,.5,1])sample(alpha,previous,'live');
    }
   }
   if(s.phase==='running')game.toggling(s);
   sample(undefined,null,'paused');
   const archiveBefore=JSON.stringify(recorder.motion.toArchive());
   const seek=time=>{
    const film=recorder.sample(time,true,true);
    if(!film?.presentation)throw Error('missing recorded replay sample');
    applyReplayFrame(s,film);
    return sample(undefined,null,'replay',film.presentation);
   };
   const first=seek(1.2);seek(2.3);seek(.25);const repeated=seek(1.2);
   for(const key of ['root','actual','recorded','contactEvidence','hip','gaps']){
    if(JSON.stringify(first[key])!==JSON.stringify(repeated[key]))throw Error('replay seek changed '+key);
   }
   if(JSON.stringify(recorder.motion.toArchive())!==archiveBefore)throw Error('replay seek altered archived gait');
   if(!samples.some(x=>x.label==='live'))throw Error('no live samples');
   if(!samples.every(x=>x.root.every(Number.isFinite)&&x.actual.flat().every(Number.isFinite)&&x.hip.every(Number.isFinite)&&x.worldHip.every(Number.isFinite)&&x.gaps.every(Number.isFinite)))throw Error('non-finite visible pose');
   return {samples,frameHealth:stage.canvas.dataset.frameHealth,viewport:[innerWidth,innerHeight]};
  }finally{stage.retireRenderer();}
 });
 assert.ok(result.samples.length>=5,'insufficient actual scene evidence');
 assert.deepEqual(result.viewport,[390,844],'mobile CSS viewport must match requested size');
 assert.equal(result.frameHealth,'readable','actual renderer must submit a readable frame');
 await mkdir('artifacts/release-c0',{recursive:true});
 await writeFile('artifacts/release-c0/tactical-orientation.json',JSON.stringify(result,null,2));
 console.log('C1 actual tactical scene samples:',result.samples.length,'readable:',result.frameHealth);
}finally{await browser?.close();server.kill();}
