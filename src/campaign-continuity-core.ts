/** Shared, read-only causal provenance helpers.
 * Profiles own edge content, pacing and public narrative. */
import {validRecoveredIntelReceipt,type RecoveredIntelReceipt} from './breach-optional-intel.ts';
export type ContinuityOutcome=Readonly<{outcome:'success'|'failure';objective:boolean;recoveredEvidence?:readonly RecoveredIntelReceipt[]}>;
export const completedContinuityObjective=(r:ContinuityOutcome)=>r.outcome==='success'&&r.objective===true;
export function verifiedContinuityReceipts(r:Pick<ContinuityOutcome,'recoveredEvidence'>){
 return Array.isArray(r.recoveredEvidence)?r.recoveredEvidence.filter(validRecoveredIntelReceipt):[];
}
export function selectContinuityReceipt(receipts:readonly RecoveredIntelReceipt[],matches:(r:RecoveredIntelReceipt)=>boolean){
 return receipts.filter(matches).sort((a,b)=>a.id.localeCompare(b.id))[0];
}
/** Follow the first revealing parent without cycles or unbounded traversal.
 * Root identity checks are supplied by the caller's graph adapter. */
export function firstSourceDepth<T extends {id:string}>(node:T,parent:(node:T)=>T|undefined|null,isRoot:(node:T)=>boolean,max:number){
 let current=node,depth=1;const seen=new Set([node.id]);
 while(!isRoot(current)){
  const next=parent(current);
  if(!next||seen.has(next.id)||depth>=max)return 0;
  seen.add(next.id);current=next;depth++;
 }
 return depth;
}
