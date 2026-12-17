import {createA3Session,DEFAULT_A3_CONFIG} from '../../src/a3-physicality-scenarios.ts';
import {team} from '../../src/breach-game.ts';
import {evidencePickupContact} from '../../src/breach-environment-contact.ts';
import {snapshot} from '../../src/breach-replay.ts';
import {resolveOperatorActionState} from '../../src/breach-pose-action-state.ts';
const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'clear',operators:1,intent:'hold'}),a=team(s)[0];s.seconds=2;
for(const surface of [false,true]){a.physicalContact=null;const item={id:surface?'table':'floor',p:{x:a.p.x+9,y:a.p.y},...(surface?{surface:{p:{x:a.p.x+9,y:a.p.y},height:19}}:{})};evidencePickupContact(s,a,item);const c=a.physicalContact;const f=snapshot(s).actors.find(v=>v.id===a.id);const p={seconds:2.3,lastThrowAt:-100,lastDoorAt:-100,doorMethod:'open',doorGrip:null,physicalContact:c,doorPoint:null,lockpickActive:false,reload:0,reloadDuration:1,weapon:'carbine',treatmentActive:false,down:false,surrender:false,injury:0,aiming:false,firing:false};const action=resolveOperatorActionState(p,0,false);console.log(JSON.stringify({surface,contact:c,replayContact:f.physicalContact,handOwners:action.handOwners}));}
