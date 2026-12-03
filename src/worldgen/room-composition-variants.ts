/** AD9d: authored alternative compositions, not random prop scatter.
 * Selection is independent of the placement RNG and only offers recipes
 * compatible with room proportions, physical assets and functional role.
 * Ordinary layouts and specialized commercial installations stay intact.
 */
import type {Room,Site} from '../breach-site.ts';
import {propDefinition} from './asset-catalog.ts';
import {roomFloorArea,roomContainsRectangle} from './room-footprint.ts';
import {geometryAwareRoom,actualWallAnchors,prefersWallAnchor} from './geometry-furnishing-anchors.ts';
import {ROOM_CONTRACTS} from './room-contracts.ts';
export type CompositionAnchor='nw'|'ne'|'sw'|'se'|'west'|'east'|'center';
export type CompositionItem={id:string;anchor:CompositionAnchor};
type Recipe={id:string;minArea:number;minShort:number;items:readonly CompositionItem[];aspect?:number};
const item=(id:string,anchor:CompositionAnchor):CompositionItem=>({id,anchor});
const recipes:Readonly<Record<string,readonly Recipe[]>>={
 living:[
  {id:'conversation',minArea:19000,minShort:130,items:[item('sofa','west'),item('armchair','east'),item('coffee-table','center')]},
  {id:'reading-room',minArea:14000,minShort:108,items:[item('armchair','nw'),item('bookcase','se'),item('side-table','west')]},
  {id:'media-wall',minArea:18000,minShort:120,items:[item('sofa','sw'),item('tv-stand','ne'),item('coffee-table','center')]}],
 sales:[
  {id:'perimeter-display',minArea:15000,minShort:104,items:[item('wall-shelf','west'),item('display-rack','east')]},
  {id:'island-display',minArea:25000,minShort:152,items:[item('gondola-shelf','center'),item('wall-shelf','ne')]},
  {id:'long-shelf-bank',minArea:20000,minShort:112,aspect:1.25,items:[item('gondola-shelf','nw'),item('gondola-shelf','se')]}],
 office:[
  {id:'window-side-office',minArea:14500,minShort:108,items:[item('desk','east'),item('filing-cabinet','nw')]},
  {id:'central-workstation',minArea:22000,minShort:140,items:[item('desk','center'),item('filing-cabinet','west')]},
  {id:'corner-workstation',minArea:14000,minShort:104,items:[item('desk','sw'),item('filing-cabinet','ne')]}],
 cubicles:[
  {id:'opposed-desks',minArea:22000,minShort:132,items:[item('desk','west'),item('desk','east')]},
  {id:'offset-desks',minArea:20000,minShort:120,items:[item('desk','nw'),item('desk','se')]}],
 storage:[
  {id:'wall-storage',minArea:14000,minShort:104,items:[item('shelf','west'),item('crate','ne')]},
  {id:'bulk-storage',minArea:22000,minShort:132,items:[item('rack','nw'),item('crate','se')]},
  {id:'asymmetric-storage',minArea:16000,minShort:108,items:[item('shelf','ne'),item('box','sw')]}],
 stockroom:[
  {id:'perimeter-stock',minArea:14000,minShort:104,items:[item('shelf','west'),item('box','ne')]},
  {id:'bulk-stock',minArea:21000,minShort:128,items:[item('rack','east'),item('crate','nw')]}],
 workshop:[
  {id:'wall-workstation',minArea:16000,minShort:108,items:[item('workbench','west'),item('tool-chest','ne')]},
  {id:'central-workbench',minArea:24000,minShort:144,items:[item('workbench','center'),item('tool-chest','se')]}],
 waiting:[
  {id:'opposing-seating',minArea:16000,minShort:112,items:[item('chair','west'),item('chair','east')]},
  {id:'side-seating',minArea:14000,minShort:104,items:[item('armchair','nw'),item('chair','se')]}]
};
const centerFor=(r:Room,w:number,h:number,a:CompositionAnchor)=>{
 const l=r.x+w/2+13,rr=r.x+r.w-w/2-13,t=r.y+h/2+13,b=r.y+r.h-h/2-13;
 return {x:a==='center'?(l+rr)/2:a==='ne'||a==='se'||a==='east'?rr:l,
  y:a==='center'||a==='west'||a==='east'?(t+b)/2:a==='nw'||a==='ne'?t:b};
};
export function eligibleCompositions(site:Pick<Site,'walls'>,room:Room):readonly Recipe[]{
 const purpose=room.purpose??'';
 return (recipes[purpose]??[]).filter(r=>{
  if(roomFloorArea(room)<r.minArea||Math.min(room.w,room.h)<r.minShort||
   (r.aspect&&Math.max(room.w,room.h)/Math.min(room.w,room.h)<r.aspect))return false;
  if(!(ROOM_CONTRACTS[purpose]?.required??[]).every(group=>r.items.some(i=>group.includes(i.id))))return false;
  return r.items.every(i=>{
   const a=propDefinition(i.id);if(!a?.solid||a.width>room.w-26||a.depth>room.h-26)return false;
   const p=centerFor(room,a.width,a.depth,i.anchor);
   if(roomContainsRectangle(room,{x:p.x-a.width/2,y:p.y-a.depth/2,w:a.width,h:a.depth},9))return true;
   return prefersWallAnchor(i.id)&&actualWallAnchors(room,a.width,a.depth,site.walls).length>0;
  });
 });
}
export function selectRoomComposition(site:Pick<Site,'rooms'|'walls'|'planFamily'>,room:Room,seed:number):Recipe|undefined{
 if(!geometryAwareRoom(site,room)||room.kind!=='room')return undefined;
 const choices=eligibleCompositions(site,room);if(!choices.length)return undefined;
 let hash=seed^0x1d9d357;
 for(const ch of room.id+':'+room.purpose)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 return choices[(hash>>>0)%choices.length];
}
