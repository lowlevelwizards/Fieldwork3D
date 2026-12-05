/** Fictional gameplay quantities only; not real-world protection ratings. */
export const SHIELD_PROFILES=Object.freeze({
 compact:{label:'Compact Shield',massKg:4,bulk:3,integrity:6,handling:'mobile'},
 heavy:{label:'Heavy Shield',massKg:8,bulk:5,integrity:10,handling:'burdensome'}
} as const);
export type ShieldModel=keyof typeof SHIELD_PROFILES;
export type ShieldIssue=Readonly<{model:ShieldModel;condition:number}>;
export function validShieldModel(value:unknown):value is ShieldModel{
 return value==='compact'||value==='heavy';
}
export function readShieldIssue(raw:unknown):ShieldIssue|undefined{
 if(!raw||typeof raw!=='object')return undefined;
 const issue=raw as Partial<ShieldIssue>;
 if(!validShieldModel(issue.model)||typeof issue.condition!=='number'||!Number.isFinite(issue.condition))return undefined;
 return {model:issue.model,condition:Math.max(0,Math.min(SHIELD_PROFILES[issue.model].integrity,Math.floor(issue.condition)))};
}
export function newShieldIssue(model:ShieldModel):ShieldIssue{
 return {model,condition:SHIELD_PROFILES[model].integrity};
}
export function shieldMass(issue:ShieldIssue|undefined):number{
 return issue?SHIELD_PROFILES[issue.model].massKg:0;
}
export function shieldBulk(issue:ShieldIssue|undefined):number{
 return issue?SHIELD_PROFILES[issue.model].bulk:0;
}
