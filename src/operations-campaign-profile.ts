/** A1 legacy profile retained intact. B1 adds curated conventional forces. */
import type {OperationsForce} from './operations-content-foundation.ts';
export type OperationsCampaignProfile={version:1;id:'light-infantry'}|{version:2;id:'conventional';force:OperationsForce};
export const OPERATIONS_PROFILE:OperationsCampaignProfile=Object.freeze({version:1,id:'light-infantry'});
export const OPERATIONS_START=Object.freeze({deployment:4,roster:8,funds:1200,reference:'us-army-ocp-2019',name:'Atlas Detachment'});
export const OPERATIONS_FORCES=Object.freeze({
 western:{label:'Western Conventional',name:'Atlas Detachment',reference:'us-army-m81-1990',weapon:'ar-m16a2'},
 eastern:{label:'Eastern Conventional',name:'Boreal Detachment',reference:'russian-flora-2000',weapon:'ak-ak74'}
});
export const newOperationsProfile=(force:OperationsForce):OperationsCampaignProfile=>({version:2,id:'conventional',force});
export function validOperationsProfile(value:unknown):value is OperationsCampaignProfile{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const p=value as Record<string,unknown>;
 return Object.keys(p).length===2&&p.version===1&&p.id==='light-infantry'||
  Object.keys(p).length===3&&p.version===2&&p.id==='conventional'&&(p.force==='western'||p.force==='eastern');
}
export function isOperationsCareer(c:{rules?:{template:string};operationsProfile?:unknown}|null|undefined):boolean{
 return c?.rules?.template==='operations'&&validOperationsProfile(c.operationsProfile);
}
export function operationsForce(c:{rules?:{template:string};operationsProfile?:unknown}|null|undefined):OperationsForce|undefined{
 if(!c||!isOperationsCareer(c)||!validOperationsProfile(c.operationsProfile))return undefined;
 return c.operationsProfile.version===2?c.operationsProfile.force:undefined;
}
