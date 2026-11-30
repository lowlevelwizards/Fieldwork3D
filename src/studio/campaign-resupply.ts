/** Studio exposes existing HQ issue actions, never creates an alternate stock ledger. */
import {resupplyOperator,resupplyMedicalOperator,type CampaignState} from '../campaign-state.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import {medicalSupplyCount,kitMedicalSupplies} from '../equipment-medical-supplies.ts';
export type StudioResupplyKind='ammo'|'medical';
export function quoteStudioCampaignResupply(c:CampaignState,id:string,kind:StudioResupplyKind):{ok:true;state:CampaignState;spent:number}|{ok:false;reason:string}{
 const m=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');
 if(c.activeContractId||!m)return {ok:false,reason:'Resupply unavailable during a contract or for this operator'};
 const next=kind==='ammo'?resupplyOperator(c,id):resupplyMedicalOperator(c,id);
 if(next===c)return {ok:false,reason:kind==='ammo'?'No ammunition needed or HQ stock unavailable':'No medical supplies needed or HQ stock unavailable'};
 const updated=next.operators.find(o=>o.id===id)!;
 const spent=c.supplies[kind]-next.supplies[kind];
 if(spent<=0)return {ok:false,reason:'No stock issue'};
 if(kind==='medical')return {ok:true,state:next,spent};
 const fit=quoteUnifiedPreparation(updated,{kind:'refit'});
 if(!fit.ok)return {ok:false,reason:fit.reason};
 return {ok:true,spent,state:{...next,operators:next.operators.map(o=>o.id===id?{...o,loadout:fit.kit,magazines:fit.magazines}:o)}};
}
export function studioCampaignStock(c:CampaignState,id:string){
 const m=c.operators.find(o=>o.id===id);if(!m)return null;
 return {ammo:c.supplies.ammo,medical:c.supplies.medical,medicalHeld:medicalSupplyCount(m.medicalSupplies),medicalCapacity:medicalSupplyCount(kitMedicalSupplies(m.loadout))};
}
