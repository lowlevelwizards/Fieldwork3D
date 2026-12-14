/** Actual completed voice interactions that previously had only semantic
 * feedback. Never enqueue these in Session.noise or alter perception. */
import type {Session,TeamActor} from './breach-game.ts';
import {inSight} from './breach-visual-acquisition.ts';
export function recordSpokenVisual(s:Session,actor:TeamActor):void{
 if(actor.side!=='blue'&&!s.operators.some(observer=>
   observer.side==='blue'&&inSight(observer,actor,s)))return;
 const events=s.speechVisuals??(s.speechVisuals=[]);
 events.push({p:{...actor.p},radius:25,time:s.seconds,kind:'speech',
   visual:{friendly:actor.side==='blue',heading:actor.heading}});
 if(events.length>10)events.shift();
}
