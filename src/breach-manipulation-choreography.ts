/** HA7: visual accents around the EXISTING authored prop/contact tracks.
 * The owning action supplies progress, hand target and prop ownership.
 * No new event, inventory, action timing or weapon transform. */
import type {ReloadMechanism} from './breach-reload-performance.ts';
import type {ReloadMode} from './breach-magazines.ts';
export type ManipulationAccent=Readonly<{x:number;y:number;z:number}>;
const zero:ManipulationAccent=Object.freeze({x:0,y:0,z:0});
const bump=(t:number,a:number,b:number)=>{
 if(!Number.isFinite(t)||t<=a||t>=b)return 0;
 const s=Math.sin(Math.PI*(t-a)/(b-a));return s*s;
};
const style:Readonly<Record<ReloadMechanism,ManipulationAccent>>={
 'ar-bolt-catch':{x:.18,y:.20,z:-.32},
 'ak-rocking':{x:.27,y:.13,z:-.46},
 'hk-roller':{x:.12,y:.25,z:-.30},
 'fal-side-charge':{x:.22,y:.17,z:-.36},
 'fnc-side-charge':{x:.17,y:.23,z:-.30},
 'g36-top-charge':{x:.11,y:.31,z:-.24},
 'shell-tube':{x:.12,y:.16,z:-.25},
 legacy:{x:.10,y:.12,z:-.22}
};
const scaled=(p:ManipulationAccent,w:number):ManipulationAccent=>
 w===0?zero:{x:p.x*w,y:p.y*w,z:p.z*w};
/** Small silhouette accents ONLY on visually unbound portions. Existing
 * socket/prop transfer and receiver-operation phases are excluded.
 * The same target is fed to search and final IK; no secondary solver. */
export function reloadFreeAccent(mechanism:ReloadMechanism,mode:ReloadMode,
 t:number,hasPouch:boolean):ManipulationAccent{
 if(mode==='shells'||mechanism==='shell-tube'){
  return scaled(style['shell-tube'],bump(t,0,.16)+bump(t,.90,1));
 }
 const retrieval=hasPouch?bump(t,.47,.51):bump(t,.47,.60);
 const weight=.65*bump(t,0,.075)+retrieval+
  .55*bump(t,.96,1);
 return scaled(style[mechanism],weight*(mode==='retention'?.7:1));
}
/** Sidearm free reach only; never change the receiver or reload event. */
export function secondaryFreeAccent(t:number):ManipulationAccent{
 return scaled({x:.16,y:.18,z:-.30},bump(t,0,.28));
}
/** Existing field-item owner keeps the source rendezvous and final pose.
 * This changes the empty-handed path before the established pickup. */
export function equipmentFreeAccent(t:number):ManipulationAccent{
 return scaled({x:.30,y:.24,z:-.38},bump(t,0,.42));
}
/** Do not introduce a new pose jump or replay timer on cancellation:
 * the existing action owner takes over immediately; an inactive request
 * is exactly neutral. */
export function manipulationAllowed(p:Readonly<{
 firing?:boolean;down?:boolean;surrender?:boolean;transport?:boolean;
 flash?:boolean;competingContact?:boolean;
}>):boolean{
 return !p.firing&&!p.down&&!p.surrender&&!p.transport&&!p.flash&&!p.competingContact;
}
