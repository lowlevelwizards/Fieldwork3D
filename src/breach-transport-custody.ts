/** CT1: reciprocal custody is shared across operator and neutral casualties.
 * Mission eligibility, knowledge and reach are checked by callers before
 * acquisition. No physical position is written here. */
import type {TransportMode} from './breach-casualty-transport.ts';
import type {RetentionTransitionState} from './breach-weapon-retention-transition.ts';
export type TransportCarrier={id:string;health:number;carryingId:string|null;
 transportLatched?:boolean;transportArmed?:boolean;carriedById?:string|null;transportContact?:unknown;dragTrail?:unknown;
 retentionTransition?:RetentionTransitionState};
export type TransportPatient={id:string;health:number;carriedById:string|null;
 transportMode?:TransportMode|null;carryingId?:string|null};
export function canAcquireTransport(c:TransportCarrier,p:TransportPatient){
 return c.id!==p.id&&c.health>0&&p.health<=0&&!c.carriedById&&!p.carryingId&&
  (!c.carryingId||c.carryingId===p.id)&&(!p.carriedById||p.carriedById===c.id);
}
export function hasTransportLink(c:TransportCarrier,p:TransportPatient){
 return c.carryingId===p.id&&p.carriedById===c.id;
}
export function acquireTransport(c:TransportCarrier,p:TransportPatient,mode:TransportMode){
 if(!canAcquireTransport(c,p))return false;
 c.carryingId=p.id;c.transportArmed=false;p.carriedById=c.id;p.transportMode=mode;return true;
}
export function releaseTransport(c:TransportCarrier,p?:TransportPatient|null){
 if(!c.carryingId)return false;
 if(p&&c.carryingId!==p.id)return false;
 if(p?.carriedById===c.id){p.carriedById=null;p.transportMode=null;}
 c.carryingId=null;c.transportLatched=false;c.transportArmed=false;c.transportContact=undefined;c.dragTrail=undefined;
 // Custody release owns the end of transport's hands-free request. Preserve
 // the current weight for the existing fixed-step reverse transition, and
 // never invent or retrieve an unslung weapon that is physically elsewhere.
 if(c.retentionTransition)c.retentionTransition={...c.retentionTransition,desired:null};
 return true;
}

/** Presentation and replay may disclose the actual patient of a living
 * friendly carrier, regardless of cone or patient-center occlusion. A
 * stale one-way link or hostile carrier is never a visibility grant. */
export function friendlyTransportVisible(p:TransportPatient,operators:readonly (TransportCarrier&{side:string})[]):boolean{
 return p.health<=0&&!!p.carriedById&&operators.some(c=>c.side==='blue'&&c.health>0&&hasTransportLink(c,p));
}
