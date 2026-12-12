/** Presentation only: partition already-authorized descriptors, never
 * generate, reject, reorder execution, or inspect world state. */
import type {ContextAction} from './context-actions.ts';
const permanent=['ctxLook','ctxWatch','ctxWait'];
const common=new Set(['ctxFlash','ctxSuppress']);
export function partitionContextActions(actions:readonly ContextAction[],maxSlots=6){
 const visible=actions.filter(a=>a.group!=='state');
 const main=visible.filter(a=>a.group!=='advanced'||common.has(a.id));
 const optional=visible.filter(a=>a.group==='advanced'&&!common.has(a.id));
 // Preserve existing common shortcuts. When context becomes dense, reserve
 // one stable slot for disclosure and prefer relevant local interactions.
 const slots=Math.max(2,Math.min(6,Math.floor(maxSlots)));
 const fixed=permanent.flatMap(id=>main.filter(a=>a.id===id));
 const rest=main.filter(a=>!permanent.includes(a.id));
 if(main.length<=slots&&!optional.length)return {primary:[...fixed,...rest],more:[] as ContextAction[]};
 const ranked=[...rest.filter(a=>a.group==='primary'),...rest.filter(a=>a.group==='destructive'),...rest.filter(a=>a.group==='advanced')];
 const direct=new Set([...fixed,...ranked.slice(0,Math.max(0,slots-1-fixed.length))].map(a=>a.id));
 return {primary:[...fixed,...rest.filter(a=>direct.has(a.id))],more:visible.filter(a=>!direct.has(a.id))};
}

/** An open person surface owns the entire contextual menu. The fixed
 * operator controls are outside this projection; no command is executed. */
export function projectPersonActionSurface(actions:readonly ContextAction[],expanded:boolean,otherScope:boolean){
 const personActions=otherScope?[]:actions.filter(choice=>!choice.id.startsWith('ctxRelease')&&
  (/Civilian|Suspect|Capture/.test(choice.id)||choice.id==='ctxTreat'||
   (choice.id==='ctxSecureFirearm'&&choice.label!=='RETRIEVE PRIMARY')));
 const personIds=new Set(personActions.map(choice=>choice.id));
 const personExclusive=expanded&&personActions.length>0;
 return {personActions,personIds,personExclusive,
  nonPersonActions:personExclusive?[]:actions.filter(choice=>!personIds.has(choice.id))};
}
