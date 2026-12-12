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

/** Campaign storage for reusable game items. A returned damaged object
 * retains its actual condition; changing selection is never free repair. */
export const SHIELD_STOCK_LIMIT=64;
export const SHIELD_GAME_PRICE:Readonly<Record<ShieldModel,number>>={compact:250,heavy:400};
export function readShieldStock(raw:unknown):ShieldIssue[]{
 return Array.isArray(raw)?raw.slice(0,SHIELD_STOCK_LIMIT).flatMap(x=>{
  const issue=readShieldIssue(x);return issue?[issue]:[];
 }):[];
}
export function quoteShieldExchange(previous:ShieldIssue|undefined,requested:ShieldModel|null,stock:readonly ShieldIssue[],prices:Readonly<Record<ShieldModel,number>>=SHIELD_GAME_PRICE){
 if(requested!==null&&!validShieldModel(requested))return null;
 if((previous?.model??null)===requested)return {issue:previous,stock:[...stock],cost:0};
 const available=readShieldStock(stock);
 let issue:ShieldIssue|undefined,cost=0;
 if(requested){
  const ready=available.findIndex(x=>x.model===requested&&x.condition>0);
  const index=ready>=0?ready:available.findIndex(x=>x.model===requested);
  if(index>=0)issue=available.splice(index,1)[0];
  else {issue=newShieldIssue(requested);cost=prices[requested];}
 }
 if(previous){
  if(available.length>=SHIELD_STOCK_LIMIT)return null;
  available.push(previous);
 }
 return {issue,stock:available,cost};
}
/** Settlement cannot invent issue or improve its condition. A null receipt
 * means the issued item was left behind. Missing/malformed legacy reports
 * retain existing ownership. */
export function settledShieldIssue(previous:ShieldIssue|undefined,raw:unknown):ShieldIssue|undefined{
 if(!previous)return undefined;
 if(raw===null)return undefined;
 const next=readShieldIssue(raw);
 return next?.model===previous.model?{model:previous.model,condition:Math.min(previous.condition,next.condition)}:previous;
}

/** Fictional workshop credit quote. No repair on equip or save normalization. */
export function shieldServiceCost(issue:ShieldIssue|undefined):number{
 if(!issue)return 0;
 const missing=SHIELD_PROFILES[issue.model].integrity-issue.condition;
 return missing>0?Math.min(SHIELD_GAME_PRICE[issue.model],missing*25):0;
}
export function shieldStockSummary(stock:readonly ShieldIssue[],model:ShieldModel){
 const items=readShieldStock(stock).filter(x=>x.model===model);
 return {ready:items.filter(x=>x.condition>0).length,disabled:items.filter(x=>x.condition===0).length,
  nextCondition:items.find(x=>x.condition>0)?.condition??null};
}
