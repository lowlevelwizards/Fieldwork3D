import test from 'node:test';
import assert from 'node:assert/strict';
import {spokenChallengeClarity,SUSPECT_CHALLENGE_RANGE} from '../src/breach-suspect-compliance.ts';
import {nearestSuspectContext} from '../src/breach-personnel-context.ts';
import {secondaryUpperBodyTargets,secondaryCarryPitch} from '../src/secondary-upper-body-pose.ts';

test('ERR voice selection uses the supplied voice lane, not a furniture/body lane',()=>{
 const speaker={id:'blue',p:{x:10,y:10}};
 const target={id:'red',p:{x:210,y:10},health:3,surrendered:false,restrained:false};
 assert.equal(nearestSuspectContext([target],speaker,speaker.p,'challenge',()=>true,()=>false,()=>true),target);
 assert.equal(nearestSuspectContext([target],speaker,speaker.p,'challenge',()=>true,()=>true,()=>false),null);
 assert.equal(nearestSuspectContext([target],speaker,speaker.p,'challenge',()=>false,()=>true,()=>true),null);
 assert.ok(spokenChallengeClarity(20)>spokenChallengeClarity(200));
 assert.ok(SUSPECT_CHALLENGE_RANGE>200);
});

test('ERR passive sidearm endpoints stay distinct without applying Lab ADS values',()=>{
 const base={fraction:1,aim:0,moving:false,obstructed:false};
 const low=secondaryUpperBodyTargets({...base,liveStance:'low'});
 const high=secondaryUpperBodyTargets({...base,liveStance:'high'});
 const ready=secondaryUpperBodyTargets({...base,liveStance:'ready'});
 assert.ok(low.firing.y<ready.firing.y&&ready.firing.y<high.firing.y);
 assert.ok(secondaryCarryPitch('low')<0&&secondaryCarryPitch('high')>0);
 assert.deepEqual(secondaryUpperBodyTargets({...base,aim:1,liveStance:'ready'}),secondaryUpperBodyTargets({...base,aim:1}));
});

import {defensiveContactEvidence} from '../src/breach-fire-urgency.ts';
test('defensive game policy distinguishes active hostile engagement from passive weapon carriage',()=>{
 const own={suppression:0,lastHitAt:-100};
 assert.equal(defensiveContactEvidence(10,own,{lastShotAt:-100,combatChoice:'engage',targetId:'blue',aim:.5}),true);
 assert.equal(defensiveContactEvidence(10,own,{lastShotAt:-100,combatChoice:'engage',targetId:null,aim:.5}),false);
 assert.equal(defensiveContactEvidence(10,own,{lastShotAt:-100,combatChoice:'hold',targetId:'blue',aim:.5}),false);
});

import {chooseCarry} from '../src/breach-carry-policy.ts';
import {handlingIntentForMovement} from '../src/breach-handling-context.ts';
test('ERR: LOOK and WATCH select ready, rear stack stays high, courtesy stays low',()=>{
 const context={running:false,squeezing:false,traversing:false,reloading:false,treating:false,hasContact:false,hasAuthoredWatch:false,speed:0};
 const carry=(c,extra={})=>chooseCarry({aim:.26,moving:0,obstruction:false,friendlyNear:false,intent:handlingIntentForMovement({...context,...c}),...extra}).handling;
 assert.equal(carry({order:{kind:'look'}}),'ready');
 assert.equal(carry({hasAuthoredWatch:true}),'ready');
 assert.equal(carry({hasAuthoredWatch:true},{friendlyAhead:true}),'low');
 assert.equal(carry({order:{kind:'move',stackDoorId:'D'}},{friendlyAhead:true}),'high');
 assert.equal(carry({doorAhead:true}),'ready');
 assert.equal(carry({}),'low');
});

test('live pistol ready and aiming extend both visual wrists while low and retention stay compact',()=>{
 const base={fraction:1,moving:false,obstructed:false};
 const ready=secondaryUpperBodyTargets({...base,aim:0,liveStance:'ready'});
 const ads=secondaryUpperBodyTargets({...base,aim:1,liveStance:'ready'});
 const low=secondaryUpperBodyTargets({...base,aim:0,liveStance:'low'});
 assert.ok(ready.firing.x>12&&ready.support.x>11);
 assert.ok(ads.firing.x>ready.firing.x&&ads.support.x>ready.support.x);
 assert.ok(low.firing.x<ready.firing.x);
});
