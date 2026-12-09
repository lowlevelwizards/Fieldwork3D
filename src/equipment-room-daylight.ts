/** Room-aware ambient and bounded exterior aperture sources. No vision authority. */
import type {Pt} from './breach-core.ts';
import type {Session} from './breach-game.ts';
import type {IlluminationSource} from './equipment-light-field.ts';
import {roomContainsPoint} from './worldgen/room-footprint.ts';
import {normalizeWindowCovering} from './breach-window-coverings.ts';
import type {LightingMode} from './equipment-site-lighting.ts';

export const DAYLIGHT_SOURCE_CAP=12;
export const roomAwareLighting=(s:Session)=>s.sitePower?.ambientModel==='room-aware';
/** Restrained floor cue shared by the two tactical views. It is not fog. */
export function roomShadeOpacity(mode:LightingMode):number{
 return mode==='day'?.78:mode==='evening'?.66:.48;
}
export function enclosedAmbient(ambient:number):number{
 return Math.min(ambient,.0015+ambient*.003);
}
export function ambientForPoint(s:Session,p:Pt,ambient:number):number{
 if(!roomAwareLighting(s)||!s.site)return ambient;
 return s.site.rooms.some(room=>roomContainsPoint(room,p))?enclosedAmbient(ambient):ambient;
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
 return result;
}
