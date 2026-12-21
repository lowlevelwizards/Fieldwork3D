/** Equipment authorization is earned, not issued. All keys resolve in the same
 * conventional catalog used by Studio, stores, and deployment. */
import {FAMILY_PRESETS} from './equipment-weapon-families.ts';
import {EQUIPMENT_CATALOG} from './equipment-catalog.ts';
import {WEAPON_ATTACHMENTS} from './equipment-weapon-assemblies.ts';
import {WARDROBE_ITEMS} from './operator-wardrobe-data.ts';
import {FIELD_ITEMS,type FieldItemId} from './equipment-field-inventory.ts';
import {OPERATIONS_CONTENT,operationsContentTier,type OperationsForce,type OperationsTier} from './operations-content-foundation.ts';
type Item=readonly [kind:string,id:string];
type Reward={id:string;label:string;items:readonly Item[];early?:boolean};
export type CommandCatalog=Readonly<{force:OperationsForce;baseline:0|OperationsTier;earned:readonly string[]}>;
const early:readonly Reward[]=[
 {id:'web-light',label:'Webbing flashlight',items:[['equipment','utility-web-light']]},
 {id:'field-trousers',label:'ACU trousers',items:[['wardrobe-style','acu-trousers']]},
 {id:'flash',label:'Flashbangs',items:[['equipment','tactical-flash'],['field','flashbang']]},
 {id:'carrier',label:'Basic plate carrier',items:[['equipment','armor-carrier'],['wardrobe-style','plate-standard']]},
 {id:'camo-west',label:'Three-color desert camouflage',items:[['camouflage','three-color-desert']],early:true},
 {id:'camo-east',label:'Berezka camouflage',items:[['camouflage','berezka']],early:true},
 {id:'sling',label:'Two-point sling',items:[['attachment','sling-two-point']]},
 {id:'optic',label:'Reflex optic',items:[['attachment','optic-reflex']]},
 {id:'smoke',label:'Smoke grenades',items:[['equipment','tactical-smoke'],['field','smoke']]},
 {id:'frag',label:'Fragmentation grenades',items:[['field','frag']]},
 {id:'door-wedge',label:'Door wedges',items:[['equipment','utility-wedge'],['field','wedge']]},
 {id:'modern-west',label:'M4A1 carbine',items:[['weapon-preset','ar-m4a1'],['equipment','primary-carbine']]},
 {id:'modern-east',label:'AK-74M',items:[['weapon-preset','ak-ak74m']]},
 {id:'east-carbine',label:'AKS-74U carbine',items:[['weapon-preset','ak-aks74u'],['equipment','primary-carbine']]},
 {id:'day-pack',label:'Day pack',items:[['equipment','backpack-day'],['wardrobe-style','day-pack']]},
 {id:'ir-nvg',label:'Monocular night vision',items:[['equipment','utility-nvg'],['night-vision','monocular']]},
];
const make=(force:OperationsForce)=>{
 const tier=([kind,id]:Item)=>operationsContentTier(force,kind,id);
 const authored=early.filter(o=>!o.id.endsWith('-west')||force==='western').filter(o=>!o.id.endsWith('-east')&&o.id!=='east-carbine'||force==='eastern').map(o=>({...o,items:o.items.filter(x=>tier(x)!==undefined)})).filter(o=>o.items.length);
 const seen=new Set(authored.flatMap(o=>o.items.map(x=>x.join(':'))));
 const rest:Reward[]=[];
 for(const row of [...OPERATIONS_CONTENT].sort((a,b)=>a.tier-b.tier)){
  const pair:Item=[row.kind,row.id],id=pair.join(':'),n=tier(pair);
  if(n===undefined||n===1||seen.has(id))continue;
  const label=row.kind==='weapon-preset'?FAMILY_PRESETS.find(x=>x.id===row.id)?.name:
   row.kind==='equipment'?EQUIPMENT_CATALOG[row.id]?.name:
   row.kind==='attachment'?WEAPON_ATTACHMENTS[row.id]?.name:
   row.kind==='wardrobe-style'?WARDROBE_ITEMS.find(x=>x.id===row.id)?.name:
   row.kind==='field'?FIELD_ITEMS[row.id as FieldItemId]?.name:undefined;
  seen.add(id);rest.push({id,label:label??row.id.replaceAll('-',' '),items:[pair]});
 }
 const advanced=force==='western'?'weapon-preset:ar-mk18':'weapon-preset:ak-ak105';
 const tail=rest.filter(x=>x.id!==advanced&&x.id!=='night-vision:dual-tube');
 return [...authored.filter(x=>x.id!=='ir-nvg'),...tail.slice(0,12),...rest.filter(x=>x.id===advanced),...tail.slice(12),
  ...authored.filter(x=>x.id==='ir-nvg'),...rest.filter(x=>x.id==='night-vision:dual-tube')];
};
const paths={western:make('western'),eastern:make('eastern')};
const rewardsByItem={western:new Map<string,Reward>(),eastern:new Map<string,Reward>()};
const tracks:Record<OperationsForce,readonly Reward[][]>={western:[],eastern:[]};
for(const force of ['western','eastern'] as const){
 for(const reward of paths[force])for(const [kind,id] of reward.items)rewardsByItem[force].set(kind+':'+id,reward);
 tracks[force]=Array.from({length:7},(_,baseline)=>paths[force].filter(reward=>reward.items.some(([kind,id])=>{
  const tier=operationsContentTier(force,kind,id)!;
  return baseline===0?!!reward.early||tier>1:tier>baseline;
 })));
}
const stages=(c:CommandCatalog)=>tracks[c.force][c.baseline];
const ranks={western:tracks.western.map(t=>new Map(t.map((r,i)=>[r.id,i+1]))),
 eastern:tracks.eastern.map(t=>new Map(t.map((r,i)=>[r.id,i+1])))};
export function commandRewardRank(c:CommandCatalog,kind:string,id:string){
 const reward=rewardsByItem[c.force].get(kind+':'+id);
 return reward?ranks[c.force][c.baseline].get(reward.id)??null:null;
}
export const startCommandCatalog=(force:OperationsForce,baseline:CommandCatalog['baseline']=0):CommandCatalog=>({force,baseline,earned:[]});
export function validCommandCatalog(raw:unknown):raw is CommandCatalog{
 if(!raw||typeof raw!=='object')return false;
 const c=raw as CommandCatalog;
 if(Object.keys(c).length!==3||!Object.hasOwn(paths,c.force)||!Number.isInteger(c.baseline)||c.baseline<0||c.baseline>6||!Array.isArray(c.earned))return false;
 const track=stages(c);
 return c.earned.length<=track.length&&c.earned.every((key,i)=>key===track[i]?.id);
}
export function commandRewardRequirement(c:CommandCatalog){
 const n=c.earned.length+1,next=stages(c)[n-1];
 return next?{...next,merit:n*4,successful:n}:null;
}
export function commandCatalogAllows(c:CommandCatalog,kind:string,id:string,tier:OperationsTier){
 const reward=rewardsByItem[c.force].get(kind+':'+id);
 if(c.baseline>=tier||tier===1&&!(c.baseline===0&&reward?.early))return true;
 return !!reward&&c.earned.includes(reward.id);
}
export function commandRewardChanges(before:CommandCatalog|undefined,after:CommandCatalog|undefined){
 if(!after)return [];
 const known=new Set(before?.earned??[]);
 return paths[after.force].filter(r=>after.earned.includes(r.id)&&!known.has(r.id));
}
