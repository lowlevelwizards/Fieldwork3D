/** Room-aware ambient and bounded exterior aperture sources. No vision authority. */
import type {Pt} from './breach-core.ts';
import type {Session} from './breach-game.ts';
import type {Site} from './breach-site.ts';
import type {IlluminationSource} from './equipment-light-field.ts';
import {roomContainsPoint} from './worldgen/room-footprint.ts';
import {normalizeWindowCovering} from './breach-window-coverings.ts';
import type {LightingMode,SiteLightingProgram} from './equipment-site-lighting.ts';

export const DAYLIGHT_SOURCE_CAP=12;
export const roomAwareLighting=(s:Session)=>s.sitePower?.ambientModel==='room-aware';
/** Restrained floor cue shared by the two tactical views. It is not fog. */
export function roomShadeOpacity(mode:LightingMode):number{
 return mode==='day'?.78:mode==='evening'?.66:.48;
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
export type DaylightSource=IlluminationSource&{roomId:string};
export function daylightSources(s:Session,ambient:number):DaylightSource[]{
 if(!roomAwareLighting(s)||!s.site)return [];
 const night=s.lightingMode==='night'||s.lightingMode==='blackout'||s.lightingMode==='emergency';
 const result:DaylightSource[]=[];
 for(const w of s.windows??[]){
  if(result.length>=DAYLIGHT_SOURCE_CAP)break;
  if(w.interior||w.width<=0)continue;
  const dx=w.vertical?5:0,dy=w.vertical?0:5;
  const a={x:w.x+dx,y:w.y+dy},b={x:w.x-dx,y:w.y-dy};
  const ra=s.site.rooms.find(room=>roomContainsPoint(room,a));
  const rb=s.site.rooms.find(room=>roomContainsPoint(room,b));
  if(!!ra===!!rb)continue;
  const room=(ra??rb)!;
  const inward=ra?a:b;
  const covering=normalizeWindowCovering(w);
  const transmission=!covering||covering.integrity===0?1:
   covering.tilted&&covering.family.includes('blind')?Math.max(.42,covering.opening):
   covering.opening;
  if(transmission<=0)continue;
  result.push({id:'daylight:'+w.id,roomId:room.id,p:inward,
   heading:Math.atan2(inward.y-w.y,inward.x-w.x),halfAngle:Math.PI*.49,
   range:Math.max(65,Math.min(165,w.width*2.2)),
   intensity:ambient*(night?.42:.88)*transmission,enabled:true});
 }
 // A genuinely open exterior aperture admits the same bounded daylight.
 for(const door of s.doors??[]){
  if(result.length>=DAYLIGHT_SOURCE_CAP)break;
  const opening=door.openFraction??(door.open?1:0);
  if(opening<.2)continue;
  const mid={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const length=Math.hypot(door.b.x-door.a.x,door.b.y-door.a.y);if(length<1)continue;
  const dx=-(door.b.y-door.a.y)*5/length,dy=(door.b.x-door.a.x)*5/length;
  const a={x:mid.x+dx,y:mid.y+dy},b={x:mid.x-dx,y:mid.y-dy};
  const ra=s.site.rooms.find(room=>roomContainsPoint(room,a)),rb=s.site.rooms.find(room=>roomContainsPoint(room,b));
  if(!!ra===!!rb)continue;
  const inward=ra?a:b,room=(ra??rb)!;
  result.push({id:'daylight:door:'+door.id,roomId:room.id,p:inward,heading:Math.atan2(inward.y-mid.y,inward.x-mid.x),halfAngle:Math.PI*.40,range:Math.max(50,Math.min(145,length*2.4)),intensity:ambient*(night?.30:.70)*opening,enabled:true});
 }
 return result;
}
