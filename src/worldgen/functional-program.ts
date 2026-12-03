/** SD2: repair the authored role program, not the resulting geometry. */
import type {Blueprint} from './architectural-program.ts';
import type {BuildingArchetype,Site,SiteScale} from '../breach-site.ts';
import {missingCriticalRoomContacts,blueprintRelationshipCost} from './spatial-program-fit.ts';
import {roomFloorArea} from './room-footprint.ts';
import {describeSpatialDesign} from './spatial-design.ts';

type Rule={core:readonly (readonly string[])[];continuous:readonly string[]};
const rules:Record<BuildingArchetype,Rule>={
 house:{core:[['living','studio'],['kitchen'],['bedroom','studio'],['bathroom']],continuous:['kitchen','dining','living']},
 townhouse:{core:[['living'],['kitchen'],['bedroom'],['bathroom']],continuous:['kitchen','dining','living']},
 apartment:{core:[['living','studio'],['kitchen'],['bedroom','studio'],['bathroom']],continuous:['kitchen']},
 retail:{core:[['sales'],['checkout'],['stockroom','storage']],continuous:['sales','checkout','stockroom']},
 office:{core:[['office','cubicles'],['reception','lobby']],continuous:['cubicles','reception','lobby']},
 garage:{core:[['bay','workshop'],['parts','storage']],continuous:['reception','waiting']},
 warehouse:{core:[['storage','stockroom'],['loading','packing'],['aisle','hallway']],continuous:['packing']},
 restaurant:{core:[['kitchen'],['dining'],['restroom','bathroom']],continuous:['kitchen','dining','reception','checkout']},
 motel:{core:[['guest'],['hallway','lobby'],['reception','lobby']],continuous:['reception','lobby']},
 utility:{core:[['equipment'],['control','maintenance'],['service','maintenance']],continuous:['control']},
 clinic:{core:[['exam','treatment'],['reception'],['waiting','lobby'],['supply','storage']],continuous:['waiting','reception']}
};
type Cell={r:number;c:number;role:string;area:number;owner:string};
const owned=(b:Blueprint,r:number,c:number)=>b.unitIds?.[r]?.[c]??'SHARED';
const cellsOf=(b:Blueprint):Cell[]=>b.cells.flatMap((row,r)=>row.flatMap((role,c)=>role?
 [{r,c,role,area:b.widths[c]*b.depths[r],owner:owned(b,r,c)}]:[]));
const key=(c:Cell)=>c.r+':'+c.c;
const near=(a:Cell,b:Cell)=>Math.abs(a.r-b.r)+Math.abs(a.c-b.c)===1;
const components=(cells:Cell[]):Cell[][]=>{
 const pending=new Set(cells.map(key)),out:Cell[][]=[];
 for(const start of cells){
  if(!pending.delete(key(start)))continue;
  const group=[start];
  for(let i=0;i<group.length;i++)for(const other of cells)
   if(other.owner===group[i].owner&&near(group[i],other)&&pending.delete(key(other)))group.push(other);
  out.push(group);
 }
 return out.sort((a,b)=>b.reduce((s,c)=>s+c.area,0)-a.reduce((s,c)=>s+c.area,0)||key(a[0]).localeCompare(key(b[0])));
};
const sum=(cells:Cell[])=>cells.reduce((s,c)=>s+c.area,0);
export type ProgramIssue={code:'missing-core'|'fragmented-role'|'capacity-balance';role:string;owner:string;count?:number;actual?:number;target?:number};
export function kitchenCapacityTarget(subtype:string):number{
 // Target share of the combined kitchen+dining allocation, not total floor.
 return subtype==='cafe'?.34:subtype==='diner'?.40:.46;
}
/** Advisory lower share of occupied floor for the principal activity.
 * Targets are game-planning defaults, not regulatory floor-area standards.
 * More independent units/bays remain valid as capacity increases. */
const capacity:Record<BuildingArchetype,{roles:readonly string[];minimum:number}>={
 house:{roles:['living','dining','kitchen','studio'],minimum:.25},
 townhouse:{roles:['living','dining','kitchen'],minimum:.25},
 apartment:{roles:['living','dining','kitchen','studio'],minimum:.25},
 retail:{roles:['sales','checkout'],minimum:.42},
 office:{roles:['office','cubicles','meeting'],minimum:.36},
 garage:{roles:['bay','workshop'],minimum:.38},
 warehouse:{roles:['storage','stockroom','loading','packing'],minimum:.48},
 restaurant:{roles:['dining'],minimum:.34},
 motel:{roles:['guest'],minimum:.30},
 utility:{roles:['equipment','control','maintenance'],minimum:.36},
 clinic:{roles:['exam','treatment'],minimum:.28}
};
function principalCapacity(kind:BuildingArchetype,subtype:string,scale:SiteScale='medium'){
 const base=capacity[kind];
 const minimum=kind==='retail'&&subtype==='convenience-store'?.48:
  kind==='office'&&subtype==='open-workplace'?.44:
  kind==='restaurant'&&subtype==='cafe'?.39:
  kind==='warehouse'&&subtype==='bulk-storage'?.56:base.minimum;
 const commercial=['retail','office','warehouse','garage','restaurant','utility','clinic'].includes(kind);
 return {...base,minimum:Math.max(.20,minimum+(commercial&&scale==='large'?.03:scale==='small'?-.025:0))};
}
function issuesFor(cells:Cell[],kind:BuildingArchetype,subtype:string,scale:SiteScale):ProgramIssue[]{
 const rule=rules[kind],issues:ProgramIssue[]=[];
 for(const owner of new Set(cells.map(c=>c.owner))){
  const group=cells.filter(c=>c.owner===owner);
  if(kind==='apartment'&&owner==='SHARED'&&group.every(c=>['hallway','lobby','service'].includes(c.role)))continue;
  for(const alternatives of rule.core)if(!group.some(c=>alternatives.includes(c.role)))
   issues.push({code:'missing-core',role:alternatives.join('|'),owner});
  for(const role of rule.continuous){
   const count=components(group.filter(c=>c.role===role)).length;
   if(count>1)issues.push({code:'fragmented-role',role,owner,count});
  }
  const cap=principalCapacity(kind,subtype,scale);
  const actualShare=sum(group.filter(c=>cap.roles.includes(c.role)))/Math.max(1,sum(group));
  if(actualShare+.025<cap.minimum)issues.push({code:'capacity-balance',role:cap.roles.join('|'),owner,actual:actualShare,target:cap.minimum});
  if(kind==='restaurant'){
   const kitchen=sum(group.filter(c=>c.role==='kitchen')),dining=sum(group.filter(c=>c.role==='dining'));
   const actual=kitchen/Math.max(1,kitchen+dining),target=kitchenCapacityTarget(subtype);
   if(kitchen&&dining&&actual>target+.025)issues.push({code:'capacity-balance',role:'kitchen',owner,actual,target});
  }
 }
 return issues;
}
export const inspectBlueprintProgram=(b:Blueprint,subtype='',scale:SiteScale='medium')=>issuesFor(cellsOf(b),b.kind,subtype,scale);
const privateRoles=new Set(['bedroom','bathroom','half-bath','restroom','guest','exam','treatment','studio']);
const spine=new Set(['hallway','aisle']);
const publicRoles=new Set(['living','dining','foyer','vestibule','reception','waiting','lobby','sales','checkout']);
const classOf=(r:string)=>privateRoles.has(r)?'private':publicRoles.has(r)?'public':'service';
const weights=(issues:ProgramIssue[])=>issues.reduce((s,i)=>s+(i.code==='missing-core'?100:i.code==='fragmented-role'?(i.count!-1)*(i.role==='kitchen'?90:24):Math.round(Math.abs(i.actual!-i.target!)*180)),0);
export function repairFunctionalProgram(plan:Blueprint,subtype='',scale:SiteScale='medium'):Blueprint{
 // Ownership and suite entry topology are already authored; diagnose rather
 // than relocating them in this release.
 if(plan.unitIds||plan.kind==='apartment'||plan.kind==='motel')return plan;
 const cells=plan.cells.map(row=>[...row]);
 const b:Blueprint={...plan,cells};
 const movable=cellsOf(b).filter(c=>!(c.r===b.front.row&&c.c===b.front.col)&&!spine.has(c.role)&&!privateRoles.has(c.role));
 const originalIssues=inspectBlueprintProgram(plan,subtype,scale);
 if(!originalIssues.length&&!missingCriticalRoomContacts(plan).length)return plan;
 const missing=originalIssues.filter(i=>i.code==='missing-core').map(i=>i.role);
 const admissible=()=>inspectBlueprintProgram(b,subtype,scale).filter(i=>i.code==='missing-core').every(i=>missing.includes(i.role));
 const cost=()=>weights(inspectBlueprintProgram(b,subtype,scale))+missingCriticalRoomContacts(b).length*12+blueprintRelationshipCost(b)*.04;
 let best=cost(),changed=false;
 // Restore a missing core activity only from surplus non-private rooms,
 // without sacrificing any existing required activity or entrance/spine.
 // Keep the original fallback if no safe substitution improves the program.
 for(let pass=0;pass<2;pass++){
  const missingNow=inspectBlueprintProgram(b,subtype,scale).filter(i=>i.code==='missing-core');
  let choice:{cell:Cell;role:string;score:number}|undefined;
  const all=cellsOf(b);
  for(const issue of missingNow)for(const cell of movable){
   const old=cells[cell.r][cell.c]!;
   if(all.filter(c=>c.role===old).length<2||privateRoles.has(old))continue;
   for(const role of issue.role.split('|')){
    // No new private room or wet room in the generic program pass.
    if(privateRoles.has(role)||spine.has(role)||classOf(old)!==classOf(role))continue;
    cells[cell.r][cell.c]=role;
    const score=cost();
    if(admissible()&&score<best-.01&&(!choice||score<choice.score-.01))choice={cell,role,score};
    cells[cell.r][cell.c]=old;
   }
  }
  if(!choice)break;
  cells[choice.cell.r][choice.cell.c]=choice.role;best=choice.score;changed=true;
 }
 // A bounded swap pass: preserve inventory and don't move across privacy or
 // public/service boundaries. Real doors and circulation remain compiler-owned.
 for(let pass=0;pass<3;pass++){
  let choice:{a:Cell;b:Cell;score:number}|undefined;
  for(let i=0;i<movable.length;i++)for(let j=i+1;j<movable.length;j++){
   const a=movable[i],z=movable[j],ar=cells[a.r][a.c]!,zr=cells[z.r][z.c]!;
   if(ar===zr||classOf(ar)!==classOf(zr))continue;
   cells[a.r][a.c]=zr;cells[z.r][z.c]=ar;
   const score=cost();
   cells[a.r][a.c]=ar;cells[z.r][z.c]=zr;
   if(score<best-.01&&(!choice||score<choice.score-.01))choice={a,b:z,score};
  }
  if(!choice)break;
  const {a,b:z,score}=choice;
  [cells[a.r][a.c],cells[z.r][z.c]]=[cells[z.r][z.c],cells[a.r][a.c]];
  best=score;changed=true;
 }
 // Scale the existing principal activity rather than stamping another room.
 // Adjacent conversions use only surplus support cells, preserve ownership
 // and core roles, and never increase a role's fragmentation.
 const cap=principalCapacity(plan.kind,subtype,scale);
 for(let pass=0;pass<2;pass++){
  if(!inspectBlueprintProgram(b,subtype,scale).some(i=>i.code==='capacity-balance'&&i.role===cap.roles.join('|')))break;
  const all=cellsOf(b);
  const beforeFragments=weights(inspectBlueprintProgram(b,subtype,scale).filter(i=>i.code==='fragmented-role'));
  let choice:{cell:Cell;role:string;score:number}|undefined;
  for(const cell of movable){
   const old=cells[cell.r][cell.c]!;
   if(cap.roles.includes(old)||all.filter(c=>c.role===old).length<2)continue;
   for(const role of cap.roles){
    if(privateRoles.has(role)||classOf(old)!==classOf(role)||!all.some(c=>c.role===role&&near(c,cell)))continue;
    cells[cell.r][cell.c]=role;
    const score=cost();
    const fragments=weights(inspectBlueprintProgram(b,subtype,scale).filter(i=>i.code==='fragmented-role'));
    if(admissible()&&fragments<=beforeFragments&&score<best-.01&&(!choice||score<choice.score-.01))choice={cell,role,score};
    cells[cell.r][cell.c]=old;
   }
  }
  if(!choice)break;
  cells[choice.cell.r][choice.cell.c]=choice.role;best=choice.score;changed=true;
 }
 // Restaurant expansion creates redundant complete kitchens. Re-purpose
 // detached islands to adjacent customer or support activities. Keep a real
 // anchor kitchen and never erase existing unique core functions.
 if(plan.kind==='restaurant'){
  for(let pass=0;pass<8;pass++){
   const kitchens=components(cellsOf(b).filter(c=>c.role==='kitchen'));
   if(kitchens.length<2)break;
   const outliers=kitchens.slice(1).flat();
   let choice:{cell:Cell;role:string;score:number}|undefined;
   for(const cell of outliers){
    if(cell.r===b.front.row&&cell.c===b.front.col)continue;
    const neighbors=cellsOf(b).filter(c=>near(c,cell));
    for(const role of ['dining','pantry','service']){
     if(!neighbors.some(c=>c.role===role))continue;
     cells[cell.r][cell.c]=role;
     const score=cost();
     if(admissible()&&score<best-.01&&(!choice||score<choice.score-.01))choice={cell,role,score};
     cells[cell.r][cell.c]='kitchen';
    }
   }
   if(!choice){
    // If no local activity touches a detached island, it is support space,
    // not a second full kitchen. Convert the whole island atomically.
    const island=kitchens.at(-1)!;
    if(island.some(c=>c.r===b.front.row&&c.c===b.front.col))break;
    for(const c of island)cells[c.r][c.c]='service';
    const score=cost();
    if(admissible()&&score<best-.01){best=score;changed=true;continue;}
    for(const c of island)cells[c.r][c.c]='kitchen';
    break;
   }
   cells[choice.cell.r][choice.cell.c]=choice.role;best=choice.score;changed=true;
  }
  // Grow seating on the edge of an oversized contiguous kitchen only when
  // it improves balance without fragmenting that remaining kitchen.
  for(let pass=0;pass<3;pass++){
   const all=cellsOf(b),ks=all.filter(c=>c.role==='kitchen');
   if(ks.length<=1||!inspectBlueprintProgram(b,subtype,scale).some(i=>i.code==='capacity-balance'&&i.role==='kitchen'))break;
   let choice:{cell:Cell;score:number}|undefined;
   for(const c of ks){
    if(c.r===b.front.row&&c.c===b.front.col||!all.some(o=>o.role==='dining'&&near(c,o)))continue;
    cells[c.r][c.c]='dining';
    const score=cost();
    if(components(cellsOf(b).filter(o=>o.role==='kitchen')).length===1&&admissible()&&score<best-.01&&(!choice||score<choice.score-.01))choice={cell:c,score};
    cells[c.r][c.c]='kitchen';
   }
   if(!choice)break;
   cells[choice.cell.r][choice.cell.c]='dining';best=choice.score;changed=true;
  }
 }
 return changed?{...b,family:plan.family+' / functional program'}:plan;
}
export function inspectSiteProgram(site:Site):ProgramIssue[]{
 if(!site.archetype)return [];
 const kind=site.archetype,rule=rules[kind],model=describeSpatialDesign(site),out:ProgramIssue[]=[];
 // Scope by structure and unit. Private repeated guest rooms and independent
 // apartments never count as accidental repetition.
 const scopes=new Map<string,typeof model.zones>();
 for(const z of model.zones){
  const space=model.spaces.find(s=>s.id===z.spaceId)!;
  const key=JSON.stringify([space.structureId,space.unitId]);
  scopes.set(key,[...(scopes.get(key)??[]),z]);
 }
 for(const [owner,zones] of scopes){
  const [structure,unit]=JSON.parse(owner);
  const roles=new Set(zones.map(z=>z.role));
  if(structure==='PRIMARY'&&!(kind==='apartment'&&unit==='SHARED'))
   for(const alternatives of kind==='motel'?(unit==='SHARED'?rule.core.filter(g=>!g.includes('guest')):[['guest'],['bathroom']]):rule.core)if(!alternatives.some(r=>roles.has(r)))
    out.push({code:'missing-core',role:alternatives.join('|'),owner});
  for(const role of rule.continuous){
   const count=new Set(zones.filter(z=>z.role===role).map(z=>z.spaceId)).size;
   if(count>1)out.push({code:'fragmented-role',role,owner,count});
  }
  const areaFor=(selected:readonly string[])=>site.rooms.filter(r=>zones.some(z=>selected.includes(z.role)&&z.roomIds.includes(r.id))).reduce((s,r)=>s+roomFloorArea(r),0);
  if(structure==='PRIMARY'&&kind!=='motel'&&!(kind==='apartment'&&unit==='SHARED')){
   const cap=principalCapacity(kind,site.identity?.subtype??'',site.scale);
   const actual=areaFor(cap.roles)/Math.max(1,areaFor([...roles]));
   if(actual+.025<cap.minimum)out.push({code:'capacity-balance',role:cap.roles.join('|'),owner,actual,target:cap.minimum});
  }
  if(kind==='restaurant'){
   const area=(role:string)=>site.rooms.filter(r=>zones.some(z=>z.role===role&&z.roomIds.includes(r.id))).reduce((s,r)=>s+roomFloorArea(r),0);
   const kitchen=area('kitchen'),dining=area('dining'),actual=kitchen/Math.max(1,kitchen+dining),target=kitchenCapacityTarget(site.identity?.subtype??'');
   if(kitchen&&dining&&actual>target+.025)out.push({code:'capacity-balance',role:'kitchen',owner,actual,target});
  }
 }
 return out;
}
