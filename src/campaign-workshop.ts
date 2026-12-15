import {armorRepairCost,weaponServiceCost,repairCampaignArmor,serviceCampaignWeapon,type CampaignState} from './campaign-state.ts';
/** The preview and commit share one plan and existing paid service mutations. */
function plan(c:CampaignState){
 let state=c,total=0;const lines:{id:string;kind:'weapon'|'armor';cost:number;paid:boolean}[]=[];
 for(const id of new Set(c.squadIds)){
  const o=c.operators.find(x=>x.id===id&&x.status!=='lost'&&x.status!=='retired');if(!o)continue;
  const w=c.inventory.serializedWeapons?.find(x=>x.id===o.weaponSerialId);
  for(const [kind,cost] of [['weapon',weaponServiceCost(w)],['armor',armorRepairCost(o)]] as const){
   if(!cost)continue;total+=cost;
   const next=c.activeContractId?state:kind==='weapon'?serviceCampaignWeapon(state,id):repairCampaignArmor(state,id);
   lines.push({id,kind,cost,paid:next!==state});state=next;
  }
 }
 return {state,quote:{lines,total,payable:c.funds-state.funds}};
}
export const quoteCampaignWorkshop=(c:CampaignState)=>plan(c).quote;
export const serviceCampaignSquad=(c:CampaignState)=>plan(c).state;
