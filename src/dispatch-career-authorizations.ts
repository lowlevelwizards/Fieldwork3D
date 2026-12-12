/** Permanent individual capabilities from verified conduct; legacy rights are grandfathered. */
import type {ConductReceipt} from './dispatch-operational-assessment.ts';
type Kind='equipment'|'weapon-preset'|'secondary-model'|'attachment'|'field'|'shield'|'night-vision';
const g=(kind:Kind,...ids:string[])=>ids.map(id=>kind+':'+id);
const cap=(id:string,label:string,detail:string,keys:string[],standing=40,team=0)=>({id,label,detail,keys,standing,team});
export const CAPABILITIES=[
 cap('trauma','Expanded medical care','More treatment supplies for serious wounds.',g('equipment','medical-trauma')),
 cap('weapon-light','Weapon-mounted illumination','Hands-free illumination with compatible equipment.',g('attachment','light-compact')),
 cap('shotgun','Shotguns','New primary family.',[...g('equipment','primary-shotgun'),...g('weapon-preset','r870-police-wood','r870-police-synthetic','r870-police-extended','r870-tactical-magpul','r870-mcs-cqb')]),
 cap('team-3','Three-officer deployment','Four roster positions and three deployable officers.',[],45,1),
 cap('helmet','Ballistic helmets','Protective head equipment.',g('equipment','head-bump','head-helmet')),
 cap('load-carriage','Expanded load carriage','More carrying capacity and burden.',g('equipment','rig-light','rig-full','belt-battle','belt-padded','backpack-day','backpack-hydration','backpack-panel','backpack-assault')),
 cap('door-control','Door control','Door wedges.',[...g('equipment','utility-wedge'),...g('field','wedge')]),
 cap('entry-tools','Mechanical entry tools','Additional entry interactions.',g('equipment','utility-pry','utility-cutter')),
 cap('smg','Compact primary weapons','SMG family and variants.',[...g('equipment','primary-smg'),...g('weapon-preset','hk-mp5a2','hk-mp5a3','hk-mp5k','hk-mp5k-pdw','hk-mp5sd3','hk-mp5sd2')],50),
 cap('flash','Diversion devices','Flashbang purchase and issue.',[...g('equipment','tactical-flash'),...g('field','flashbang')],50),
 cap('reflex','Reflex optics','Compatible reflex optics and mounts.',g('attachment','optic-reflex','optic-hk-claw'),50),
 cap('team-4','Four-officer deployment','Six roster positions and four deployable officers.',[],50,2),
 cap('plate','Rifle-rated protection','Plate carriers.',g('equipment','armor-carrier'),50),
 cap('shield','Handheld protection','Ballistic shields.',g('shield','shield'),55),
 cap('camera','Remote observation','Inspection cameras.',g('equipment','utility-camera'),55),
 cap('carbine','Carbines','Compact carbine family.',[...g('equipment','primary-carbine'),...g('weapon-preset','ar-m4a1','g36-c-classic','ar-mk18')],55),
 cap('handling','Weapon handling accessories','Compatible stock, grip and sling choices.',g('attachment','sling-two-point','sling-traditional','sling-single-point','foregrip-handstop','foregrip-vertical','stock-compact','stock-extended','muzzle-hider','muzzle-brake'),55),
 cap('smoke','Smoke devices','Smoke equipment.',[...g('equipment','tactical-smoke'),...g('field','smoke')],55),
 cap('team-6','Six-officer deployment','Nine roster positions and six deployable officers.',[],55,3),
 cap('specialist-entry','Specialist entry equipment','Additional entry capability.',[...g('equipment','utility-breach'),...g('field','door-charge')],60),
 cap('rifle','Full-length rifles','Rifle family and variants.',[...g('equipment','primary-rifle'),...g('weapon-preset','ar-m16a4','g36-k-dual','g36-ka4','g36-service')],60),
 cap('magnification','Magnified optics','Compatible magnified optics.',g('attachment','optic-magnified'),60),
 cap('sound','Sound reduction','Compatible sound-reduction equipment.',g('attachment','muzzle-suppressor'),60),
 cap('night','Night observation','Monocular night vision and carrier.',[...g('equipment','utility-nvg'),...g('night-vision','monocular')],60),
 cap('ir','Infrared illumination','Infrared equipment and light markers.',[...g('equipment','utility-ir'),...g('field','chem-light')],60),
 cap('team-8','Eight-officer deployment','Twelve roster positions and eight deployable officers.',[],65,4),
 cap('dual-night','Advanced night observation','Dual-tube night vision.',g('night-vision','dual-tube'),65)
];
export const BASELINE_EXTRA=new Set([...g('equipment','belt-light','legs-light','hands-gloves','feet-light','utility-radio','top-uniform','feet-boots','feet-hiking-boots'),...g('secondary-model','glock-g26','glock-g19x','glock-g19-gen5-mos')]);
export const AUTHORIZATION_COST=20;
export type AuthorizationState=Readonly<{version:1;earned:readonly string[];credit:number;legacySuccessful:number}>;
export type AuthorizationReceipt=Readonly<{version:1;earned:string|null;creditBefore:number;creditAfter:number;change:number}>;
const whole=(n:unknown,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validAuthorizationState(v:unknown):v is AuthorizationState{
 if(!v||typeof v!=='object')return false;const a=v as AuthorizationState;
 return Object.keys(a).length===4&&a.version===1&&whole(a.credit,40)&&whole(a.legacySuccessful,1000000)&&Array.isArray(a.earned)&&a.earned.length<=CAPABILITIES.length&&a.earned.every((id,i)=>CAPABILITIES[i].id===id);
}
export function validAuthorizationReceipt(v:unknown):v is AuthorizationReceipt{
 if(!v||typeof v!=='object')return false;const a=v as AuthorizationReceipt;
 return Object.keys(a).length===5&&a.version===1&&(a.earned===null||CAPABILITIES.some(c=>c.id===a.earned))&&whole(a.creditBefore,40)&&whole(a.creditAfter,40)&&Number.isInteger(a.change)&&a.change>=-12&&a.change<=12&&a.creditAfter===Math.min(40,Math.max(0,a.creditBefore+a.change))-(a.earned?20:0);
}
export const initialAuthorizations=(legacySuccessful=0):AuthorizationState=>({version:1,earned:[],credit:0,legacySuccessful});
export const capabilityFor=(kind:Kind,id:string)=>CAPABILITIES.find(c=>c.keys.includes(kind+':'+id));
export function authorizedChapter(a:AuthorizationState){return Math.max(a.legacySuccessful>=20?4:a.legacySuccessful>=12?3:a.legacySuccessful>=7?2:a.legacySuccessful>=3?1:0,...CAPABILITIES.filter(c=>a.earned.includes(c.id)).map(c=>c.team));}
export function advanceAuthorizations(a:AuthorizationState,conduct:ConductReceipt|null,department:{standing:number},calendarPenalty=0){
 const next=CAPABILITIES[a.earned.length];
 const change=conduct?conduct.seriousHarm?-12:Math.round((conduct.score-55)/4)-Math.max(0,calendarPenalty):0;
 const boundedChange=Math.max(-12,Math.min(12,change));
 let credit=Math.min(40,Math.max(0,a.credit+boundedChange));
 const earned=next&&conduct&&!conduct.seriousHarm&&boundedChange>0&&department.standing>=next.standing&&credit>=20?next.id:null;
 if(earned)credit-=20;
 return {state:{...a,earned:earned?[...a.earned,earned]:a.earned,credit},receipt:{version:1 as const,earned,creditBefore:a.credit,creditAfter:credit,change:boundedChange}};
}
export function careerTrustLabel(a:AuthorizationState,standing:number){
 if(standing<35)return 'Under review';
 const p=a.earned.length+Math.min(18,Math.floor(a.legacySuccessful*.72));
 const tier=p>=25?'Distinguished':p>=20?'Highly regarded':p>=13?'Trusted':p>=8?'Established':p>=3?'Developing':'Provisional';
 return standing<50&&p>=3?'Developing':tier;
}
export function projectAuthorizations(a:AuthorizationState,standing:number){return {next:CAPABILITIES[a.earned.length]??null,credit:a.credit,cost:20,tier:careerTrustLabel(a,standing),earned:CAPABILITIES.slice(0,a.earned.length)};}
