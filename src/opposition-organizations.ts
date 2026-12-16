/** Fictional organization labels only. No new factions, simulation controller,
 * equipment catalog, or real-world national identity. Stable IDs are save data. */
import type {AiGroupKind} from './breach-ai-group-profiles.ts';
type Context='civilian'|'military'|'survival';
type Force='western'|'eastern';
type Organization={id:string;label:string;context:Context;force?:Force;kinds:readonly AiGroupKind[]};
export const OPPOSITION_ORGANIZATIONS=[
 {id:'ops-west-meridian',label:'Meridian Group',context:'military',force:'western',kinds:['regular-force','specialists','security']},
 {id:'ops-west-cobalt',label:'Cobalt Group',context:'military',force:'western',kinds:['regular-force','specialists','security']},
 {id:'ops-east-ironwood',label:'Ironwood Group',context:'military',force:'eastern',kinds:['regular-force','specialists','security']},
 {id:'ops-east-slate',label:'Slate Group',context:'military',force:'eastern',kinds:['regular-force','specialists','security']},
 {id:'ops-irregular-harbor',label:'Harbor Network',context:'military',kinds:['armed-irregulars']},
 {id:'ops-irregular-crosswind',label:'Crosswind Network',context:'military',kinds:['armed-irregulars']},
 {id:'dispatch-ash',label:'Ash Network',context:'civilian',kinds:['organised-criminals','armed-irregulars']},
 {id:'dispatch-cinder',label:'Cinder Network',context:'civilian',kinds:['organised-criminals','armed-irregulars']},
 {id:'survival-cedar',label:'Cedar Collective',context:'survival',kinds:['armed-irregulars','organised-criminals','security']},
 {id:'survival-flint',label:'Flint Collective',context:'survival',kinds:['armed-irregulars','organised-criminals','security']}
] as const satisfies readonly Organization[];
export type OppositionOrganizationId=typeof OPPOSITION_ORGANIZATIONS[number]['id'];
const index=new Map<string,Organization>(OPPOSITION_ORGANIZATIONS.map(x=>[x.id,x]));
export function oppositionOrganization(id:unknown):Organization|undefined{
 return typeof id==='string'?index.get(id):undefined;
}
export function validOrganizationMembership(id:unknown,kind:AiGroupKind):id is OppositionOrganizationId{
 return oppositionOrganization(id)?.kinds.includes(kind)===true;
}
/** Stable across related assignments, independent of map retries and actor RNG.
 * Unaffiliated profiles remain unaffiliated. Explicit context and scope are
 * required; Quick Play, old saved sites and unconfigured campaigns retain parity. */
export function selectOppositionOrganization(kind:AiGroupKind,context?:Context,scope?:string,force?:Force):OppositionOrganizationId|undefined{
 if(!context||!scope||context==='military'&&!force)return undefined;
 const pool=OPPOSITION_ORGANIZATIONS.filter(x=>{
  const row:Organization=x;
  return row.context===context&&(!row.force||row.force===force)&&row.kinds.includes(kind);
 });
 if(!pool.length)return undefined;
 let h=2166136261;
 for(const ch of scope)h=Math.imul(h^ch.charCodeAt(0),16777619);
 return pool[(h>>>0)%pool.length]?.id;
}
