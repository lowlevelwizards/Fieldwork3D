/** AD6: a later addition or conversion grows out of an existing building
 * rather than replacing its whole program. Keep original room identity and
 * public frontage; new space joins a credible neighboring function.
 */
import {blueprintIssues,type Blueprint} from './architectural-program.ts';
import {blueprintRelationshipCost,missingCriticalRoomContacts,roleFragmentCount} from './spatial-program-fit.ts';
import {describeBlueprintGeometry} from './geometry-diversity.ts';
import {roomCapacityTarget} from './functional-bay-sizing.ts';
type Rule={role:string;hosts:readonly string[];convert:readonly string[]};
const rules:Partial<Record<Blueprint['kind'],Rule>>={
 house:{role:'study',hosts:['living','hallway','dining'],convert:['living','storage']},
 townhouse:{role:'mudroom',hosts:['kitchen','hallway','dining'],convert:['storage','living']},
 retail:{role:'stockroom',hosts:['service','sales','stockroom'],convert:['storage','sales']},
 office:{role:'meeting',hosts:['office','lobby','hallway','cubicles'],convert:['office','cubicles']},
 garage:{role:'workshop',hosts:['bay','parts','aisle'],convert:['bay','storage']},
 warehouse:{role:'packing',hosts:['loading','storage','aisle'],convert:['storage','loading']},
 restaurant:{role:'service',hosts:['kitchen','dining','pantry'],convert:['storage','dining']},
 utility:{role:'maintenance',hosts:['equipment','service','control'],convert:['storage','equipment']},
 clinic:{role:'supply',hosts:['hallway','staff','treatment'],convert:['storage','staff']}
};
const occupied=(b:Blueprint)=>b.cells.flat().filter(Boolean).length;
const total=(b:Blueprint)=>describeBlueprintGeometry(b).area;
const missing=(b:Blueprint)=>new Set(missingCriticalRoomContacts(b).map(p=>p.a+'|'+p.b));
const openRoles=['living','dining','kitchen','sales','stockroom','cubicles','waiting','reception','equipment','bay','loading','storage','hallway','aisle'];
function valid(original:Blueprint,candidate:Blueprint):boolean{
 const issues=new Set(blueprintIssues(original)),old=missing(original);
 return !blueprintIssues(candidate).some(v=>!issues.has(v))&&
  !missingCriticalRoomContacts(candidate).some(p=>!old.has(p.a+'|'+p.b))&&
  candidate.cells[candidate.front.row]?.[candidate.front.col]===original.cells[original.front.row]?.[original.front.col]&&
  !candidate.cells[candidate.front.row+1]?.[candidate.front.col]&&
  openRoles.every(r=>roleFragmentCount(candidate,r)<=Math.max(1,roleFragmentCount(original,r)))&&
  blueprintRelationshipCost(candidate)-blueprintRelationshipCost(original)<=45;
}
export function evolveConstruction(plan:Blueprint,seed:number):Blueprint{
 const rule=rules[plan.kind];
 if(!rule||plan.unitIds)return plan;
 const area=total(plan),shape=describeBlueprintGeometry(plan).shape;
 const n=plan.cells.length,m=plan.widths.length;
 const capacity=roomCapacityTarget(rule.role);
 const candidates:{plan:Blueprint;rank:number}[]=[];
 const offer=(candidate:Blueprint,kind:'addition'|'conversion',index:number)=>{
  if(!valid(plan,candidate))return;
  const geom=describeBlueprintGeometry(candidate);
  if(kind==='addition'&&(geom.shape===shape||geom.area>area*1.28||geom.fill<55||
    occupied(candidate)!==occupied(plan)+1))return;
  if(kind==='conversion'&&geom.area!==area)return;
  const bias=((seed>>>0)%2===0)===(kind==='addition')?0:40;
  const rank=bias+(Math.imul(seed^0x3a72e91,index*137+17)>>>0)%31;
  candidates.push({plan:{...candidate,family:plan.family+' / historic '+kind+' '+rule.role},rank});
 };
 for(let r=0;r<n;r++)for(let c=0;c<m;c++){
  const role=plan.cells[r][c];
  if(!role)continue;
  if(rule.convert.includes(role)&&role!==rule.role&&
     !(r===plan.front.row&&c===plan.front.col)&&
     plan.cells.flat().filter(v=>v===role).length>=2&&
     plan.widths[c]>=capacity.w&&plan.depths[r]>=capacity.d){
   const cells=plan.cells.map(row=>[...row]);cells[r][c]=rule.role;
   offer({...plan,cells},'conversion',r*m+c+1);
  }
  if(!rule.hosts.includes(role))continue;
  // Add at most one actual module at the back or either side. No front
  // additions: existing arrival, street setback and main door remain stable.
  for(const side of ['rear','west','east'] as const){
   if(side==='rear'&&r!==0||side==='west'&&c!==0||side==='east'&&c!==m-1)continue;
   if(side==='rear'&&plan.widths[c]<Math.max(84,capacity.w)||
      side!=='rear'&&plan.depths[r]<Math.max(84,capacity.d))continue;
   const cells=plan.cells.map(row=>[...row]),widths=[...plan.widths],depths=[...plan.depths],front={...plan.front};
   if(side==='rear'){
    const row=Array<string|null>(m).fill(null);row[c]=rule.role;
    cells.unshift(row);depths.unshift(Math.max(104,capacity.d));front.row++;
   }else{
    const west=side==='west';
    cells.forEach((row,i)=>west?row.unshift(i===r?rule.role:null):row.push(i===r?rule.role:null));
    if(west){widths.unshift(Math.max(106,capacity.w));front.col++;}
    else widths.push(Math.max(106,capacity.w));
   }
   offer({...plan,cells,widths,depths,front},'addition',(r*m+c+1)*4+['rear','west','east'].indexOf(side));
  }
 }
 candidates.sort((a,b)=>a.rank-b.rank);
 return candidates[0]?.plan??plan;
}
