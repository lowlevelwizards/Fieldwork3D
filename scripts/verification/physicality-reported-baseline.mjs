// Diagnostic sampling only. This does not change game state or production code.
import {createA3Session,DEFAULT_A3_CONFIG} from '../../src/a3-physicality-scenarios.ts';
import {team} from '../../src/breach-game.ts';
import {activateSite} from '../../src/breach-core.ts';
import {lockpickReachable} from '../../src/breach-door.ts';
import {lockpickContactCandidate} from '../../src/breach-lockpick-contact.ts';
import {handlingIntentForMovement} from '../../src/breach-handling-context.ts';

const session=createA3Session({...DEFAULT_A3_CONFIG,scenario:'doorway',operators:1,intent:'hold'});
const actor=team(session)[0],door=session.doors[0];
session.seconds=2;
actor.velocity=0;
const samples=[];
try{
 for(const x of [250,252,254,256,258,260])for(const heading of [0,Math.PI/2,Math.PI]){
  actor.p={x,y:241};actor.heading=heading;
  samples.push({x,heading,gameplayReach:lockpickReachable(actor.p,door),
   visualContact:!!lockpickContactCandidate(session,actor,door)});
 }
 const base={running:false,squeezing:false,traversing:false,reloading:false,
  treating:false,hasContact:false,hasAuthoredWatch:false,speed:0};
 const handling={stationaryLook:handlingIntentForMovement({...base,order:{kind:'look'}}),
  persistentAttentionStationary:handlingIntentForMovement({...base,hasAuthoredWatch:true}),
  persistentAttentionMoving:handlingIntentForMovement({...base,hasAuthoredWatch:true,speed:35,order:{kind:'move'}})};
 console.log(JSON.stringify({samples,handling},null,2));
}finally{activateSite(null);}
