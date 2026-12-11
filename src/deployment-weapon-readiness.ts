import type {Contract} from './campaign-state.ts';
import {hasIssuedPrimary,type EquipmentLoadout} from './equipment-loadouts.ts';

export const OPENING_READINESS=['holstered','low','ready'] as const;
export type OpeningReadiness=typeof OPENING_READINESS[number];
export type OpeningReadinessSelection={team?:OpeningReadiness;operators?:Record<string,OpeningReadiness>};
export const openingReadinessLabel=(state:OpeningReadiness)=>state==='low'?'Low ready':state==='ready'?'Ready':'Holstered';
export const isOpeningReadiness=(value:unknown):value is OpeningReadiness=>
 typeof value==='string'&&(OPENING_READINESS as readonly string[]).includes(value);
export function validOpeningReadinessSelection(value:unknown):value is OpeningReadinessSelection{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as OpeningReadinessSelection;
 if(Object.keys(v).some(k=>k!=='team'&&k!=='operators')||v.team!==undefined&&!isOpeningReadiness(v.team))return false;
 if(v.operators===undefined)return true;
 return !!v.operators&&typeof v.operators==='object'&&!Array.isArray(v.operators)&&
  Object.keys(v.operators).length<=8&&Object.entries(v.operators).every(([id,mode])=>id.length>0&&id.length<=128&&isOpeningReadiness(mode));
}
/** Only disclosed contract classification: never inspect occupants, layout or
 * hidden threat state. Legacy contracts keep their low-ready default. */
export function recommendedOpeningReadiness(contract:Pick<Contract,'risk'|'dispatchCase'|'responseTiming'>|undefined,dispatch:boolean,career:boolean):OpeningReadiness{
 if(!contract)return 'low';
 if(!dispatch)return contract.risk===3?'ready':'low';
 if(contract.risk===3)return 'ready';
 const incident=contract.dispatchCase?.incidentId;
 if(incident==='warrant-service'||incident==='organizer-apprehension'||incident==='compromised-hideout'||incident==='witness-recovery')return 'low';
 if(contract.risk===1&&career&&contract.responseTiming!=='immediate')return 'holstered';
 return 'low';
}
/** Existing switch motor supports holstered pistol-only issue, not slung
 * primary idle. Don't silently discard or ground a primary to honor a pose. */
export function compatibleOpeningReadiness(mode:OpeningReadiness,kit:EquipmentLoadout):OpeningReadiness{
 if(!hasIssuedPrimary(kit)&&!kit.secondary?.weapon)return 'holstered';
 return mode==='holstered'&&hasIssuedPrimary(kit)?'low':mode;
}
export function operatorOpeningReadiness(contract:Contract|undefined,dispatch:boolean,career:boolean,id:string,kit:EquipmentLoadout):OpeningReadiness{
 const selection=contract?.openingReadiness;
 const chosen=selection?.operators&&Object.hasOwn(selection.operators,id)?selection.operators[id]:selection?.team;
 return compatibleOpeningReadiness(chosen??recommendedOpeningReadiness(contract,dispatch,career),kit);
}
