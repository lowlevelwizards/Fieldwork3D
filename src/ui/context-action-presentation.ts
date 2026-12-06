/** Presentation only: partition already-authorized descriptors, never
 * generate, reject, reorder execution, or inspect world state. */
import type {ContextAction} from './context-actions.ts';
const common=new Set(['ctxFlash','ctxSuppress']);
export function partitionContextActions(actions:readonly ContextAction[],maxSlots=6){
 const visible=actions.filter(a=>a.group!=='state');
 const main=visible.filter(a=>a.group!=='advanced'||common.has(a.id));
 const optional=visible.filter(a=>a.group==='advanced'&&!common.has(a.id));
 // Preserve existing common shortcuts. When context becomes dense, reserve
 // one stable slot for disclosure and prefer relevant local interactions.
 const slots=Math.max(2,Math.min(6,Math.floor(maxSlots)));
 if(main.length<=slots&&!optional.length)return {primary:main,more:[] as ContextAction[]};
 const ranked=[...main.filter(a=>a.group==='primary'&&!['ctxLook','ctxWatch','ctxWait'].includes(a.id)),
  ...main.filter(a=>['ctxLook','ctxWatch','ctxWait'].includes(a.id)),
  ...main.filter(a=>a.group==='destructive'),
  ...main.filter(a=>a.group==='advanced')];
 const direct=new Set(ranked.slice(0,slots-1).map(a=>a.id));
 return {primary:main.filter(a=>direct.has(a.id)),more:visible.filter(a=>!direct.has(a.id))};
}
