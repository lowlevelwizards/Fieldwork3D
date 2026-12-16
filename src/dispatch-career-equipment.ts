import {operationsAuthorization} from './operations-content-policy.ts';
import {BASELINE_EXTRA,capabilityFor,AUTHORIZATION_PRIORITY,normalizeAuthorizations} from './dispatch-career-authorizations.ts';
import {matchingFamilyPreset} from './equipment-weapon-families.ts';
import {hasIssuedPrimary,issuedNightVision} from './equipment-loadouts.ts';
import {readSerializedWeapons} from './equipment-weapon-identity.ts';
/** CP3: fictional career authorization independent of ownership and standing. */
import type {CampaignState} from './campaign-state.ts';
import {dispatchCareerProgress,DISPATCH_CAREER_MILESTONES} from './dispatch-career-profile.ts';
import {familyPreset} from './equipment-weapon-families.ts';
import {EQUIPMENT_CATALOG,type EquipmentSlot} from './equipment-catalog.ts';
import {WEAPON_ATTACHMENTS} from './equipment-weapon-assemblies.ts';
import {attachmentPrice} from './equipment-weapon-inventory.ts';
import {isGlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
export type CareerEquipmentKind='equipment'|'weapon-preset'|'secondary-model'|'attachment'|'field'|'shield'|'night-vision';
type UnlockRow={at:number;equipment?:readonly string[];weapons?:readonly string[];sidearms?:readonly string[];attachments?:readonly string[];field?:readonly string[];shield?:boolean;nvg?:readonly string[]};
export const CAREER_EQUIPMENT_LADDER:readonly UnlockRow[]=[
 {at:0,equipment:['primary-none','head-cap','head-none','armor-soft','armor-none','rig-none','belt-standard','backpack-none','top-light','legs-field','hands-none','feet-hiking-shoes','medical-basic','medical-none','tactical-none','utility-light','utility-none'],sidearms:['glock-g19-gen3'],field:['cuffs']},
 {at:1,equipment:['belt-light','legs-light','hands-gloves','feet-light','utility-radio'],sidearms:['glock-g26']},
 {at:2,equipment:['medical-trauma','backpack-day']},
 {at:3,equipment:['primary-shotgun','rig-light','top-uniform','feet-boots','feet-hiking-boots'],weapons:['r870-police-wood','r870-police-synthetic'],attachments:['sling-traditional','sling-two-point']},
 {at:4,equipment:['belt-battle','backpack-hydration'],attachments:['light-compact']},
 {at:5,equipment:['head-bump','head-helmet']},
 {at:6,equipment:['rig-full','belt-padded','utility-pry','utility-cutter'],sidearms:['glock-g19x']},
 {at:7,equipment:['primary-smg','tactical-flash','utility-wedge'],weapons:['hk-mp5a2','hk-mp5a3'],attachments:['optic-reflex','optic-hk-claw','sling-single-point'],field:['flashbang','wedge']},
 {at:9,weapons:['hk-mp5k','hk-mp5k-pdw','r870-police-extended','r870-tactical-magpul'],attachments:['foregrip-handstop','foregrip-vertical','stock-compact'],sidearms:['glock-g19-gen5-mos']},
 {at:12,equipment:['primary-carbine','armor-carrier','backpack-panel','backpack-assault','utility-breach','tactical-smoke'],weapons:['ar-m4a1','g36-c-classic'],attachments:['muzzle-hider','muzzle-brake'],field:['smoke','door-charge'],shield:true},
 {at:15,equipment:['primary-rifle','utility-camera'],weapons:['ar-m16a4','g36-k-dual','ar-mk18','hk-mp5sd3'],attachments:['optic-magnified','stock-extended','muzzle-suppressor','laser-red','laser-green']},
 {at:20,equipment:['utility-nvg','utility-ir'],nvg:['monocular','dual-tube'],field:['chem-light'],attachments:['laser-ir']},
 {at:25,weapons:['g36-ka4','g36-service','hk-mp5sd2','r870-mcs-cqb']}
];
export function careerUnlockThreshold(kind:CareerEquipmentKind,id:string,slot?:EquipmentSlot):number|null{
 if(kind==='equipment'&&(!EQUIPMENT_CATALOG[id]||slot&&EQUIPMENT_CATALOG[id].slot!==slot))return null;
 if(kind==='weapon-preset'&&!familyPreset(id))return null;
 if(kind==='secondary-model'&&!isGlockAppearanceId(id))return null;
 if(kind==='attachment'){
  if(!WEAPON_ATTACHMENTS[id])return null;
  if(attachmentPrice(id)===0)return 0;
 }
 const row=CAREER_EQUIPMENT_LADDER.find(r=>kind==='equipment'?r.equipment?.includes(id):
  kind==='weapon-preset'?r.weapons?.includes(id):kind==='secondary-model'?r.sidearms?.includes(id):
  kind==='attachment'?r.attachments?.includes(id):kind==='field'?r.field?.includes(id):
  kind==='shield'?r.shield&&id==='shield':r.nvg?.includes(id));
 return row?.at??null;
}
export function careerEquipmentAuthorization(c:CampaignState,kind:CareerEquipmentKind,id:string,slot?:EquipmentSlot){
 const operations=operationsAuthorization(c,kind,id,slot);if(operations)return operations;
 const progress=dispatchCareerProgress(c);if(!progress)return null;
 const required=careerUnlockThreshold(kind,id,slot);
 if(c.dispatchAuthorizations){
  const a=normalizeAuthorizations(c.dispatchAuthorizations),cap=capabilityFor(kind,id);
  const validSlot=kind!=='equipment'||!!EQUIPMENT_CATALOG[id]&&(!slot||EQUIPMENT_CATALOG[id].slot===slot);
  if(!validSlot||required===null&&!BASELINE_EXTRA.has(kind+':'+id)&&!cap)return {allowed:false,required:null,reason:'Not in Department Career catalog'};
  const allowed=required===0||required!==null&&required<=a.legacySuccessful||BASELINE_EXTRA.has(kind+':'+id)||!!cap&&a.earned.includes(cap.id)||kind==='attachment'&&(id==='sling-traditional'||id==='sling-two-point')&&a.earned.includes('handling');
  return {allowed,required:allowed?0:cap?AUTHORIZATION_PRIORITY.indexOf(cap.id)+1:required,reason:allowed?'AUTHORIZED':cap?'Earn '+cap.label+' authorization through operational conduct':'Not yet authorized'};
 }
 const milestone=DISPATCH_CAREER_MILESTONES.find(m=>m.successful===required);
 const allowed=required!==null&&progress.successful>=required;
 return {allowed,required,reason:allowed?'AUTHORIZED':required===null?'Not in Department Career catalog':
  'Unlock at '+required+' successful operations'+(milestone?' · '+milestone.label:'')+' ('+progress.successful+'/'+required+')'};
}
export const careerEquipmentAllowed=(c:CampaignState,kind:CareerEquipmentKind,id:string,slot?:EquipmentSlot)=>
 careerEquipmentAuthorization(c,kind,id,slot)?.allowed??true;
export const careerFieldAllowed=(c:CampaignState,id:string)=>careerEquipmentAllowed(c,'field',id);

/** Imported profile cannot grant itself an early weapon, gear or stock.
 * Legacy profiles do not use this gate. Ownership still reconciles separately. */
export function validCareerEquipmentInventory(c:CampaignState):boolean{
 if(!dispatchCareerProgress(c))return true;
 const allowed=(kind:CareerEquipmentKind,id:string)=>careerEquipmentAllowed(c,kind,id);
 const stock=readSerializedWeapons(c.inventory?.serializedWeapons);
 if(!Array.isArray(c.inventory?.serializedWeapons)||stock.length!==c.inventory.serializedWeapons.length)return false;
 if(stock.some(w=>{const model=matchingFamilyPreset(w.catalogBody);return !model||!allowed('weapon-preset',model.id)||!allowed('equipment','primary-'+w.platform);}))return false;
 for(const o of c.operators){
  const kit=o.loadout;
  if(Object.entries(kit.slots).some(([slot,id])=>!careerEquipmentAllowed(c,'equipment',id,slot as EquipmentSlot)))return false;
  if(kit.secondary?.weapon&&!allowed('secondary-model',kit.secondary.weapon))return false;
  if(kit.secondary?.customization?.optic==='micro'&&!allowed('attachment','optic-reflex'))return false;
  if(kit.secondary?.customization?.light==='compact'&&!allowed('attachment','light-compact'))return false;
  if(kit.shield&&!allowed('shield','shield'))return false;
  const nvg=issuedNightVision(kit);if(nvg&&!allowed('night-vision',nvg))return false;
  if(kit.fieldInventory?.stacks.some(r=>r.quantity>0&&!allowed('field',r.itemId)))return false;
  if(hasIssuedPrimary(kit)){
   const model=o.weaponConfiguration.build?matchingFamilyPreset(o.weaponConfiguration.build):undefined;
   if(!model||!allowed('weapon-preset',model.id)||Object.values(o.weaponConfiguration.slots).some(id=>!allowed('attachment',id)))return false;
   if(o.status!=='lost'&&o.status!=='retired'&&!stock.some(w=>w.id===o.weaponSerialId&&w.platform===o.weapon))return false;
  }
 }
 for(const [id,n] of Object.entries(c.inventory.attachments??{}))if(n>0&&!allowed('attachment',id))return false;
 for(const [id,n] of Object.entries(c.equipmentEconomy?.stock??{}))if(n>0&&!allowed(id.startsWith('sidearm:')?'secondary-model':id.startsWith('nvg:')?'night-vision':'equipment',id.startsWith('sidearm:')?id.slice(8):id.startsWith('nvg:')?id.slice(4):id))return false;
 if(c.inventory.shields?.length&&!allowed('shield','shield'))return false;
 for(const [key,id] of [['flash','flashbang'],['wedges','wedge'],['smoke','smoke'],['frag','frag'],['door-charge','door-charge'],['chem-light','chem-light']] as const)if((c.supplies[key]??0)>0&&!allowed('field',id))return false;
 return true;
}
