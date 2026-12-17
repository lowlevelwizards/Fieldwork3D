import {createA3Session,DEFAULT_A3_CONFIG} from '../../src/a3-physicality-scenarios.ts';
import {team,stepSession} from '../../src/breach-game.ts';
import {snapshot} from '../../src/breach-replay.ts';
for(const heading of [0,Math.PI/2,Math.PI]){
 const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'doorway',operators:1,intent:'hold'}),a=team(s)[0],d=s.doors[0];d.locked=true;a.p={x:252,y:241};a.priorP={...a.p};a.heading=heading;a.weaponYaw=heading;a.plan=[{id:410,kind:'tool',doorId:d.id,toolMethod:'pick',p:{...a.p}}];a.actionTimer=0;a.lastHitAt=-100;a.equipment=undefined;a.weaponConfiguration=undefined;
 let active=0,missing=0,samples=[];
 for(let i=0;i<600&&a.plan[0]?.id===410;i++){stepSession(s,1/60);if(a.actionTimer>0){active++;if(a.physicalContact?.intent!=='tool'||a.physicalContact.releasedAt!==null)missing++;if(i%30===0){const f=snapshot(s).actors.find(x=>x.id===a.id);samples.push({t:s.seconds,timer:a.actionTimer,heading:a.heading,contact:a.physicalContact?.intent??null,replayContact:f.physicalContact?.intent??null});}}}
 console.log(JSON.stringify({startHeading:heading,locked:d.locked,remaining:a.plan[0]?.kind??null,t:s.seconds,active,missing,samples}));
}
