/** Mode-owned, detached, reversible preparation transaction. No storage or UI dependencies.
 * Campaign transforms must call the Campaign authority, never a roster replacement.
 * No staged edit is published until the explicit commit succeeds. */
export type StudioTransactionResult={ok:true;changed:boolean}|{ok:false;reason:string};
type Ports<T>={
 read:()=>T|null;allowed:()=>boolean;publish:(state:T)=>void;persist:()=>boolean;
 onCommitted?:()=>void;
};
type Snapshot<T>={before:T;after:T;label:string};
const copy=<T>(v:T):T=>structuredClone(v);
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const denied=(reason:string):StudioTransactionResult=>({ok:false,reason});
export function createStudioModeTransaction<T extends object>(ports:Ports<T>,limit=40){
 const initial=ports.read();if(initial===null)throw Error('Mode state unavailable');
 let baseline:T=copy(initial),working:T=copy(initial);
 let revision=0,busy=false,disposed=false;
 const past:Snapshot<T>[]=[],future:Snapshot<T>[]=[];
 const cap=Math.max(1,Math.floor(Number.isFinite(limit)?limit:40));
 const guard=()=>{
  if(disposed||busy)return 'Editor unavailable';
  if(!ports.allowed())return 'Equipment changes are currently locked';
  const current=ports.read();
  return current===null||!equal(current,baseline)?'Mode state changed. Reload or reopen Studio.':null;
 };
 function stage(label:string,transform:(snapshot:T)=>T|null):StudioTransactionResult{
  const reason=guard();if(reason)return denied(reason);
  busy=true;
  try{
   const proposed=transform(copy(working));
   if(proposed===null)return denied('Change rejected by equipment authority');
   const next=copy(proposed);
   if(equal(working,next))return {ok:true,changed:false};
   past.push({before:working,after:next,label});if(past.length>cap)past.shift();
   working=next;future.length=0;revision++;return {ok:true,changed:true};
  }catch{return denied('Could not prepare equipment change');}finally{busy=false;}
 }
 function undo(){if(guard()||!past.length)return false;const p=past.pop()!;future.push(p);working=p.before;revision++;return true;}
 function redo(){if(guard()||!future.length)return false;const p=future.pop()!;past.push(p);working=p.after;revision++;return true;}
 function reload(){if(disposed||busy)return false;const latest=ports.read();if(latest===null)return false;
  baseline=copy(latest);working=copy(latest);past.length=0;future.length=0;revision++;return true;}
 function commit():StudioTransactionResult{
  const reason=guard();if(reason)return denied(reason);
  if(equal(working,baseline))return {ok:true,changed:false};
  const previous=ports.read();if(previous===null)return denied('Mode state unavailable');
  busy=true;
  try{
   try{
    ports.publish(copy(working));
    if(!ports.persist())throw Error('Save failed');
   }catch{
    try{ports.publish(previous);}catch{return denied('Save and state rollback failed; reopen game state');}
    return denied('Could not save. Original equipment restored; draft retained.');
   }
   baseline=copy(working);past.length=0;future.length=0;revision++;
  }finally{busy=false;}
  // Refresh errors cannot roll back already persisted state.
  try{ports.onCommitted?.();}catch{/* mode refresh is separate from durable commit */}
  return {ok:true,changed:true};
 }
 return {read:()=>copy(working),readBaseline:()=>copy(baseline),stage,undo,redo,reload,commit,dispose:()=>{disposed=true;},
  get dirty(){return !equal(working,baseline);},get revision(){return revision;},get blocked(){return guard();},
  get undoLabel(){return past.at(-1)?.label??null;},get redoLabel(){return future.at(-1)?.label??null;}};
}
