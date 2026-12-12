/** WH5: mode-specific recovery receipts. Existing SECURE custody is the
 * only source here; no new acquisition authority or free mission refill.
 * Only supported, identified primary bodies with an extracted custodian
 * can enter persistent Operations/Wasteland armory stock. */
import type {Session} from './breach-game.ts';
import type {CampaignState,CampaignReport} from './campaign-state.ts';
import type {WeaponId} from './breach-combat.ts';
import {readWeaponFamilyBuild,validFamilyBuild,type WeaponFamilyBuild} from './equipment-weapon-families.ts';
import {newSerializedWeapon,MAX_OWNED_WEAPONS,type SerializedWeapon} from './equipment-weapon-identity.ts';
import {firearmIdentity} from './breach-firearm-identity.ts';
import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {liveMagazineCapacity} from './arsenal/live-magazine-capacity.ts';
export type RecoveredPrimaryReceipt={physicalId:string;custodianId:string;platform:WeaponId;body:WeaponFamilyBuild;loadedRounds:number};
export function allowsCapturedPrimaryStock(c:Pick<CampaignState,'rules'>):boolean{
 return c.rules?.template==='operations'||c.rules?.template==='wasteland';
}
export function captureRecoveredPrimaries(s:Pick<Session,'operators'|'droppedFirearms'>,
 recovered:ReadonlySet<string>,careerId:(id:string)=>string):RecoveredPrimaryReceipt[]{
 const result:RecoveredPrimaryReceipt[]=[],seen=new Set<string>();
 const red=new Set(s.operators.filter(a=>a.side==='red').map(a=>a.id));
 const blue=new Set(s.operators.filter(a=>a.side==='blue').map(a=>a.id));
 for(const item of s.droppedFirearms){
  const id=item.physicalId,carrier=item.securedById,body=item.weaponConfiguration?.build;
  if(item.status!=='secured'||item.secondaryWeapon||!id||seen.has(id)||!carrier||
     !red.has(item.originOwnerId??item.ownerId)||!blue.has(carrier)||!recovered.has(carrier)||
     !body||!validFamilyBuild(body,item.weapon))continue;
  seen.add(id);
  result.push({physicalId:id,custodianId:careerId(carrier),platform:item.weapon,body:structuredClone(body),
   loadedRounds:Math.max(0,Math.min(liveMagazineCapacity(item.weapon,item.weaponConfiguration),Math.floor(item.loadedRounds)))});
 }
 for(const a of s.operators){
  const body=a.weaponConfiguration?.build,id=firearmIdentity(a,'primary');
  if(a.side!=='blue'||!recovered.has(a.id)||!hasIssuedPrimary(a.equipment)||a.groundedPrimaryId!=null||
     !a.primaryFirearmOriginId||!red.has(a.primaryFirearmOriginId)||seen.has(id)||!body||!validFamilyBuild(body,a.weapon))continue;
  seen.add(id);
  result.push({physicalId:id,custodianId:careerId(a.id),platform:a.weapon,body:structuredClone(body),
   loadedRounds:Math.max(0,Math.min(liveMagazineCapacity(a.weapon,a.weaponConfiguration),Math.floor(a.magazine)))});
 }
 return result;
}
export function settleRecoveredPrimaryStock(c:CampaignState,r:CampaignReport,existing:SerializedWeapon[]|undefined){
 const additions:SerializedWeapon[]=[],accepted:RecoveredPrimaryReceipt[]=[];
 if(!allowsCapturedPrimaryStock(c)||!existing||!Array.isArray(r.recoveredPrimaries))return {additions,accepted,rounds:0};
 const participants=new Set(r.participatingIds??[]);
 const extracted=new Set([...(r.extractedIds??[]),...(r.evacuatedIds??[])]);
 const known=new Set(c.inventory.serializedWeapons?.map(w=>w.id)??[]);
 const seen=new Set<string>();
 let rounds=0;
 for(const item of r.recoveredPrimaries.slice(0,MAX_OWNED_WEAPONS)){
  if(existing.length+additions.length>=MAX_OWNED_WEAPONS)break;
  if(!item||typeof item.physicalId!=='string'||!/^mission:[a-zA-Z0-9:_./-]{1,80}$/.test(item.physicalId)||
    known.has(item.physicalId)||seen.has(item.physicalId)||!participants.has(item.custodianId)||!extracted.has(item.custodianId)||
    !(['carbine','smg','rifle','shotgun'] as const).includes(item.platform))continue;
  const body=readWeaponFamilyBuild(item.body,item.platform);
  if(!body||!validFamilyBuild(body,item.platform))continue;
  // Stable per operation, distinct from original campaign and other loot IDs.
  let index=existing.length+additions.length;
  let serial='';
  do{serial=c.id.slice(0,42)+':recovered:'+c.day+':'+index++;}
  while(known.has(serial));
  known.add(serial);seen.add(item.physicalId);
  const loaded=Number.isSafeInteger(item.loadedRounds)?Math.max(0,Math.min(100,item.loadedRounds)):0;
  additions.push(newSerializedWeapon(serial,item.platform,c.day,body));
  accepted.push({...item,body,loadedRounds:loaded});rounds+=loaded;
 }
 return {additions,accepted,rounds};
}
