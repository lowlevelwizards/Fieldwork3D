/** Same isolated display-solver workload on Stage 9 and Stage 10. For
 * Chromium: import this module in the Vite dev page and call profile().
 * This times 4/8 actor batches, not GPU, frame rate or full scene rendering. */
import * as handling from '../../src/breach-handling-decision.ts';
import {newSession} from '../../src/breach-game.ts';
import {sessionWorldGeometry} from '../../src/breach-world-context.ts';
import {siteReadyOverhead} from '../../src/breach-clearance-overhead.ts';
import {setCombatCostDiagnosticsEnabled,drainCombatCostDiagnostics} from '../../src/breach-combat-cost-counters.ts';

function fixture(kind){
 const crowded=kind!=='open';
 const s=newSession(0,97,'full-view','large','hold');
 const world=sessionWorldGeometry(s);
 const door=s.doors.find(d=>d.id==='FRONT')??s.doors[0];
 if(!door)throw Error('Expected a generated doorway');
 const cx=(door.a.x+door.b.x)/2,cy=(door.a.y+door.b.y)/2;
 const yaw=Math.atan2(door.b.y-door.a.y,door.b.x-door.a.x)+Math.PI/2;
 const size=crowded?8:4;
 const inputs=Array.from({length:size},(_,i)=>{
  const ahead=crowded?-12-16*Math.floor(i/2):0;
  const side=(i%2?1:-1)*(crowded?8:24);
  return {x:(crowded?cx:-300)+Math.cos(yaw)*ahead-Math.sin(yaw)*side,
   z:(crowded?cy:-300)+Math.sin(yaw)*ahead+Math.cos(yaw)*side+(crowded?0:i*30),
   heading:yaw,weaponYaw:yaw,weapon:['carbine','rifle','smg','shotgun'][i%4],
   aim:0,velocity:0,recoil:0,posture:'stand',handlingIntent:'look'};
 });
 const positions=inputs.map(i=>({x:i.x,y:i.z,posture:'stand'}));
 return {s,world,door,inputs,positions,peers:positions.map((_,i)=>crowded?positions.filter((_,j)=>i!==j):[])};
}
const quantile=(items,q)=>[...items].sort((a,b)=>a-b)[Math.floor((items.length-1)*q)];

export async function profile(samples=70,Geometry){
 // Dynamic import keeps this file usable on the unchanged pre-stage checkout.
 if(handling.StableDisplayHandling&&!Geometry){
  const url=new URL('../../src/breach-display-clearance-geometry.ts',import.meta.url).href;
  Geometry=(await import(/* @vite-ignore */ url)).DisplayClearanceGeometry;
 }
 const results={};
 for(const kind of ['open','crowded-door-settled','crowded-door-moving']){
  const {s,world,door,inputs,positions,peers}=fixture(kind);
  const geometry=Geometry?new Geometry():undefined;
  const memo=inputs.map(()=>handling.StableDisplayHandling?new handling.StableDisplayHandling():null);
  const overhead=siteReadyOverhead(s.site);
  const context={view:'display',displayGeometry:geometry,overhead};
  const native=door.openFraction??(door.open?1:0);
  const pose=(frame)=>{
   if(kind==='crowded-door-moving'){
    door.openFraction=Math.min(1,Math.max(0,native+Math.sin(frame*.12)*.6));
    inputs[0].x=positions[0].x=positions[1].x-17+Math.sin(frame*.31);
   }
   geometry?.update(world,s.doors);
   return inputs.map((input,i)=>memo[i]?
    memo[i].resolve(input,s.doors,s.coverState,world.walls,peers[i],context):
    handling.resolveHandlingDecision(input,s.doors,s.coverState,world.walls,peers[i],context));
  };
  setCombatCostDiagnosticsEnabled(true);
  const witness=pose(0).map(d=>[d.handling,d.reason,d.placement.compression,d.placement.muzzle]);
  const firstWork=drainCombatCostDiagnostics();
  for(let j=0;j<samples;j++)pose(j);
  drainCombatCostDiagnostics();
  for(let j=0;j<samples;j++)pose(j);
  const work=drainCombatCostDiagnostics();
  setCombatCostDiagnosticsEnabled(false);
  const times=[];
  for(let j=0;j<samples;j++){
   const start=performance.now();pose(j);times.push(performance.now()-start);
  }
  results[kind]={actors:inputs.length,samples,p50Ms:quantile(times,.5),p95Ms:quantile(times,.95),
   firstProbes:firstWork.clearanceProbes,probes:work.clearanceProbes,witness};
 }
 return results;
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('handling-stage10-profile.mjs')){
 profile(Number(process.argv[2]??400)).then(output=>console.log(JSON.stringify(output)));
}
