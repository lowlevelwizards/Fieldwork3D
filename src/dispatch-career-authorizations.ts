import {clampCareer,advanceCareerMerit,eligibleCareerGate} from './career-progression-core.ts';
import {GRADE_CONSEQUENCES,type GradedOperation} from './breach-operation-grade.ts';
/** Permanent individual capabilities from verified conduct; legacy rights are grandfathered. */
import type {ConductReceipt} from './dispatch-operational-assessment.ts';
type Kind='equipment'|'weapon-preset'|'secondary-model'|'attachment'|'field'|'shield'|'night-vision';
const g=(kind:Kind,...ids:string[])=>ids.map(id=>kind+':'+id);
const cap=(id:string,label:string,detail:string,keys:string[],standing=40,team=0)=>({id,label,detail,keys,standing,team});
export const CAPABILITIES=[
 cap('trauma','Expanded medical care','More treatment supplies for serious wounds.',g('equipment','medical-trauma')),
 cap('weapon-light','Weapon-mounted illumination','Hands-free illumination with compatible equipment.',g('attachment','light-compact')),
 cap('shotgun','Shotguns','New primary family.',[...g('equipment','primary-shotgun'),...g('weapon-preset','r870-police-wood','r870-police-synthetic'),...g('attachment','sling-traditional','sling-two-point')]),
 cap('team-3','Three-officer deployment','Four roster positions and three deployable officers.',[],45,1),
 cap('helmet','Ballistic helmets','Protective head equipment.',g('equipment','head-helmet')),
 cap('load-carriage','Expanded load carriage','More carrying capacity and burden.',g('equipment','rig-light','belt-battle','backpack-day')),
 cap('door-control','Door control','Door wedges.',[...g('equipment','utility-wedge'),...g('field','wedge')]),
 cap('entry-tools','Pry tool','Additional manual entry interaction.',g('equipment','utility-pry')),
 cap('cutters','Cutting tool','Additional interaction with compatible mesh and gate objects.',g('equipment','utility-cutter')),
 cap('smg','Compact primary weapons','SMG family and variants.',[...g('equipment','primary-smg'),...g('weapon-preset','hk-mp5a2','hk-mp5a3')],50),
 cap('flash','Diversion devices','Flashbang purchase and issue.',[...g('equipment','tactical-flash'),...g('field','flashbang')],50),
 cap('reflex','Reflex optics','Compatible reflex optics and mounts.',g('attachment','optic-reflex','optic-hk-claw'),50),
 cap('team-4','Four-officer deployment','Six roster positions and four deployable officers.',[],50,2),
 cap('plate','Rifle-rated protection','Plate carriers.',g('equipment','armor-carrier'),50),
 cap('shield','Handheld protection','Ballistic shields.',g('shield','shield'),55),
 cap('camera','Remote observation','Inspection cameras.',g('equipment','utility-camera'),55),
 cap('carbine','Carbines','Compact carbine family.',[...g('equipment','primary-carbine'),...g('weapon-preset','ar-m4a1','g36-c-classic','ar-mk18')],55),
 cap('handling','Weapon handling accessories','Compatible stock, grip and sling choices.',g('attachment','sling-single-point','foregrip-handstop','foregrip-vertical','stock-compact','stock-extended','muzzle-hider','muzzle-brake'),55),
 cap('smoke','Smoke devices','Smoke equipment.',[...g('equipment','tactical-smoke'),...g('field','smoke')],55),
 cap('team-6','Six-officer deployment','Nine roster positions and six deployable officers.',[],55,3),
 cap('specialist-entry','Mechanical ram','Heavy reusable entry tool.',g('equipment','utility-breach'),60),
 cap('charge','Specialist door utility','Finite door utility inventory.',g('field','door-charge'),60),
 cap('rifle','Full-length rifles','Rifle family and variants.',[...g('equipment','primary-rifle'),...g('weapon-preset','ar-m16a4','g36-k-dual','g36-ka4','g36-service')],60),
 cap('magnification','Magnified optics','Compatible magnified optics.',g('attachment','optic-magnified'),60),
 cap('sound','Sound reduction','Compatible sound-reduction equipment.',g('attachment','muzzle-suppressor'),60),
 cap('night','Night observation','Monocular night vision and carrier.',[...g('equipment','utility-nvg'),...g('night-vision','monocular')],60),
 cap('ir','Infrared illumination','Compatible infrared illumination.',g('equipment','utility-ir'),60),
 cap('markers','Persistent light markers','Finite game annotation markers.',g('field','chem-light'),60),
 cap('team-8','Eight-officer deployment','Twelve roster positions and eight deployable officers.',[],65,4),
 cap('dual-night','Advanced night observation','Dual-tube night vision.',g('night-vision','dual-tube'),65),
 cap('visible-laser','Visible aiming devices','Optional red or green game aiming cue.',g('attachment','laser-red','laser-green'),60),
 cap('ir-laser','Infrared aiming devices','Optional NVG-only game aiming cue.',g('attachment','laser-ir'),65),
 cap('shotgun-variants','Expanded shotgun catalog','Additional configurations of the issued family.',g('weapon-preset','r870-police-extended','r870-tactical-magpul','r870-mcs-cqb'),45),
 cap('advanced-carriage','Expanded carrying choices','Additional rigs, belts and packs.',g('equipment','rig-full','belt-padded','backpack-panel','backpack-assault'),50),
 cap('compact-variants','Additional compact models','Additional compact weapon catalog choices.',g('weapon-preset','hk-mp5k','hk-mp5k-pdw','hk-mp5sd3','hk-mp5sd2'),50)
];
export const BASELINE_EXTRA=new Set([...g('equipment','belt-light','legs-light','hands-gloves','feet-light','utility-radio','top-uniform','feet-boots','feet-hiking-boots','head-bump','backpack-hydration','feet-leather','belt-none'),...g('secondary-model','glock-g26','glock-g19x','glock-g19-gen5-mos')]);
/** Stable cost groups: new receipts remain verifiable even if roadmap order changes. */
export const AUTHORIZATION_COST=12;
const EARLY_CAPABILITIES=new Set(['trauma','shotgun','team-3','weapon-light','helmet','smg','load-carriage','team-4','carbine']);
const INTERMEDIATE_CAPABILITIES=new Set(['door-control','plate','flash','reflex','handling','rifle','shield','night','team-6','camera','entry-tools','cutters','smoke']);
const MINOR_CAPABILITIES=new Set(['shotgun-variants','advanced-carriage','compact-variants']);
export function authorizationCost(id:string){return MINOR_CAPABILITIES.has(id)?6:EARLY_CAPABILITIES.has(id)?12:INTERMEDIATE_CAPABILITIES.has(id)?16:20;}
export const AUTHORIZATION_PRIORITY:readonly string[]=["trauma","shotgun","team-3","load-carriage","weapon-light","helmet","shotgun-variants","smg","team-4","carbine","advanced-carriage","compact-variants","door-control","plate","reflex","handling","flash","rifle","shield","night","team-6","camera","entry-tools","cutters","smoke","specialist-entry","charge","magnification","sound","ir","markers","team-8","dual-night","visible-laser","ir-laser"];
const AUTHORIZATION_PREREQUISITES:Readonly<Record<string,readonly string[]>>={
 'team-4':['team-3'],'team-6':['team-4'],'team-8':['team-6'],
 'smg':['shotgun'],'carbine':['smg'],'rifle':['carbine'],
 'shotgun-variants':['shotgun'],'advanced-carriage':['load-carriage'],'compact-variants':['smg'],
 'plate':['helmet'],'dual-night':['night'],'ir':['night'],'ir-laser':['night']
};
export const authorizationRoadmap=()=>AUTHORIZATION_PRIORITY.map(id=>CAPABILITIES.find(c=>c.id===id)!);
function nextAuthorization(a:AuthorizationState){
 return authorizationRoadmap().find(c=>!a.earned.includes(c.id)&&
  (AUTHORIZATION_PREREQUISITES[c.id]??[]).every(id=>a.earned.includes(id)));
}

export type AuthorizationState=Readonly<{version:1|2;earned:readonly string[];credit:number;legacySuccessful:number}>;
type AuthorizationReceiptFields=Readonly<{earned:string|null;creditBefore:number;creditAfter:number;change:number}>;
export type AuthorizationReceipt=AuthorizationReceiptFields&({version:1}|{version:2;additionalEarned:string|null});
export function authorizationReceiptIds(a:AuthorizationReceipt|undefined):string[]{
 return a?.earned?[a.earned,...(a.version===2&&a.additionalEarned?[a.additionalEarned]:[])]:[];
}
const whole=(n:unknown,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validAuthorizationState(v:unknown):v is AuthorizationState{
 if(!v||typeof v!=='object')return false;const a=v as AuthorizationState;
 return Object.keys(a).length===4&&(a.version===1||a.version===2)&&whole(a.credit,40)&&whole(a.legacySuccessful,1000000)&&Array.isArray(a.earned)&&a.earned.length<=CAPABILITIES.length&&new Set(a.earned).size===a.earned.length&&a.earned.every((id,i)=>CAPABILITIES.some(c=>c.id===id)&&(i===0||CAPABILITIES.findIndex(c=>c.id===a.earned[i-1])<CAPABILITIES.findIndex(c=>c.id===id)));
}
export function validAuthorizationReceipt(v:unknown):v is AuthorizationReceipt{
 if(!v||typeof v!=='object')return false;const a=v as AuthorizationReceipt;
 if(!whole(a.creditBefore,40)||!whole(a.creditAfter,40)||!Number.isInteger(a.change)||a.change< -12||a.change>12)return false;
 const known=(id:unknown)=>typeof id==='string'&&CAPABILITIES.some(c=>c.id===id);
 if(a.earned!==null&&!known(a.earned))return false;
 const credit=Math.min(40,Math.max(0,a.creditBefore+a.change));
 if(a.version===1)return Object.keys(a).length===5&&a.creditAfter===credit-(a.earned?20:0);
 if(a.version!==2||Object.keys(a).length!==6||a.additionalEarned!==null&&(!a.earned||!known(a.additionalEarned)||a.earned===a.additionalEarned))return false;
 if((a.earned||a.additionalEarned)&&a.change<=0)return false;
 return a.creditAfter===credit-authorizationReceiptIds(a).reduce((sum,id)=>sum+authorizationCost(id),0);
}
export const initialAuthorizations=(legacySuccessful=0):AuthorizationState=>({version:2,earned:[],credit:0,legacySuccessful});
/** Old families retain every formerly granted item and all original receipt costs. */
export function normalizeAuthorizations(a:AuthorizationState):AuthorizationState{
 if(a.version===2)return a;
 const earned=new Set(a.earned);
 for(const [old,extra] of [['shotgun','shotgun-variants'],['load-carriage','advanced-carriage'],['smg','compact-variants']] as const)if(earned.has(old))earned.add(extra);
 return {...a,version:2,earned:CAPABILITIES.filter(c=>earned.has(c.id)).map(c=>c.id)};
}
/** Preserve previously authorized complete capability families, not just individual IDs. */
export function migrateAuthorizations(successes:number,allowed:(kind:Kind,id:string)=>boolean):AuthorizationState{
 const state=initialAuthorizations(successes),chapter=authorizedChapter(state);
 return {...state,earned:CAPABILITIES.filter(c=>c.team?c.team<=chapter:c.keys.length>0&&c.keys.every(key=>{const at=key.indexOf(':');return allowed(key.slice(0,at) as Kind,key.slice(at+1));})).map(c=>c.id)};
}
export const capabilityFor=(kind:Kind,id:string)=>CAPABILITIES.find(c=>c.keys.includes(kind+':'+id));
export function authorizedChapter(a:AuthorizationState){return Math.max(a.legacySuccessful>=20?4:a.legacySuccessful>=12?3:a.legacySuccessful>=7?2:a.legacySuccessful>=3?1:0,...CAPABILITIES.filter(c=>a.earned.includes(c.id)).map(c=>c.team));}
/** Trust recovers slowly, while verified serious harm requires sustained improvement. Historical conduct receipts retain their original assessment values. */
export function careerStandingDelta(conduct:ConductReceipt|null,performance?:GradedOperation|null){
 if(!conduct)return 0;
 if(conduct.seriousHarm)return Math.min(-16,conduct.requestedDelta);
 if(performance)return GRADE_CONSEQUENCES[performance.grade].standing;
 const resolution=conduct.factors.find(f=>f.id==='resolution')?.score;
 if(resolution!=null&&resolution<=25)return Math.min(-5,conduct.requestedDelta);
 return conduct.requestedDelta>0?Math.ceil(conduct.requestedDelta/2):conduct.requestedDelta;
}
export function advanceAuthorizations(a:AuthorizationState,conduct:ConductReceipt|null,department:{standing:number},calendarPenalty=0,performance?:GradedOperation|null){
 const resolutionScore=conduct?.factors.find(f=>f.id==='resolution')?.score;
 // Preserve clean early milestones, while making repeated incomplete or
 // weaker responses matter. Receipt arithmetic and old grants stay intact.
 const merit=conduct?performance?GRADE_CONSEQUENCES[performance.grade].merit:conduct.score>=97?12:conduct.score>=55?Math.round((conduct.score-55)*.23):Math.round((conduct.score-55)/4):0;
 const change=conduct?conduct.seriousHarm?-12:resolutionScore!=null&&resolutionScore<=25?Math.min(-2,merit):merit-Math.min(2,Math.max(0,Math.ceil(calendarPenalty/2))):0;
 const boundedChange=clampCareer(change,-12,12);
 let credit=advanceCareerMerit(a.credit,boundedChange,40);
 const newIds:string[]=[];
 const resolution=conduct?.factors.find(f=>f.id==='resolution')?.score;
 const eligible=!!conduct&&!conduct.seriousHarm&&boundedChange>0&&(resolution==null||resolution>25);
 a=normalizeAuthorizations(a);
 const limit=eligible&&(performance?.score??conduct!.score)>=85?2:1;
 for(let i=0;eligible&&i<limit;i++){
  const next=nextAuthorization({...a,earned:[...a.earned,...newIds]});
  if(!next||!eligibleCareerGate({id:next.id,standing:next.standing,merit:authorizationCost(next.id),successful:0,requires:AUTHORIZATION_PREREQUISITES[next.id]??[]},[...a.earned,...newIds],department.standing,credit,0))break;
  credit-=authorizationCost(next.id);newIds.push(next.id);
 }
 const receipt:AuthorizationReceipt={version:2,earned:newIds[0]??null,additionalEarned:newIds[1]??null,creditBefore:a.credit,creditAfter:credit,change:boundedChange};
 return {state:{...a,earned:newIds.length?CAPABILITIES.filter(c=>a.earned.includes(c.id)||newIds.includes(c.id)).map(c=>c.id):a.earned,credit},receipt};
}
export function careerTrustLabel(a:AuthorizationState,standing:number){
 if(standing<35)return 'Under review';
 const p=a.earned.length;
 const tier=p>=28?'Distinguished':p>=22?'Highly regarded':p>=15?'Trusted':p>=9?'Established':p>=3?'Developing':'Provisional';
 return standing<50&&p>=3?'Developing':tier;
}
export function projectAuthorizations(a:AuthorizationState,standing:number){a=normalizeAuthorizations(a);const next=nextAuthorization(a)??null;return {next,credit:a.credit,cost:next?authorizationCost(next.id):AUTHORIZATION_COST,tier:careerTrustLabel(a,standing),earned:CAPABILITIES.filter(c=>a.earned.includes(c.id))};}
