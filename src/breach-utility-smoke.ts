/** Fictional game-only obscuration state. No physical aerosol simulation.
 * Session owns the active regions; rendering and awareness only read them.
 * The visual radius and age are arbitrary game-space values, not physical units. */
import type {Pt} from './breach-plan.ts';
export type SmokeRegion={id:number;p:Pt;age:number;ownerSide?:'blue'|'red'};
export const SMOKE_GAME_DURATION=8;
export const SMOKE_GAME_RADIUS=30;
export function advanceSmokeRegions(regions:readonly SmokeRegion[],dt:number):SmokeRegion[]{
 if(!regions.length)return [];
 return regions.filter(region=>region.age+dt<SMOKE_GAME_DURATION)
  .map(region=>({...region,age:region.age+dt}));
}
export function smokeRegionRadius(region:SmokeRegion):number{
 const growth=Math.min(1,Math.max(0,region.age+.2));
 const fade=Math.min(1,Math.max(0,SMOKE_GAME_DURATION-region.age));
 return SMOKE_GAME_RADIUS*growth*fade;
}
export function smokeObscures(regions:readonly SmokeRegion[]|undefined,a:Pt,b:Pt):boolean{
 if(!regions?.length)return false;
 const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
 if(len===0)return false;
 return regions.some(region=>{
  const radius=smokeRegionRadius(region);
  if(radius<=0)return false;
  const t=Math.max(0,Math.min(1,((region.p.x-a.x)*dx+(region.p.y-a.y)*dy)/len));
  const x=a.x+t*dx-region.p.x,y=a.y+t*dy-region.p.y;
  return x*x+y*y<radius*radius;
 });
}
