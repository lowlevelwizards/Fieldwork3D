/** Room-aware ambient and bounded exterior aperture sources. No vision authority. */
import {deploymentLightAt} from './environment-conditions.ts';
import {doorTransmitsSightAndLight,type Pt} from './breach-core.ts';
import type {Session} from './breach-game.ts';
import type {Site} from './breach-site.ts';
import type {IlluminationSource} from './equipment-light-field.ts';
import {roomContainsPoint,roomFloorArea} from './worldgen/room-footprint.ts';
import {describeBoundaries} from './worldgen/architectural-boundaries.ts';
import {normalizeWindowCovering} from './breach-window-coverings.ts';
import type {LightingMode,SiteLightingProgram} from './equipment-site-lighting.ts';

export const DAYLIGHT_SOURCE_CAP=12;
export const roomAwareLighting=(s:Session)=>s.sitePower?.ambientModel==='room-aware';
/** Restrained floor cue shared by the two tactical views. It is not fog. */
export function roomShadeOpacity(mode:LightingMode,minute?:number):number{
 const sky=deploymentLightAt(minute);
 return sky ? .44+.34*(sky.ambient/.85) : mode==='day'?.78:mode==='evening'?.66:.48;
}
export function enclosedAmbient(ambient:number):number{
 return Math.min(ambient,.0015+ambient*.003);
}
/** Only energized fixtures contribute to their own enclosed room. */
export function roomFixtureAmbient(program:SiteLightingProgram):ReadonlyMap<string,number>{
 const values=new Map<string,number>();
 for(const f of program.fixtures)if(f.indirect&&f.kind!=='street')
  values.set(f.roomId,Math.min(.50,(values.get(f.roomId)??0)+f.indirect));
 return values;
}
export function ambientForPoint(s:Session,p:Pt,ambient:number,indirect?:ReadonlyMap<string,number>):number{
 return roomAwareLighting(s)&&s.site?roomAmbientAt(s.site,p,ambient,indirect):ambient;
}
/** Immutable snapshot consumers pass the site and captured mode explicitly. */
export function roomAmbientAt(site:Site,p:Pt,ambient:number,indirect?:ReadonlyMap<string,number>):number{
 const room=site.rooms.find(room=>roomContainsPoint(room,p));
 return room?Math.min(1,enclosedAmbient(ambient)+(indirect?.get(room.id)??0)):ambient;
}
export type DaylightSource=IlluminationSource&{roomId:string;apertureWidth:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function windowLightTransmission(w:NonNullable<Site['windows']>[number]):number{
 const c=normalizeWindowCovering(w);
 if(w.treatment==='boarded')return 0;
 if(!c||c.integrity===0)return 1;
 return clamp(c.tilted&&c.family.includes('blind')?Math.max(.42,c.opening):c.opening);
}
export function daylightSources(s:Session,ambient:number,limit=DAYLIGHT_SOURCE_CAP):DaylightSource[]{
 if(!roomAwareLighting(s)||!s.site)return [];
 const night=deploymentLightAt(s.deploymentMinute)?.night??
  (s.lightingMode==='night'||s.lightingMode==='blackout'||s.lightingMode==='emergency');
 const result:DaylightSource[]=[];
 for(const w of s.windows??[]){
  if(result.length>=limit)break;
  if(w.interior||w.width<=0)continue;
  const dx=w.vertical?5:0,dy=w.vertical?0:5;
  const a={x:w.x+dx,y:w.y+dy},b={x:w.x-dx,y:w.y-dy};
  const ra=s.site.rooms.find(room=>roomContainsPoint(room,a));
  const rb=s.site.rooms.find(room=>roomContainsPoint(room,b));
  if(!!ra===!!rb)continue;
  const room=(ra??rb)!;
  const inward=ra?a:b;
  const transmission=windowLightTransmission(w);
  if(transmission<=0)continue;
  result.push({id:'daylight:'+w.id,roomId:room.id,apertureWidth:w.width,p:inward,profile:'daylight',
   heading:Math.atan2(inward.y-w.y,inward.x-w.x),halfAngle:Math.PI*.49,
   range:Math.max(65,Math.min(210,Math.max(w.width*2.2,Math.hypot(room.w,room.h)*.72))),
   intensity:ambient*(night?.42:.88)*transmission,enabled:true});
 }
 // A genuinely open exterior aperture admits the same bounded daylight.
 for(const door of [...(s.doors??[]).map(d=>({...d,transmission:doorTransmitsSightAndLight(d)?Math.max(.55,d.openFraction??(d.open?1:0)):d.openFraction??(d.open?1:0)})),
   ...(s.site.openings??[]).map(o=>({...o,transmission:1}))]){
  if(result.length>=limit)break;
  const opening=clamp(door.transmission);
  if(opening<.2)continue;
  const mid={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const length=Math.hypot(door.b.x-door.a.x,door.b.y-door.a.y);if(length<1)continue;
  const dx=-(door.b.y-door.a.y)*5/length,dy=(door.b.x-door.a.x)*5/length;
  const a={x:mid.x+dx,y:mid.y+dy},b={x:mid.x-dx,y:mid.y-dy};
  const ra=s.site.rooms.find(room=>roomContainsPoint(room,a)),rb=s.site.rooms.find(room=>roomContainsPoint(room,b));
  if(!!ra===!!rb)continue;
  const inward=ra?a:b,room=(ra??rb)!;
  result.push({id:'daylight:door:'+door.id,roomId:room.id,apertureWidth:length,p:inward,profile:'daylight',heading:Math.atan2(inward.y-mid.y,inward.x-mid.x),halfAngle:Math.PI*.40,range:Math.max(50,Math.min(145,length*2.4)),intensity:ambient*(night?.30:.70)*opening,enabled:true});
 }
 return result;
}

/** Reuse the architectural boundary census rather than a parallel map.
 * Static topology is site-owned; transmission uses live aperture state.
 * Maximum two bounce steps, with no cycles accumulating energy. */
const boundaries=new WeakMap<Site,ReturnType<typeof describeBoundaries>>();
export function connectedRoomAmbient(s:Session,
 fixtures:ReadonlyMap<string,number>,daylight:readonly DaylightSource[]):ReadonlyMap<string,number>{
 const site=s.site;if(!site||!roomAwareLighting(s))return fixtures;
 let topology=boundaries.get(site);
 if(!topology){topology=describeBoundaries(site);boundaries.set(site,topology);}
 const rooms=new Map(site.rooms.map(r=>[r.id,r]));
 const doors=new Map(s.doors.map(d=>[d.id,d]));
 const windows=new Map((s.windows??[]).map(w=>[w.id,w]));
 const direct=new Map(fixtures);
 for(const source of daylight){
  const room=rooms.get(source.roomId);if(!room)continue;
  const ratio=Math.min(1.5,source.apertureWidth/Math.sqrt(Math.max(1,roomFloorArea(room)))*3.5);
  const fill=source.intensity*.58*Math.max(.18,ratio);
  direct.set(room.id,Math.min(.75,(direct.get(room.id)??0)+fill));
 }
 const edges:{a:string;b:string;weight:number}[]=[];
 for(const boundary of topology){
  const a=rooms.get(boundary.roomA)!,b=rooms.get(boundary.roomB)!;
  let width=0;
  for(const piece of boundary.pieces){
   let transmission=0;
   if(piece.kind==='door'){
    const door=doors.get(piece.id??'');if(!door)continue;
    const open=clamp(door.openFraction??(door.open?1:0));
    transmission=doorTransmitsSightAndLight(door)?Math.max(.55,open):open;
   }else if(piece.kind==='glazing'){
    const window=windows.get(piece.id??'');
    transmission=window?.interior?windowLightTransmission(window)*.65:0;
   }else if(piece.kind!=='wall')transmission=piece.kind==='partial'||piece.kind==='counter'?.6:1;
   width+=(piece.to-piece.from)*transmission;
  }
  if(width<=.01)continue;
  const span=Math.sqrt(Math.max(1,Math.min(roomFloorArea(a),roomFloorArea(b))));
  edges.push({a:a.id,b:b.id,weight:Math.min(.48,width/span*.85)});
 }
 const total=new Map(direct);
 let frontier=direct;
 // Max per receiving room per hop avoids energy amplification by loops
 // and gives deterministic bounded cost irrespective of graph density.
 for(let hop=0;hop<2;hop++){
  const next=new Map<string,number>();
  for(const e of edges){
   const fromA=(frontier.get(e.a)??0)*e.weight,fromB=(frontier.get(e.b)??0)*e.weight;
   if(fromA>0)next.set(e.b,Math.max(next.get(e.b)??0,fromA));
   if(fromB>0)next.set(e.a,Math.max(next.get(e.a)??0,fromB));
  }
  for(const [id,value] of next)total.set(id,Math.max(total.get(id)??0,value));
  frontier=next;
 }
 return total;
}
