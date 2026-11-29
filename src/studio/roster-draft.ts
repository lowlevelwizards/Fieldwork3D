/** SU5.1: isolated plain-data roster draft; domain callbacks own validation. */
type RosterLike={members:{id:string}[]};
export type DraftChange='changed'|'unchanged'|'rejected';
type Edit<T>={operatorId:string;before:T;after:T};
const clone=<T>(value:T):T=>structuredClone(value);
// Roster records are serializable save data; compare their values, not object identity.
const same=(a:unknown,b:unknown):boolean=>JSON.stringify(a)===JSON.stringify(b);
export function createStudioRosterDraft<T extends RosterLike>(initial:T,limit=40){
 const base=clone(initial);let current=clone(base),revision=0,editing=false;
 const past:Edit<T>[]=[],future:Edit<T>[]=[];
 const cap=Math.max(1,Math.floor(Number.isFinite(limit)?limit:40));
 function change(operatorId:string,transform:(snapshot:T)=>T):DraftChange{
  if(editing||!current.members.some(m=>m.id===operatorId))return 'rejected';
  editing=true;
  try{
   const next=clone(transform(clone(current)));
   if(next.members.length!==current.members.length||next.members.some((m,i)=>
    m.id!==current.members[i].id||(m.id!==operatorId&&!same(m,current.members[i]))))return 'rejected';
   if(!same({...next,members:[]},{...current,members:[]}))return 'rejected';
   if(same(current,next))return 'unchanged';
   past.push({operatorId,before:current,after:next});
   if(past.length>cap)past.shift();
   current=next;future.length=0;revision++;return 'changed';
  }catch{return 'rejected';}finally{editing=false;}
 }
 function undo():boolean{
  if(editing)return false;const edit=past.pop();if(!edit)return false;
  current=edit.before;future.push(edit);revision++;return true;
 }
 function redo():boolean{
  if(editing)return false;const edit=future.pop();if(!edit)return false;
  current=edit.after;past.push(edit);revision++;return true;
 }
 function reset():boolean{
  if(editing)return false;const changed=!same(current,base)||past.length>0||future.length>0;
  if(!changed)return false;
  current=clone(base);past.length=0;future.length=0;revision++;return true;
 }
 return {read:()=>clone(current),readBaseline:()=>clone(base),change,undo,redo,reset,
  get revision(){return revision;},get dirty(){return !same(current,base);},
  get undoOperator(){return past.at(-1)?.operatorId??null;},
  get redoOperator(){return future.at(-1)?.operatorId??null;}};
}
