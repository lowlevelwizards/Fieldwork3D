/** SD4 offline human-use audit, independent of squad spawn and combat orders. */
import type {Site,Room,BuildingArchetype} from '../breach-site.ts';
import type {Pt} from '../breach-core.ts';
import {roomContainsRectangle,roomContainsPoint} from './room-footprint.ts';
import {walkingNetwork,networkRoute,circulationOwner,circulationClass} from './circulation-network.ts';
type Profile={name:string;stops:readonly (readonly string[])[];scope:'unit'|'public'|'staff';entry?:boolean};
const profiles:Record<BuildingArchetype,readonly Profile[]>={
 house:[{name:'resident',scope:'unit',entry:true,stops:[['living','studio'],['kitchen'],['bedroom','studio'],['bathroom','half-bath']]}],
 townhouse:[{name:'resident',scope:'unit',entry:true,stops:[['living'],['kitchen'],['bedroom'],['bathroom','half-bath']]}],
 apartment:[{name:'resident',scope:'unit',entry:true,stops:[['living','studio'],['kitchen'],['bedroom','studio'],['bathroom']]}],
 retail:[{name:'customer',scope:'public',entry:true,stops:[['sales'],['checkout']]},{name:'restock',scope:'staff',stops:[['stockroom','storage'],['sales']]}],
 office:[{name:'visitor',scope:'public',entry:true,stops:[['reception','lobby'],['meeting','office']]},{name:'staff',scope:'staff',stops:[['office','cubicles'],['meeting','break']]}],
 garage:[{name:'customer',scope:'public',entry:true,stops:[['reception','waiting'],['waiting','reception']]},{name:'mechanic',scope:'staff',stops:[['parts','storage'],['bay','workshop']]}],
 warehouse:[{name:'shipping',scope:'staff',stops:[['loading'],['storage'],['packing','loading']]}],
 restaurant:[{name:'patron',scope:'public',entry:true,stops:[['dining'],['restroom','bathroom']]},{name:'kitchen staff',scope:'staff',stops:[['pantry','service'],['kitchen'],['service','dining']]}],
 motel:[{name:'guest',scope:'unit',entry:true,stops:[['guest'],['bathroom']]},{name:'housekeeping',scope:'staff',stops:[['laundry','maintenance'],['hallway','lobby']]}],
 utility:[{name:'maintenance',scope:'staff',stops:[['service','maintenance'],['equipment'],['control']]}],
 clinic:[{name:'patient',scope:'public',entry:true,stops:[['reception'],['waiting','lobby'],['exam','treatment']]},{name:'clinical staff',scope:'staff',stops:[['supply','storage','staff'],['exam','treatment']]}]
};
export type ScopedJourneyLeg={profile:string;owner:string;from:string;to:string;status:'ok'|'missing-function'|'blocked-destination'|'unreachable';length?:number;detour?:number;privateTransit?:string[];foreignTransit?:string[];topologicalLength?:number;topologicalPrivateTransit?:string[]};
export type ScopedJourneyAudit={legs:ScopedJourneyLeg[];profiles:number;attempted:number;completed:number;budgetExhausted:boolean};
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const samples=(r:Room)=>[.5,.28,.72].flatMap(y=>[.5,.28,.72].map(x=>({x:r.x+r.w*x,y:r.y+r.h*y}))).filter(p=>roomContainsRectangle(r,{...p,w:0,h:0},8));
const shared=(r:Room)=>!r.unitId;
export function inspectScopedJourneys(site:Site,canStand:(p:Pt)=>boolean,findRoute:(a:Pt,b:Pt)=>readonly Pt[],maxLegs=14,maxSearches=32):ScopedJourneyAudit{
 const result:ScopedJourneyAudit={legs:[],profiles:0,attempted:0,completed:0,budgetExhausted:false};
 if(!site.archetype)return result;
 const network=walkingNetwork(site);let searches=0;
 const entryRooms=network.entryRooms.map(id=>site.rooms.find(r=>r.id===id)!).filter(Boolean);
 const front=site.doors.find(d=>d.id==='FRONT');
 const frontPoint=front?{x:(front.a.x+front.b.x)/2,y:(front.a.y+front.b.y)/2}:site.entrance;
 const entry=entryRooms.sort((a,b)=>distance({x:a.x+a.w/2,y:a.y+a.h/2},frontPoint)-distance({x:b.x+b.w/2,y:b.y+b.h/2},frontPoint))[0];
 const point=(r:Room)=>samples(r).find(canStand);
 for(const profile of profiles[site.archetype]){
  const scopes=profile.scope==='unit'?[...new Set(site.rooms.filter(r=>r.purpose==='guest'||r.purpose==='living'||r.purpose==='studio').map(circulationOwner))].slice(0,3):['SHARED'];
  for(const owner of scopes){
   result.profiles++;
   const inScope=(r:Room)=>profile.scope==='unit'?circulationOwner(r)===owner:shared(r)||profile.scope==='public'&&r.purpose==='exam';
   let fromRoom:Room|undefined=profile.entry?entry:undefined;
   let from=fromRoom?point(fromRoom):undefined;
   for(const roles of profile.stops){
    if(result.attempted>=maxLegs||searches>=maxSearches){result.budgetExhausted=true;return result;}
    const candidates=site.rooms.filter(r=>inScope(r)&&roles.includes(r.purpose??''));
    const leg:ScopedJourneyLeg={profile:profile.name,owner,from:fromRoom?.id??'origin',to:roles.join('|'),status:'missing-function'};
    result.attempted++;
    if(!candidates.length){result.legs.push(leg);continue;}
    const points=candidates.flatMap(r=>samples(r).filter(canStand).map(p=>({r,p})));
    if(!points.length){leg.status='blocked-destination';result.legs.push(leg);continue;}
    if(!from||!fromRoom){
     fromRoom=points[0].r;from=points[0].p;
     leg.to=fromRoom.id;leg.status='ok';leg.length=0;result.completed++;result.legs.push(leg);continue;
    }
    const start=from;
    const ranked=points.sort((a,b)=>distance(start,a.p)-distance(start,b.p)||a.r.id.localeCompare(b.r.id));
    leg.status='unreachable';
    for(const target of ranked.slice(0,3)){
     if(searches>=maxSearches){result.budgetExhausted=true;break;}
     searches++;
     const route=distance(start,target.p)<.01?[target.p]:findRoute(start,target.p);
     if(!route.length||distance(route[route.length-1],target.p)>2)continue;
     const chain=[start,...route];
     const touched=new Set<string>();let length=0;
     for(let i=1;i<chain.length;i++){
      const a=chain[i-1],b=chain[i],d=distance(a,b);length+=d;
      const n=Math.max(1,Math.ceil(d/8));
      for(let j=0;j<=n;j++){
       const p={x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n};
       const r=site.rooms.find(r=>roomContainsPoint(r,p));if(r)touched.add(r.id);
      }
     }
     touched.delete(fromRoom.id);touched.delete(target.r.id);
     const topology=networkRoute(network,fromRoom.id,target.r.id);
     leg.status='ok';leg.to=target.r.id;leg.length=Math.round(length*10)/10;
     leg.detour=Math.round(length/Math.max(1,distance(start,target.p))*100)/100;
     leg.privateTransit=[...touched].filter(id=>circulationClass(site.rooms.find(r=>r.id===id)!)==='private');
     leg.foreignTransit=[...touched].filter(id=>{const r=site.rooms.find(r=>r.id===id)!;return !!r.unitId&&circulationOwner(r)!==circulationOwner(fromRoom!)&&circulationOwner(r)!==circulationOwner(target.r);});
     leg.topologicalLength=topology?.length;leg.topologicalPrivateTransit=topology?.privateTransit;
     fromRoom=target.r;from=target.p;result.completed++;break;
    }
    result.legs.push(leg);
   }
  }
 }
 return result;
}
