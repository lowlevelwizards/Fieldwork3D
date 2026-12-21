/** Shared deterministic authored-assignment selector. Existing Dispatch salts
 * and weighting preserved exactly; profiles supply content, not another engine. */
import type {BuildingArchetype} from './breach-site.ts';
import type {OperationKind} from './breach-operations.ts';
type Candidate={id:string;missions:readonly OperationKind[];buildings?:readonly BuildingArchetype[];weight:number};
export const assignmentHash=(value:number)=>{
 let x=value>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d)>>>0;
 x=Math.imul(x^(x>>>15),0x846ca68b)>>>0;
 return (x^(x>>>16))>>>0;
};
const stringHash=(s:string)=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,2166136261);
export function selectCampaignAssignment<T extends Candidate>(contract:{id:string;seed:number;kind:OperationKind},definitions:readonly T[],recentIds:readonly string[]=[],preferDifferentFrom?:BuildingArchetype){
 const all=definitions.filter(def=>def.missions.includes(contract.kind)&&!!def.buildings?.length);
 const contrasting=preferDifferentFrom?all.filter(def=>def.buildings!.some(building=>building!==preferDifferentFrom)):[];
 const eligible=contrasting.length?contrasting:all;
 if(!eligible.length)throw Error('No authored assignment for '+contract.kind);
 const scored=eligible.map(def=>({def,weight:Math.max(1,Math.round(def.weight*100/(1+recentIds.slice(-7).filter(id=>id===def.id).length*3)))}));
 let roll=assignmentHash(contract.seed^stringHash(contract.id)^0x8d219e61)%scored.reduce((sum,row)=>sum+row.weight,0);
 const definition=scored.find(row=>(roll-=row.weight)<0)!.def;
 const buildings=contrasting.length?definition.buildings!.filter(building=>building!==preferDifferentFrom):definition.buildings!;
 const archetype=buildings[assignmentHash(contract.seed^stringHash(definition.id)^0x61a3cc91)%buildings.length];
 return {definition,archetype};
}
