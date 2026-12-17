/** Simulation-only footprint for equipment lying flat. Resolve the art
 * dimensions once per placement search, never build a render mesh here. */
import {doorLeafSegment,pointToSegment,type Pt} from './breach-core.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import {resolveWeaponAssembly,WEAPON_PLATFORMS} from './equipment-weapon-assemblies.ts';

export function groundItemFit(s:Session,a:TeamActor,secondary=false){
 const world=sessionWorldGeometry(s);
 const cfg=a.weaponConfiguration;
 const model=cfg?.weapon===a.weapon?resolveWeaponAssembly(cfg):WEAPON_PLATFORMS[a.weapon];
 const rear=secondary?-5:Math.min(-9,model.stockX*model.lengthScale-1);
 const front=secondary?6:model.muzzleX*model.lengthScale+1;
 const leaves=s.doors.map(doorLeafSegment).filter(l=>l.a.x!==l.b.x||l.a.y!==l.b.y);
 function fits(p:Pt,heading:number){
  const x=Math.cos(heading),y=Math.sin(heading);
  // Overlapping disks along the long axis with extra width at the grip.
  const steps=Math.ceil((front-rear)/4);
  for(let i=0;i<=steps;i++){
   const t=rear+(front-rear)*i/steps;
   const at={x:p.x+x*t,y:p.y+y*t};
   const radius=secondary?4:Math.abs(t)<8?9:4;
   if(!world.passable(at,radius)||
      world.someWallNearPoint(at,radius+4.5,w=>pointToSegment(at,w)<radius+4.5)||
      leaves.some(l=>pointToSegment(at,l)<radius+2))return false;
  }
  return true;
 }
 return (p:Pt,preferred=a.heading)=>{
  for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4]){
   const heading=preferred+turn;
   if(fits(p,heading))return {p,heading};
  }
  return null;
 };
}
