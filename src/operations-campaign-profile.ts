/** Release A: opt-in military career, distinct from earlier rules-only saves. */
export type OperationsCampaignProfile={version:1;id:'light-infantry'};
export const OPERATIONS_PROFILE:OperationsCampaignProfile=Object.freeze({version:1,id:'light-infantry'});
export const OPERATIONS_START=Object.freeze({deployment:4,roster:8,funds:1200,reference:'us-army-ocp-2019',name:'Atlas Detachment'});
export function validOperationsProfile(value:unknown):value is OperationsCampaignProfile{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const p=value as Record<string,unknown>;
 return Object.keys(p).length===2&&p.version===1&&p.id==='light-infantry';
}
export function isOperationsCareer(c:{rules?:{template:string};operationsProfile?:unknown}|null|undefined):boolean{
 return c?.rules?.template==='operations'&&validOperationsProfile(c.operationsProfile);
}
