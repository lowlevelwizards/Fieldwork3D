import {CAREER_CASE_BANDS} from './dispatch-career-case-band.ts';
import type {CampaignState,Contract} from './campaign-state.ts';
import {fieldQuantity,initialFieldInventory} from './equipment-field-inventory.ts';
/** Advisory only. Do not infer undiscovered enemy counts or lock a player
 * into the recommendation. Scale and the disclosed contract risk are inputs. */
export function recommendedDeploymentStrength(contract:Pick<Contract,'scale'|'risk'|'kind'|'dispatchCase'>):number{
 if(contract.dispatchCase?.pressure){
  const base=contract.scale==='small'?2:contract.scale==='expanded'?4:3;
  return Math.max(2,Math.min(8,base+contract.risk-1+(contract.kind==='rescue'?1:0)));
 }
 if(contract.dispatchCase?.careerBand!==undefined)return CAREER_CASE_BANDS[contract.dispatchCase.careerBand].recommended;
 const base=contract.scale==='small'?2:contract.scale==='expanded'?4:3;
 return Math.max(2,Math.min(8,base+contract.risk-1+(contract.kind==='rescue'?1:0)));
}
export function deploymentFlashReservation(c:Pick<CampaignState,'operators'|'squadIds'|'supplies'>){
 const requested=c.squadIds.reduce((n,id)=>{
  const o=c.operators.find(m=>m.id===id);
  return n+(o?fieldQuantity(o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang'):0);
 },0);
 const available=Math.max(0,c.supplies.flash);
 return {requested,available,shortfall:Math.max(0,requested-available)};
}
