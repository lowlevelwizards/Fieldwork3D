/** Read-only handoff witness: the same item moves from its world seat to
 * the actual collector's support hand. Historical playback never borrows it. */
import type {Session} from './breach-game.ts';
import type {OptionalIntelItem} from './breach-optional-intel.ts';
export function recentEvidenceHandoff(s:Pick<Session,'seconds'|'phase'|'operators'>,item:OptionalIntelItem,replaying=false):string|null{
 if(replaying||s.phase!=='running'||!item.discovered||item.collectedBy===null||item.collectedAt===null)return null;
 const age=s.seconds-item.collectedAt;
 if(!Number.isFinite(age)||age<0||age>=.30)return null;
 const actor=s.operators.find(a=>a.id===item.collectedBy&&a.side==='blue'&&a.health>0&&!a.surrendered);
 if(!actor||actor.physicalContact?.intent!=='environment'||actor.physicalContact.anchor.id!==item.id)return null;
 return actor.id;
}
