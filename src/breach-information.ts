/** B3: game information is not live sight, route authority or recovered evidence. */
import type {Pt} from './breach-plan.ts';
import type {Door} from './breach-core.ts';
import type {Site} from './breach-site.ts';
export type InformationMarker={id:number;at:number;authorId:string;p:Pt};
export type InspectionClue='INTERIOR SPACE'|'CIRCULATION SPACE'|'UNCLASSIFIED';
export type InspectionReport={doorId:string;at:number;authorId:string;p:Pt;clue:InspectionClue};
export type InformationState={markers:InformationMarker[];reports:InspectionReport[];doorObservedAt:Record<string,number>};
export const MAX_INFORMATION_MARKERS=96;
export const MAX_INSPECTION_REPORTS=96;
export const MARK_SECONDS=.65;
export const INSPECTION_SECONDS=1.25;
export const emptyInformation=():InformationState=>({markers:[],reports:[],doorObservedAt:{}});
export function copyInformation(v:InformationState):InformationState{
 return {markers:v.markers.map(m=>({...m,p:{...m.p}})),reports:v.reports.map(r=>({...r,p:{...r.p}})),doorObservedAt:{...v.doorObservedAt}};
}
export function informationVisible(record:{authorId:string;at:number},at:number,personal=false,observerId?:string):boolean{
 return Number.isFinite(record.at)&&record.at>=0&&record.at<=at&&(!personal||!!observerId&&record.authorId===observerId);
}
export function markLocation(info:InformationState,marker:InformationMarker):boolean{
 if(info.markers.length>=MAX_INFORMATION_MARKERS||info.markers.some(m=>m.id===marker.id)||
 !Number.isFinite(marker.p.x)||!Number.isFinite(marker.p.y)||!Number.isFinite(marker.at)||marker.at<0||!marker.authorId)return false;
 info.markers.push({...marker,p:{...marker.p}});return true;
}
/** One broad authored game-space clue, never an actor, objective or optical simulation. */
export function inspectionClue(site:Site|undefined,door:Door):InspectionClue{
 if(!site)return 'UNCLASSIFIED';
 const x=(door.a.x+door.b.x)/2,y=(door.a.y+door.b.y)/2;
 const rooms=site.rooms.filter(r=>x>=r.x-1&&x<=r.x+r.w+1&&y>=r.y-1&&y<=r.y+r.h+1);
 if(!rooms.length||rooms.some(r=>r.kind!==rooms[0].kind))return 'UNCLASSIFIED';
 return rooms[0].kind==='hall'?'CIRCULATION SPACE':'INTERIOR SPACE';
}
export function recordInspection(info:InformationState,report:InspectionReport):void{
 if(!report.doorId||!report.authorId||!Number.isFinite(report.at)||report.at<0||
 !Number.isFinite(report.p.x)||!Number.isFinite(report.p.y))return;
 const prior=info.reports.findIndex(r=>r.doorId===report.doorId&&r.authorId===report.authorId);
 if(prior>=0){
  if(info.reports[prior].at>report.at)return;
  info.reports.splice(prior,1);
 }
 if(info.reports.length>=MAX_INSPECTION_REPORTS)info.reports.shift();
 info.reports.push({...report,p:{...report.p}});
}
export function informationAge(at:number,now:number):string{
 return Number.isFinite(at)&&at<=now?Math.floor(now-at)+'s AGO':'TIME UNKNOWN';
}
