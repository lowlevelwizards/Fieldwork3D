import {createA3Session,DEFAULT_A3_CONFIG} from '../../src/a3-physicality-scenarios.ts';
import {team,planLook,planMove,toggling,stepSession} from '../../src/breach-game.ts';
import {snapshot} from '../../src/breach-replay.ts';
import {handlingIntentForMovement} from '../../src/breach-handling-context.ts';
const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'clear',operators:1,intent:'hold'}),a=team(s)[0];s.phase='planning';s.started=false;
console.log('look accepted',planLook(s,a.id,{x:a.p.x,y:a.p.y-80}));console.log('move accepted',planMove(s,a.id,{x:a.p.x+80,y:a.p.y}));toggling(s);
for(let i=0;i<240;i++){stepSession(s,1/60);if(i%30===0){let f=snapshot(s).actors.find(x=>x.id===a.id);console.log(JSON.stringify({t:s.seconds,p:a.p,speed:a.velocity,plan:a.plan[0]?.kind,aim:a.aimInstruction,recordedAim:f.aimInstruction,intent:handlingIntentForMovement({order:a.plan[0],running:a.pace==='run',squeezing:a.squeeze,traversing:!!a.traversal,reloading:a.reload>0,treating:!!a.treatmentActive,hasContact:false,hasAuthoredWatch:!!a.aimInstruction&&a.aimInstruction.source!=='stack',speed:a.velocity})}));}}
