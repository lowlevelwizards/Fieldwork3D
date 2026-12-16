import {hasIssuedPrimary} from './equipment-loadouts.ts';
import {campaignDeploymentCapacity} from './campaign-personnel-readiness.ts';
/** Loadout L2.13 F5 — HQ-backed quote and one-commit squad resupply.
 *
 * The existing Campaign resupplyOperator/resupplyMedicalOperator remain the
 * ONLY stock-mutating authority. Every quote previews the exact sequence of
 * those same transactions, in the current four-slot squad order. No added
 * counters, free replenishment, or separate ammo/medical transaction path.
 */
import {resupplyOperator,resupplyMedicalOperator,
 type CampaignState,type CampaignOperator} from './campaign-state.ts';
import {liveMagazineCapacity,standardReserveRounds}
 from './arsenal/live-magazine-capacity.ts';
import {kitMedicalSupplies,medicalSupplyCount}
 from './equipment-medical-supplies.ts';
import {refillCampaignSecondaryRounds,secondaryAmmoTarget} from './equipment-campaign-quick-prep.ts';
import {secondaryRoundTotal} from './secondary-equipment.ts';
import {replenishCampaignFieldPieces}
 from './equipment-campaign-field-stock.ts';

export type CampaignRefillLine={
 id:string;name:string;
 /** Required to restore this operator's configured magazine/reserve target. */
 roundsWanted:number;roundsIssued:number;roundsShort:number;
 /** Each used medical pack replaces the operator's entire missing kit. */
 medicalWanted:number;medicalIssued:number;
 wedgesWanted:number;wedgesIssued:number;wedgesShort:number;
 cuffsWanted:number;cuffsIssued:number;cuffsShort:number;
 secondary?:{wanted:number;issued:number;short:number};
 blockedByCarry:boolean;
 utilities?:import('./equipment-campaign-field-stock.ts').FieldRefillQuote['utilities'];
};
export type CampaignSquadRefillQuote={
 available:boolean;reason:string|null;
 lines:CampaignRefillLine[];
 roundsWanted:number;roundsIssued:number;roundsShort:number;
 medicalWanted:number;medicalIssued:number;
 wedgesWanted:number;wedgesIssued:number;wedgesShort:number;
 cuffsWanted:number;cuffsIssued:number;cuffsShort:number;
 secondary?:{wanted:number;issued:number;short:number};
 blockedByCarry:boolean;
 utilities?:import('./equipment-campaign-field-stock.ts').FieldRefillQuote['utilities'];
 /** Exact finite HQ quantity deducted, not credits. */
 cost:{ammo:number;medical:number;wedges:number;cuffs:number};
 partial:boolean;changed:boolean;
};
const eligible=(op:CampaignOperator)=>
 op.status!=='lost'&&op.status!=='retired';
const wantedRounds=(op:CampaignOperator)=>!hasIssuedPrimary(op.loadout)?0:
 Math.max(0,liveMagazineCapacity(op.weapon,op.weaponConfiguration)-op.magazine)+
 Math.max(0,standardReserveRounds(op.weapon,op.weaponConfiguration)-op.reserve);
const wantedMedical=(op:CampaignOperator)=>
 medicalSupplyCount(op.medicalSupplies)<medicalSupplyCount(kitMedicalSupplies(op.loadout))?1:0;
type RefillPlan={quote:CampaignSquadRefillQuote;result:CampaignState};
function plan(c:CampaignState,ids:readonly string[],carryMode?:'unified'):RefillPlan{
 const locked=!!c.activeContractId;
 // One member can only be replenished once, even with an invalid duplicate
 // squad assignment or an unexpected duplicate requested ID.
 const unique=[...new Set(ids)].slice(0,campaignDeploymentCapacity(c));
 let next=c;
 // First pass: share scarce primary ammunition to restore loaded magazines
 // before topping reserves. Use the existing carry-aware issue mutation.
 const initialIssued=new Map<string,number>();
 if(c.logistics&&!locked&&unique.length>1){
  const needs=unique.flatMap(id=>{const o=c.operators.find(x=>x.id===id&&eligible(x)&&hasIssuedPrimary(x.loadout));return o?[{id,need:Math.max(0,liveMagazineCapacity(o.weapon,o.weaponConfiguration)-o.magazine)}]:[];});
  const shares=new Map(needs.map(x=>[x.id,0]));
  let left=Math.min(c.supplies.ammo,needs.reduce((n,x)=>n+x.need,0));
  while(left>0){for(const x of needs){if(left<=0)break;const n=shares.get(x.id)!;if(n<x.need){shares.set(x.id,n+1);left--;}}}
  for(const x of needs){
   const cap=shares.get(x.id)!;if(!cap)continue;
   const available=next.supplies.ammo;
   const limited={...next,supplies:{...next.supplies,ammo:cap}};
   const result=resupplyOperator(limited,x.id,carryMode);
   const issued=cap-result.supplies.ammo;
   if(issued>0){next={...result,supplies:{...result.supplies,ammo:available-issued}};initialIssued.set(x.id,issued);}
  }
 }
 const lines:CampaignRefillLine[]=[];
 for(const id of unique){
  const op=c.operators.find(o=>o.id===id&&eligible(o));
  if(!op)continue;
  const roundsWanted=wantedRounds(op);
  const medicalWanted=wantedMedical(op);
  const beforeAmmo=next.supplies.ammo,beforeMedical=next.supplies.medical;
  if(!locked){
   if(hasIssuedPrimary(op.loadout))next=carryMode==='unified'?resupplyOperator(next,id,carryMode):resupplyOperator(next,id);
   next=resupplyMedicalOperator(next,id);
  }
  const afterPrimary=next.supplies.ammo;
  const secondaryWanted=op.loadout.secondary?.weapon?Math.max(0,secondaryAmmoTarget(op)-secondaryRoundTotal(op.loadout.secondary)):0;
  if(!locked&&secondaryWanted)next=refillCampaignSecondaryRounds(next,id,carryMode);
  const secondaryIssued=afterPrimary-next.supplies.ammo;
  const field=locked?null:replenishCampaignFieldPieces(next,id,carryMode);
  if(field)next=field.result;
  const roundsIssued=beforeAmmo-afterPrimary+(initialIssued.get(id)??0);
  const medicalIssued=beforeMedical-next.supplies.medical;
  lines.push({id,name:op.callsign,roundsWanted,roundsIssued,
   roundsShort:roundsWanted-roundsIssued,
   medicalWanted,medicalIssued,
   ...(secondaryWanted?{secondary:{wanted:secondaryWanted,issued:secondaryIssued,short:secondaryWanted-secondaryIssued}}:{}),
   wedgesWanted:field?.wedgesWanted??0,wedgesIssued:field?.wedgesIssued??0,
   wedgesShort:field?.wedgesShort??0,
   cuffsWanted:field?.cuffsWanted??0,cuffsIssued:field?.cuffsIssued??0,
   cuffsShort:field?.cuffsShort??0,
   ...(field?.utilities?{utilities:field.utilities}:{}),
   blockedByCarry:(field?.blockedByCarry??false)||(!locked&&roundsIssued<Math.min(beforeAmmo+(initialIssued.get(id)??0),roundsWanted))});
 }
 const roundsWanted=lines.reduce((n,l)=>n+l.roundsWanted,0);
 const roundsIssued=lines.reduce((n,l)=>n+l.roundsIssued,0);
 const roundsShort=roundsWanted-roundsIssued;
 const medicalWanted=lines.reduce((n,l)=>n+l.medicalWanted,0);
 const medicalIssued=lines.reduce((n,l)=>n+l.medicalIssued,0);
 const wedgesWanted=lines.reduce((n,l)=>n+l.wedgesWanted,0);
 const wedgesIssued=lines.reduce((n,l)=>n+l.wedgesIssued,0);
 const cuffsWanted=lines.reduce((n,l)=>n+l.cuffsWanted,0);
 const cuffsIssued=lines.reduce((n,l)=>n+l.cuffsIssued,0);
 const wedgesShort=wedgesWanted-wedgesIssued,cuffsShort=cuffsWanted-cuffsIssued;
 const blockedByCarry=lines.some(l=>l.blockedByCarry);
 const utilities={smoke:{wanted:0,issued:0,short:0},frag:{wanted:0,issued:0,short:0},'door-charge':{wanted:0,issued:0,short:0},'chem-light':{wanted:0,issued:0,short:0}};
 for(const l of lines)for(const item of ['smoke','frag','door-charge','chem-light'] as const){const q=l.utilities?.[item];if(q){utilities[item].wanted+=q.wanted;utilities[item].issued+=q.issued;utilities[item].short+=q.short;}}
 const secondary=lines.reduce((q,l)=>({wanted:q.wanted+(l.secondary?.wanted??0),issued:q.issued+(l.secondary?.issued??0),short:q.short+(l.secondary?.short??0)}),{wanted:0,issued:0,short:0});
 const partial=secondary.short>0||utilities.smoke.short>0||utilities.frag.short>0||utilities['door-charge'].short>0||utilities['chem-light'].short>0||roundsShort>0||medicalIssued<medicalWanted||
  wedgesShort>0||cuffsShort>0;
 return {result:next,quote:{
  available:!locked&&lines.length>0,
  reason:locked?'COMPLETE CURRENT DEPLOYMENT FIRST':
   !lines.length?'NO ELIGIBLE SQUAD MEMBERS':null,
  lines,roundsWanted,roundsIssued,roundsShort,
  medicalWanted,medicalIssued,wedgesWanted,wedgesIssued,wedgesShort,
  cuffsWanted,cuffsIssued,cuffsShort,blockedByCarry,
  cost:{ammo:roundsIssued+secondary.issued,medical:medicalIssued,
   wedges:wedgesIssued,cuffs:cuffsIssued},
  ...(utilities.smoke.wanted||utilities.frag.wanted||utilities['door-charge'].wanted||utilities['chem-light'].wanted?{utilities}:{}),
  ...(secondary.wanted?{secondary}:{}),
  partial,changed:next!==c
 }};
}
/** The displayed quote and commit share the identical pure plan.
 * The action re-quotes the current Campaign state before committing.
 */
export function quoteCampaignSquadRefill(c:CampaignState,carryMode?:'unified'):CampaignSquadRefillQuote{
 return plan(c,c.squadIds,carryMode).quote;
}
export function refillCampaignSquad(c:CampaignState,carryMode?:'unified'):CampaignState{
 return plan(c,c.squadIds,carryMode).result;
}
export function quoteCampaignOperatorRefill(c:CampaignState,id:string,carryMode?:'unified'):CampaignRefillLine|null{
 return plan(c,[id],carryMode).quote.lines[0]??null;
}
