import {pointInExtraction} from './breach-extraction-zone.ts';
type Person={id:string;side:string;health:number;p:{x:number;y:number};carryingId?:string|null;carriedById?:string|null;surrendered?:boolean;deathAt?:number|null};
type Scene={started:boolean;scenario:{extract:{x:number;y:number}};operators:readonly Person[];pendingExtractionIds?:readonly string[]};
/** Presentation-only arrival edge tracking. No simulation state mutation. */
export function createExtractionArrivalTracker(){
 let initialized=false;
 let inside=new Set<string>();
 const offered=new Set<string>();
 return {
  observe(s:Scene):string[]{
   const mobile=s.operators.filter(a=>a.side==='blue'&&a.health>0&&a.deathAt==null);
   const present=new Set(mobile.filter(a=>pointInExtraction(a.p,s.scenario.extract)).map(a=>a.id));
   if(initialized&&s.started){
    for(const id of present)if(!inside.has(id))offered.add(id);
   }else offered.clear();
   for(const id of offered)if(!present.has(id)||s.pendingExtractionIds?.includes(id))offered.delete(id);
   inside=present;initialized=true;
   if(!s.started)return [];
   return [...offered].filter(id=>mobile.some(a=>a.id===id&&!a.carryingId&&!a.carriedById&&!a.surrendered));
  },
  dismiss(id:string){offered.delete(id);}
 };
}
