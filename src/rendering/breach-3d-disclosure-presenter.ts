/** Unified presentation disclosure. Never modifies simulation knowledge.
 * In particular, physical camera cutaways cannot reveal unseen objects.
 */
import {liveVisibility,liveBodyVisible,isDetected,type Session,type TeamActor} from '../breach-game.ts';
import {friendlyTransportVisible} from '../breach-transport-custody.ts';
import {objectiveLocationKnown} from '../breach-objective-intel.ts';
import type {Door,Pt} from '../breach-core.ts';
import type {CivilianActor} from '../breach-civilian-types.ts';
import {replayActorDisclosed,replayCivilianDisclosed,recordedReplayKnowledge,
 type ReplayDisclosure} from '../breach-replay-visibility.ts';
import {civilianPresentationVisible,escortedCivilianVisible}
 from '../breach-civilian-visibility.ts';
import {personalDecorVisible,personalGroundEvidenceAt} from '../breach-replay-personal-visibility.ts';
import {architecturalOpeningKnown} from '../breach-presentation.ts';
import {accessibleExteriorWall} from '../breach-site-footprint.ts';
import type {WideOpening} from '../breach-site.ts';

export function presentActor(s:Session,a:TeamActor,omniscient:boolean,
 policy:ReplayDisclosure|null):boolean{
 // A genuine active custody relationship is squad-visible, matching the
 // existing escorted-civilian exception. Archived films lacking custody
 // evidence cannot retroactively reveal a future captured subject.
 if(a.side==='red'&&a.health>0&&a.restrained===true&&
    a.escortLeaderId&&s.operators.some(o=>o.id===a.escortLeaderId&&
      o.side==='blue'&&o.health>0))return true;
 if(friendlyTransportVisible(a,s.operators))return true;
 if(policy)return replayActorDisclosed(s,a,policy);
 // A live game has no historical sample. Keep its authoritative current
 // actor sight separate from replay's intentionally fail-closed evidence.
 return omniscient||a.side==='blue'||(a.health>0?
   isDetected(s,a):liveBodyVisible(s,a.p));
}
export function presentCivilian(s:Session,c:CivilianActor,omniscient:boolean,
 policy:ReplayDisclosure|null):boolean{
 // In both live and replay, an actual (historically restored) escort is
 // squad knowledge until STOP or separation. Do not substitute live LOS
 // for a replay frame that never contained custody.
 if(escortedCivilianVisible(c)||friendlyTransportVisible(c,s.operators))return true;
 if(policy){
   if(policy.mode==='full')return true;
   if(policy.mode==='operator')return replayCivilianDisclosed(s,c.id,policy);
   // Historical squad films with a knowledge sample use it exclusively.
   // Older films may have a recorded per-civilian visibleAtCapture value;
   // never fill a missing historical sample with present-time live LOS.
   return recordedReplayKnowledge(s)?
     replayCivilianDisclosed(s,c.id,policy):c.replayVisible===true;
 }
 // An omniscient tactical view already grants model disclosure. Avoid
 // calculating a sight ray that civilianPresentationVisible would discard.
 return omniscient||civilianPresentationVisible(c,false,
   false,c.health<=0?liveBodyVisible(s,c.p):liveVisibility(s,c.p));
}
export function presentDecor(s:Session,detail:{
 position:Pt;microKey:string;fineKey:string
},omniscient:boolean,bodycam:boolean,
 evidence:ReadonlySet<string>|null,
 visibleAt?:(p:Pt)=>boolean):boolean{
 const p=detail.position;
 // Historical personal snapshots must not perform a NEW live LOS query.
 // This also avoids filling the tactical sight cache while replay seeking.
 if(bodycam)return personalDecorVisible(false,true,evidence,p);
 return personalDecorVisible(omniscient||s.seenGround.has(detail.microKey)||
  s.seenGround.has(detail.fineKey)||
   (visibleAt?visibleAt(p):liveVisibility(s,p)),false,evidence,p);
}
export type DoorPresentationInput={
 door:Door;personal:boolean;omniscient:boolean;directlyObserved:boolean;
 observed:{openFraction:number;glassShattered:boolean;wedged:boolean;chargePrepared?:boolean}|null;
 rememberedOpen:number;rememberedGlass:boolean|undefined;
 rememberedWedge?:boolean;rememberedCharge?:boolean;
 replayFraction:number|undefined;previousFraction:number|undefined;
 renderAlpha:number|undefined;replaying:boolean;hasRenderFrame:boolean;
};
export function resolveDoorPresentation(x:DoorPresentationInput){
 const direct=!x.personal&&(x.omniscient||x.directlyObserved);
 const actual=x.door.openFraction??(x.door.open?1:0);
 const fraction=x.personal?(x.observed?.openFraction??0):
  direct?actual:x.rememberedOpen;
 const shown=x.personal?fraction:direct?(x.replayFraction??fraction):fraction;
 const prior=!x.replaying&&direct?x.previousFraction:undefined;
 const alpha=Math.max(0,Math.min(1,x.renderAlpha??1));
 const draw=prior===undefined?shown:prior+(shown-prior)*alpha;
 const glassVisible=x.personal?!(x.observed?.glassShattered??false):
  x.replaying||x.hasRenderFrame?!(direct?!!x.door.glassShattered:false):
  !(direct?!!x.door.glassShattered:(x.rememberedGlass??false));
 const wedgeVisible=x.personal?!!x.observed?.wedged:
  direct?!!x.door.wedged:!!x.rememberedWedge;
 const chargeVisible=x.personal?!!x.observed?.chargePrepared:direct?!!x.door.chargePrepared:!!x.rememberedCharge;
 return {fraction:draw,glassVisible,wedgeVisible,chargeVisible,remember:direct};
}

/** Historical personal disclosure applies to all camera lenses. Known public
 * architecture remains available; unseen interior thresholds require the
 * selected observer's recorded fine/micro ground evidence.
 */
export function presentArchitecturalOpening(s:Session,opening:WideOpening,
 omniscient:boolean,policy:ReplayDisclosure|null,
 evidence:ReadonlySet<string>|null,
 visibleAt?:(p:Pt)=>boolean):boolean{
 if(policy?.mode!=='operator')return architecturalOpeningKnown(s,opening,omniscient,visibleAt);
 if(s.intel.mode==='full-view'||s.intel.mode==='floor-plan')return true;
 if(s.intel.mode==='exterior-known'&&
   accessibleExteriorWall(s.site??undefined,opening))return true;
 const dx=opening.b.x-opening.a.x,dy=opening.b.y-opening.a.y;
 const length=Math.hypot(dx,dy);
 if(length<.001)return false;
 const mx=(opening.a.x+opening.b.x)/2,my=(opening.a.y+opening.b.y)/2;
 const nx=-dy/length,ny=dx/length;
 return [-1,1].some(sign=>personalGroundEvidenceAt(evidence,{
  x:mx+nx*8*sign,y:my+ny*8*sign
 }));
}
/** A fallback rescue mesh has no archived civilian identity: never reconstruct
 * it in historical squad/personal films from contemporary live sight.
 */
export function presentUnrecordedRescueMarker(s:Session,omniscient:boolean,
 policy:ReplayDisclosure|null):boolean{
 if(policy)return policy.mode==='full';
 // Omniscient building visibility does not grant mission-target intel.
 // A missing field is an archived/legacy session, retaining live LOS behavior.
 return (objectiveLocationKnown(s)||(!s.objectiveIntel&&liveVisibility(s,s.rescue!.p)))&&
   (omniscient||liveVisibility(s,s.rescue!.p));
}
/** Shared transient-geometry disclosure for all Three.js camera modes. */
export function presentTransientEvidence(p:Pt,omniscient:boolean,
 personal:boolean,visibleAt:(point:Pt)=>boolean):boolean{
 return !personal&&(omniscient||visibleAt(p));
}

/** An observed actor is not proof of their dropped weapon's location.
 * Both boards use current point sight in live/squad view; old personal
 * films have no weapon-position evidence and remain conservative. */
export function presentDroppedFirearm(s:Session,item:{ownerId:string;p:Pt},
 omniscient:boolean,policy:ReplayDisclosure|null,visibleAt:(p:Pt)=>boolean):boolean{
 if(policy?.mode==='operator')return false;
 if(policy?.mode==='full'||omniscient)return true;
 if(policy?.mode==='squad'){
  const owner=s.operators.find(a=>a.id===item.ownerId);
  if(!owner||!presentActor(s,owner,false,policy))return false;
 }
 return visibleAt(item.p);
}
