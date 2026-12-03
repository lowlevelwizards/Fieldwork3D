/** AD1: transfer one peripheral room to a new outer bay, even when the
 * existing floorplate contains no voids. Preserve room area, role inventory,
 * frontage, critical contacts and unit ownership. Keep the orthogonal
 * compiler authoritative; this module never emits walls or doors.
 */
import type {Blueprint} from './architectural-program.ts';
import {blueprintIssues} from './architectural-program.ts';
import {blueprintRelationshipCost,missingCriticalRoomContacts} from './spatial-program-fit.ts';
import {describeBlueprintGeometry} from './geometry-diversity.ts';
type Grid=(string|null)[][];
const protectedRoles=new Set(['hallway','aisle','guest','bathroom','restroom',
 'bedroom','exam','treatment']);
const openRoles=new Set(['living','kitchen','dining','sales','stockroom','loading',
 'storage','waiting','reception','lobby','hallway','aisle','cubicles','bay','equipment']);
const directions=[[-1,0],[1,0],[0,-1],[0,1]] as const;
const at=(g:Grid,r:number,c:number)=>g[r]?.[c]??null;
function trim(b:Blueprint):Blueprint{
 const cells=b.cells.map(row=>[...row]),widths=[...b.widths],depths=[...b.depths];
 const front={...b.front};
 while(cells.length>1&&cells[0].every(v=>!v)){cells.shift();depths.shift();front.row--;}
 while(cells.length>1&&cells.at(-1)!.every(v=>!v)){cells.pop();depths.pop();}
 while(widths.length>1&&cells.every(row=>!row[0])){
  cells.forEach(row=>row.shift());widths.shift();front.col--;
 }
 while(widths.length>1&&cells.every(row=>!row.at(-1))){
  cells.forEach(row=>row.pop());widths.pop();
 }
 return {...b,cells,widths,depths,front};
}
function connected(b:Blueprint):boolean{
 // A physical adjacency must support an ordinary door or an open edge.
 const g=b.cells.map(r=>[...r]),seen=new Set<string>();
 const pending=[[b.front.row,b.front.col]];
 while(pending.length){
  const [r,c]=pending.pop()!,key=r+':'+c;
  if(!at(g,r,c)||seen.has(key))continue;
  seen.add(key);
  for(const [dr,dc] of directions){
   const contact=dr===0?b.depths[r]:b.widths[c];
   const role=at(g,r,c),other=at(g,r+dr,c+dc);
   if(other&&(contact>=68||(role===other&&role!==null&&openRoles.has(role))))pending.push([r+dr,c+dc]);
  }
 }
 return seen.size===g.flat().filter(Boolean).length;
}
export function synthesizeOuterWing(plan:Blueprint,seed:number):Blueprint{
 if(plan.unitIds||plan.kind==='apartment'||plan.kind==='motel')return plan;
 const base=plan.cells.map(r=>[...r]),n=base.length,m=plan.widths.length;
 const inventory=base.flat(),original=describeBlueprintGeometry(plan);
 const originalIssues=new Set(blueprintIssues(plan));
 const originalMissing=new Set(missingCriticalRoomContacts(plan).map(p=>p.a+':'+p.b));
 const start=blueprintRelationshipCost(plan);
 let best:{plan:Blueprint;rank:number}|undefined;
 for(let r=0;r<n;r++)for(let c=0;c<m;c++){
  const role=base[r][c];
  if(!role||protectedRoles.has(role)||inventory.filter(v=>v===role).length!==1||
    (r===plan.front.row&&c===plan.front.col))continue;
  if(directions.filter(([dr,dc])=>at(base,r+dr,c+dc)).length>2)continue;
  // Add an outer row or column. Keeping the orthogonal coordinate and copying
  // the source bay dimension preserves the transferred room's physical area.
  for(let side=0;side<4;side++){
   const cells=base.map(row=>[...row]),widths=[...plan.widths],depths=[...plan.depths];
   const front={...plan.front};
   cells[r][c]=null;
   if(side===0||side===1){
    const row=Array<string|null>(m).fill(null);row[c]=role;
    if(side===0){cells.unshift(row);depths.unshift(plan.depths[r]);front.row++;}
    else {cells.push(row);depths.push(plan.depths[r]);}
   }else{
    const left=side===2;
    cells.forEach((row,i)=>left?row.unshift(i===r?role:null):row.push(i===r?role:null));
    if(left){widths.unshift(plan.widths[c]);front.col++;}
    else widths.push(plan.widths[c]);
   }
   const candidate=trim({...plan,cells,widths,depths,front});
   if(candidate.cells[candidate.front.row]?.[candidate.front.col]!==
      plan.cells[plan.front.row]?.[plan.front.col])continue;
   if(candidate.cells[candidate.front.row+1]?.[candidate.front.col])continue;
   if(!connected(candidate))continue;
   if(candidate.widths.reduce((a,b)=>a+b,0)>plan.widths.reduce((a,b)=>a+b,0)*1.45||
      candidate.depths.reduce((a,b)=>a+b,0)>plan.depths.reduce((a,b)=>a+b,0)*1.45)continue;
   if(blueprintIssues(candidate).some(issue=>!originalIssues.has(issue)))continue;
   if(missingCriticalRoomContacts(candidate).some(p=>!originalMissing.has(p.a+':'+p.b)))continue;
   const penalty=blueprintRelationshipCost(candidate)-start;
   if(penalty>18)continue;
   const geometry=describeBlueprintGeometry(candidate);
   if(geometry.shape===original.shape||geometry.area!==original.area||
      geometry.courtyards>original.courtyards||geometry.fill<55)continue;
   const tie=(Math.imul(seed^0x5bd1e995,(r+1)*71+(c+1)*131+(side+1)*173)>>>0)%37;
   const rank=penalty*2-geometry.concaveCorners*5+tie;
   if(!best||rank<best.rank)best={plan:candidate,rank};
  }
 }
 return best?{...best.plan,family:plan.family+' / outer wing'}:plan;
}
