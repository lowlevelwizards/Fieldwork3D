/** After Action V2: immutable retrospective evidence projections.
 * No simulation changes, no invented ballistic coordinates or mission rewards.
 * Read-only post-mission use only; never consulted by live AI/intelligence.
 */
import type {MissionRecorder} from './breach-replay.ts';
import type {RecordedShot} from './breach-replay-ballistics.ts';
import {recordedHitAnatomy,type HitAnatomyV1} from './breach-hit-anatomy.ts';

export type ForensicPrecision='physical-hitbox'|'proxy'|'region-only'|'unknown';
export type ContactResolution='incapacitated'|'surrendered'|'unresolved';
export type ShotOutcome='miss'|'armor-stopped'|'shield-stopped'|'non-damaging'|'damaging'|'hit-unknown';
export type ReportShot={
  id:number;at:number;shooterId:string;targetId:string|null;
  outcome:ShotOutcome;down:boolean;region:string|null;
  /** Unknown side remains unknown for legacy records. The optional body-space
   * proxy is a categorical visualization hint, never a bullet-hole point. */
  anatomy:HitAnatomyV1|null;
  precision:ForensicPrecision;damage:number|null;
  weapon:string|null;caliber:string|null;receiver:string|null;
  /** Optional immutable historical game-state evidence, not a recomputed outcome. */
  ignitionEvidence?:RecordedShot['ignitionEvidence'];
};
export type ContributionEvidence={
 sourceKey:string;category:'combat'|'recon'|'support'|'objective';
 points:number;at:number;label:string;
};
export type OperatorAfterAction={
  id:string;name:string;rank:number;contribution:number;
  status:'active'|'wounded'|'heavy'|'incapacitated'|'unknown';
  /** Only explicit terminal recording evidence; older reports remain unchanged. */
  portraitCondition?:'deceased'|'stabilized';
  shots:number;hits:number;damagingHits:number;armorStops:number;shieldStops?:number;
  incapacitations:number;contactReports:number;
  doorsOpened:number|null;doorsForced:number|null;windowsTraversed:number|null;
  categories:{combat:number;recon:number;support:number;objective:number};
  contributions?:readonly ContributionEvidence[];
};
export type ContactAfterAction={
  id:string;name:string;side:'red'|'blue';
  resolution:ContactResolution;resolvedAt:number|null;
  firstSeenAt:number|null;shots:ReportShot[];finalShotId:number|null;
};
export type AfterActionReport={
  schemaVersion:2;duration:number;complete:boolean;
  limitations:readonly string[];shots:ReportShot[];
  operators:OperatorAfterAction[];hostiles:ContactAfterAction[];
  friendlyCasualties:ContactAfterAction[];
};
const byTime=(a:ReportShot,b:ReportShot)=>a.at-b.at||a.id-b.id;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
export const canonicalDistanceMeters=(worldUnits:number):number|null=>
  finite(worldUnits)&&worldUnits>=0?worldUnits/20:null;
/** The canonical geometry scale is 20 simulation units per metre.
 * Legacy report-only exports may lack a reliable distance metric; show —.
 */
export function shotOutcome(s:Pick<RecordedShot,
  'hit'|'healthBefore'|'healthAfter'|'surface'|'shieldStopped'>):ShotOutcome{
  if(!s.hit)return 'miss';
  if(!finite(s.healthBefore)||!finite(s.healthAfter))return 'hit-unknown';
  if(s.shieldStopped===true&&s.surface==='metal'&&s.healthBefore===s.healthAfter)return 'shield-stopped';
  if(s.healthAfter<s.healthBefore)return 'damaging';
  // A zero-health-change result alone does not prove armor protection.
  return s.surface==='metal'?'armor-stopped':'non-damaging';
}
export function viewShot(s:RecordedShot):ReportShot{
  const outcome=shotOutcome(s);
  const anatomy=recordedHitAnatomy(s);
  return {
    id:s.id,at:s.recordedAt,shooterId:s.shooterId,targetId:s.targetId,
    outcome,down:s.down,region:s.hit?s.hitRegion??null:null,
    anatomy,
    precision:anatomy?.source==='trajectory-proxy'?'proxy':
      anatomy?'region-only':'unknown',
    damage:finite(s.healthBefore)&&finite(s.healthAfter)?
      Math.max(0,s.healthBefore-s.healthAfter):null,
    weapon:s.secondaryWeaponAtFire??s.secondaryWeapon??s.weaponAtFire??null,
    caliber:s.nominalCaliberAtFire??null,
    receiver:s.secondaryWeaponAtFire??s.receiverAtFire??null,
    ...(s.ignitionEvidence?{ignitionEvidence:Object.freeze({...s.ignitionEvidence})}:{})
  };
}
type ReportEvent=MissionRecorder['events'][number];
function appendIndex<T>(index:Map<string,T[]>,id:string|null|undefined,item:T):void{
 if(id==null)return;
 const bucket=index.get(id);
 if(bucket)bucket.push(item);else index.set(id,[item]);
}
function indexReportEvidence(shots:ReportShot[],events:readonly ReportEvent[]){
 const byShooter=new Map<string,ReportShot[]>(),byTarget=new Map<string,ReportShot[]>();
 const resolutions=new Map<string,ReportEvent[]>(),spots=new Map<string,ReportEvent[]>(),
  notices=new Map<string,ReportEvent[]>(),actions=new Map<string,ReportEvent[]>();
 let structured=false;
 for(const shot of shots){
  appendIndex(byShooter,shot.shooterId,shot);
  appendIndex(byTarget,shot.targetId,shot);
 }
 for(const event of events){
  if(event.meta)structured=true;
  if(event.kind==='down'||event.kind==='surrender')appendIndex(resolutions,event.actor,event);
  if(event.kind==='intel'){
   appendIndex(notices,event.actor,event);
   if(event.meta?.action==='spot')appendIndex(spots,event.meta.targetId,event);
  }
  if(event.meta?.action){
   appendIndex(actions,event.actor,event);
   if(event.meta.contributorId!==event.actor)appendIndex(actions,event.meta.contributorId,event);
  }
 }
 return {byShooter,byTarget,resolutions,spots,notices,actions,structured};
}
function contactReviews(rec:MissionRecorder,side:'red'|'blue',
 index:ReturnType<typeof indexReportEvidence>):ContactAfterAction[]{
  const actors=(rec.manifest?.actors??[]).filter(a=>a.side===side);
  return actors.map(a=>{
    const resolved=(index.resolutions.get(a.id)??[]).slice()
      .sort((x,y)=>x.t-y.t||x.id-y.id)[0];
    const targetShots=index.byTarget.get(a.id)??[];
    const finalShot=resolved?.kind==='down'?
      targetShots.filter(s=>s.down).at(-1)??null:null;
    return {
      id:a.id,name:a.name,side,
      resolution:resolved?.kind==='down'?'incapacitated':
        resolved?.kind==='surrender'?'surrendered':'unresolved',
      resolvedAt:resolved?.t??null,
      firstSeenAt:(index.spots.get(a.id)??[]).slice()
        .sort((x,y)=>x.t-y.t||x.id-y.id)[0]?.t??null,
      shots:targetShots,finalShotId:finalShot?.id??null
    } satisfies ContactAfterAction;
  }).sort((a,b)=>
    (a.resolvedAt??Infinity)-(b.resolvedAt??Infinity)||
    a.id.localeCompare(b.id));
}
export function buildAfterActionReport(rec:MissionRecorder):AfterActionReport{
  const shots=rec.ballistics.shots.map(viewShot).sort(byTime);
  // Report-local indexes only: never cached across recordings or read by GO.
  const index=indexReportEvidence(shots,rec.events);
  const hostiles=contactReviews(rec,'red',index);
  const allFriendly=contactReviews(rec,'blue',index);
  const hostileIds=new Set(hostiles.map(c=>c.id));
  const finalById=new Map((rec.frames.at(-1)?.actors??[]).map(a=>[a.id,a]));
  // A physically extracted member is intentionally absent from final live
  // frames. Only a structured extraction event authorizes using that
  // person's last actual historical frame for their end-of-service status.
  // Legacy recordings without physical evacuation evidence stay unknown.
  const missingExtracted=new Set<string>();
  for(const event of rec.events){
    if(event.meta?.action!=='individual-extraction')continue;
    const id=event.actor??event.meta.contributorId;
    if(id&&!finalById.has(id))missingExtracted.add(id);
  }
  // Walk the history backwards once, resolving only explicitly extracted
  // actors. The first occurrence is their last actual recorded frame.
  for(let i=rec.frames.length-2;i>=0&&missingExtracted.size;i--){
    for(const actor of rec.frames[i].actors){
      if(!missingExtracted.delete(actor.id))continue;
      finalById.set(actor.id,actor);
    }
  }
  // "SQUAD" in the Combat tab includes recoverable wounded survivors,
  // not only operators who were incapacitated in this recording.
  const friendlyCasualties=allFriendly.filter(c=>{
    const status=finalById.get(c.id);
    return c.resolution==='incapacitated'||
      (status!==undefined&&
       (status.health<4||status.injuryStage>0))||
      c.shots.some(shot=>shot.outcome==='damaging');
  });
  const operators=(rec.manifest?.actors??[])
    .filter(a=>a.side==='blue').map(a=>{
      const fired=index.byShooter.get(a.id)??[];
      const status=finalById.get(a.id);
      const downed=fired.filter(s=>s.down&&s.targetId&&hostileIds.has(s.targetId));
      const notices=index.notices.get(a.id)??[];
      // Never score the same identified contact repeatedly for spot flicker.
      const targets=new Set(notices.filter(e=>e.meta?.action==='spot'&&
        e.meta.targetId).map(e=>e.meta!.targetId));
      const intel=targets.size+notices.filter(e=>!e.meta?.targetId).length;
      const damaging=fired.filter(s=>s.outcome==='damaging').length;
      const armor=fired.filter(s=>s.outcome==='armor-stopped').length;
      const shield=fired.filter(s=>s.outcome==='shield-stopped').length;
      const combat=downed.length*12+damaging*2+armor+shield;
      const recon=intel*2;
      // Do not infer successful interactions from prose-only legacy door events.
      const actions=index.actions.get(a.id)??[];
      const count=(kind:string)=>actions.filter(e=>e.meta?.action===kind).length;
      const doorsOpened=count('door-open'),doorsForced=count('door-forced');
      const windowsTraversed=count('window-traverse');
      const support=doorsOpened*2+doorsForced*4+windowsTraversed*3;
      const objective=count('objective-secure')*8;
      const categories={combat,recon,support,objective};
      // Source awards use the same objects and weights as category totals.
      const awards=new Map<string,ContributionEvidence>();
      const award=(category:ContributionEvidence['category'],
        sourceKey:string,at:number,points:number,label:string)=>{
        if(!Number.isFinite(at)||points<=0)return;
        const key=category+':'+sourceKey,old=awards.get(key);
        awards.set(key,{sourceKey,category,points:(old?.points??0)+points,
          at,label:old?old.label+' / '+label:label});
      };
      for(const shot of downed)
        award('combat','shot:'+shot.id,shot.at,12,'HOSTILE INCAPACITATED');
      for(const shot of fired){
        if(shot.outcome==='damaging')
          award('combat','shot:'+shot.id,shot.at,2,'DAMAGING HIT');
        if(shot.outcome==='armor-stopped'||shot.outcome==='shield-stopped')
          award('combat','shot:'+shot.id,shot.at,1,shot.outcome==='shield-stopped'?'SHIELD STOP':'ARMOR STOP');
      }
      const seen=new Set<string>();
      for(const event of notices){
        const targetId=event.meta?.targetId;
        if(targetId){
          if(event.meta?.action!=='spot'||seen.has(targetId))continue;
          seen.add(targetId);
        }
        award('recon','battle:'+event.id,event.t,2,
          targetId?'DISTINCT CONTACT SPOTTED':'INTELLIGENCE REPORTED');
      }
      const supported:Record<string,[ContributionEvidence['category'],number,string]>={
        'door-open':['support',2,'DOOR OPENED'],
        'door-forced':['support',4,'DOOR FORCED'],
        'window-traverse':['support',3,'WINDOW TRAVERSED'],
        'objective-secure':['objective',8,'OBJECTIVE SECURED']
      };
      for(const event of actions){
        const action=event.meta?.action,entry=action?supported[action]:undefined;
        if(entry)award(entry[0],'battle:'+event.id,event.t,entry[1],entry[2]);
      }
      const contributions=[...awards.values()].sort((a,b)=>
        a.at-b.at||a.sourceKey.localeCompare(b.sourceKey));
      const injury=status?.injuryStage;
      const portraitCondition=status?.deathAt!=null?'deceased' as const:
        status?.medical?.wounds.some(w=>w.stabilized)&&status.medical.wounds.every(w=>w.stabilized||w.bleeding===0)?'stabilized' as const:undefined;
      return {
        id:a.id,name:a.name,rank:0,contribution:combat+recon+support+objective,
        status:!status?'unknown':status.health<=0?'incapacitated':
          injury===2?'heavy':injury===1?'wounded':'active',
        ...(portraitCondition?{portraitCondition}:{}),
        shots:fired.length,hits:fired.filter(s=>
          s.outcome==='damaging'||s.outcome==='armor-stopped'||s.outcome==='shield-stopped'||
          s.outcome==='non-damaging').length,
        damagingHits:damaging,armorStops:armor,...(shield?{shieldStops:shield}:{}),incapacitations:downed.length,
        contactReports:intel,doorsOpened:index.structured?doorsOpened:null,
        doorsForced:index.structured?doorsForced:null,
        windowsTraversed:index.structured?windowsTraversed:null,
        categories,contributions
      } satisfies OperatorAfterAction;
    }).sort((a,b)=>b.contribution-a.contribution||a.id.localeCompare(b.id));
  // Competition ranks truthfully reflect equal contribution scores.
  // Stable ID ordering only determines display order within a tie.
  operators.forEach((op,i)=>{
    op.rank=i>0&&op.contribution===operators[i-1].contribution?
      operators[i-1].rank:i+1;
  });
  return {
    schemaVersion:2,duration:rec.duration,complete:rec.completeness.complete,
    limitations:[
      'Legacy hit regions are categorical, not physically localized.',
      'Older recordings do not contain body-side evidence; current lateral estimates use a shadow trajectory proxy, not a physical hitbox.',
      'Door and window successes require structured events for reliable attribution.'
    ],
    shots,operators,hostiles,friendlyCasualties
  };
}
