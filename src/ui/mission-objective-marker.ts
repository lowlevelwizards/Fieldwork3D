/** Presentation of one primary objective. Physical evidence meshes and optional
 * intelligence remain independent; the primary prop never adds another label. */
import type {Session} from '../breach-game.ts';
import type {Pt} from '../breach-core.ts';
import {objectiveLocationKnown} from '../breach-objective-intel.ts';
import type {OptionalIntelItem} from '../breach-optional-intel.ts';

type Marker={p:Pt;height:number;label:string};
export function primaryObjectiveMarker(s:Session,replaying:boolean,
 omniscientReplay:boolean):Marker|null{
 if(s.mission==='done')return null;
 if(s.mission==='extract'){
   return {p:s.scenario.extract,height:9,label:'EXTRACT'};
 }
 // An undiscovered prop may be in a verified room, but its exact surface
 // placement/model is not known. Recorded objective coordinates are the
 // replay authority; the mutable live evidence instance is not archived.
 const item=s.primaryIntel;
 if(s.missionType==='intel'){
   if(!replaying&&item?.collectedBy)return null;
   if(!replaying&&item?.discovered){
     return {p:item.surface?.p??item.p,height:(item.surface?.height??0)+7,
       label:'SECURE '+(item.model?.replace('-',' ').toUpperCase()??'INTEL')};
   }
   if(s.mission==='clear'||!objectiveLocationKnown(s,replaying,omniscientReplay))return null;
   return {p:s.scenario.objective,height:9,label:'SECURE INTEL'};
 }
 if(s.mission==='clear'||!objectiveLocationKnown(s,replaying,omniscientReplay))return null;
 // Person markers use the authoritative known/last-observed objective
 // coordinate, not the possibly hidden live actor's location.
 const label=s.missionType==='rescue'?'SECURE PERSON':
   s.missionType==='capture'?'SECURE TARGET':
   s.missionType==='hold'?'SECURE POSITION':'SECURE';
 return {p:s.scenario.objective,height:9,label};
}

export function optionalIntelMarkers(s:Session):OptionalIntelItem[]{
 return (s.optionalIntel??[]).filter(item=>item.id!==s.primaryIntel?.id&&
   item.discovered&&!item.collectedBy);
}
