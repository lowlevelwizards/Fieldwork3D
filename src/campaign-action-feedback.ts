/** Exact post-commit feedback, never a transaction or persistence authority. */
import type {CampaignState} from './campaign-state.ts';
const labels:Record<string,string>={ammo:'rounds',medical:'medical packs',flash:'flashbangs',wedges:'wedges',smoke:'smoke devices',frag:'fragmentation devices','door-charge':'door utilities','chem-light':'light markers',cuffs:'cuff pairs'};
export function campaignActionFeedback(before:CampaignState,after:CampaignState,message:string){
 const details:string[]=[];
 if(after.day!==before.day)details.push('Day '+after.day);
 if(after.funds!==before.funds)details.push((after.funds>before.funds?'+':'−')+Math.abs(after.funds-before.funds)+' CR · '+after.funds+' CR remaining');
 const old=before.supplies as Record<string,number>,next=after.supplies as Record<string,number>;
 const changes=Object.keys(labels).flatMap(id=>{const delta=(next[id]??0)-(old[id]??0);return delta?[{id,delta,text:(delta>0?'+':'−')+Math.abs(delta)+' '+labels[id]}]:[];});
 if(changes.length)details.push(changes.slice(0,3).map(d=>d.text).join(', ')+(changes.length>3?' + more':'')+' in HQ');
 const stockBefore=before.equipmentEconomy?.stock??{},stockAfter=after.equipmentEconomy?.stock??{};
 const increased=Object.keys(stockAfter).filter(id=>stockAfter[id]>(stockBefore[id]??0));
 if(increased.length===1&&message.includes('added to HQ'))details.push(stockAfter[increased[0]]+' in reserve');
 return [message,...details].join(' · ');
}
