import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseRescuePersona,chooseCapturePersona} from '../src/worldgen/encounter-objective-character.ts';
import {generateSite} from '../src/breach-site.ts';
import {newSession,team,debrief,missionText,planCivilianInteraction,toggling,stepSession} from '../src/breach-game.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {civilianBehaviorProfile} from '../src/breach-civilian-response.ts';
import {civilianDirectedWaitReason,civilianReassuranceFeedback} from '../src/breach-civilian-mission.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
import {moraleResponse,challengeResolve} from '../src/breach-ai-morale.ts';
import {suspectMoraleContext} from '../src/breach-suspect-compliance.ts';

const policy={objectiveCharacterVariety:1};
test('new rescue personas are seeded without rerolling the rest of the scenario',()=>{
 const seeds=Array.from({length:120},(_,i)=>i+1);
 const variants=new Set(seeds.map(n=>chooseRescuePersona(n,'rescue',policy)));
 assert.deepEqual(variants,new Set(['cautious','steady','startled']));
 for(const n of seeds){
  assert.equal(chooseRescuePersona(n,'rescue',{}),undefined);
  assert.equal(chooseRescuePersona(n,'rescue',{...policy,operationsPacing:'opening'}),undefined);
  assert.equal(chooseRescuePersona(n,'capture',policy),undefined);
 }
 const seed=seeds.find(n=>chooseRescuePersona(n,'rescue',policy)==='startled');
 const old=generateSite(seed,'small',undefined,{mission:'rescue'});
 const site=generateSite(seed,'small',undefined,{mission:'rescue',...policy});
 const {rescuePersona,...rest}=site.encounter;
 assert.equal(rescuePersona,'startled');
 assert.deepEqual(rest,old.encounter);
 assert.deepEqual(site.doors,old.doors);
 assert.deepEqual(site.enemies,old.enemies);
 const s=newSession(0,seed,'floor-plan','small','rescue',site,{enableCivilians:true});
 assert.equal(s.civilians.filter(c=>c.rescueTarget).length,1);
 const person=s.civilians.find(c=>c.rescueTarget);
 assert.equal(person.persona,'startled');
 const former=newSession(0,seed,'floor-plan','small','rescue',old,{enableCivilians:true,...policy});
 assert.equal(former.civilians.find(c=>c.rescueTarget).persona,'cautious');
 const recorded=snapshot(s);
 person.persona='steady';
 applyReplayFrame(s,recorded);
 assert.equal(s.civilians.find(c=>c.rescueTarget).persona,'startled');
 assert.ok(civilianBehaviorProfile('startled').panic<civilianBehaviorProfile('steady').panic);
});

test('waiting for reassurance is distinct from an unavailable route',()=>{
 assert.equal(civilianDirectedWaitReason({fear:.9},'evacuate',true),'fear');
 assert.equal(civilianDirectedWaitReason({fear:.9},'approach',true),null);
 assert.equal(civilianDirectedWaitReason({fear:.4},'evacuate',false),'route');
 assert.match(civilianReassuranceFeedback(.5),/REASSURE AGAIN/);
 assert.equal(civilianReassuranceFeedback(.1),'CIVILIAN REASSURED');
});

test('explicit reassurance helps a frightened rescue without creating custody',()=>{
 const s=newSession(),op=team(s)[0];op.heading=0;op.weaponYaw=0;
 const person=createCivilian({id:'civ:rescue:p3',role:'rescue',persona:'startled',
  activity:'waiting',position:{x:op.p.x+14,y:op.p.y},heading:0,roomId:'r',appearanceSeed:9,isRescueTarget:true});
 person.state='frozen';person.fear=1;
 s.civilians=[person];s.missionType='rescue';s.mission='secure';
 s.rescue={p:{...person.p},following:null,trail:[]};
 s.scenario.objective={...person.p};s.scenario.extract={x:3000,y:3000};
 assert.equal(planCivilianInteraction(s,op.id,person.id,'reassure'),true);
 toggling(s);stepSession(s,1/60);
 assert.equal(person.fear,.55);
 assert.ok(s.events.includes('PERSON STILL DISTRESSED — REASSURE AGAIN OR ASSIST'));
 assert.equal(person.following,null);
 toggling(s);
 assert.equal(planCivilianInteraction(s,op.id,person.id,'reassure'),true);
 toggling(s);stepSession(s,1/60);
 assert.ok(person.fear<.2);
 assert.equal(person.state,'compliant');
 assert.equal(person.following,null);
});

test('delivered objective remains accounted for even if squad withdraws',()=>{
 const s=newSession();
 const person=createCivilian({id:'civ:rescue:p3',role:'rescue',persona:'steady',
  activity:'waiting',position:{x:0,y:0},heading:0,roomId:'r',appearanceSeed:9,isRescueTarget:true});
 s.missionType='rescue';s.mission='extract';s.squadExtractionRequired=true;
 s.extractedCivilians=[person];s.phase='lost';s.withdrawalCompleted=true;
 const r=debrief(s);
 assert.equal(r.rescueDisposition,'extracted');
 assert.equal(r.rescueStatus,'healthy');
 assert.match(missionText(s),/OBJECTIVE DELIVERED/);
 assert.equal(r.objective,false,'delivery alone cannot make overall withdrawal a win');
 const c=newSession(0,24512,'floor-plan','small','capture');
 const target=c.operators.find(a=>a.id===c.captureTarget);
 assert.ok(target);
 c.operators=c.operators.filter(a=>a!==target);
 c.extractedSuspects=[target];c.captureSecured=true;
 c.phase='lost';c.mission='extract';c.squadExtractionRequired=true;c.withdrawalCompleted=true;
 assert.equal(debrief(c).captureDisposition,'extracted');
 assert.equal(debrief(c).captureOutcome,'conscious');
 assert.equal(debrief(c).objective,false);
 assert.match(missionText(c),/OBJECTIVE DELIVERED/);
});

test('capture temperament varies only a completed dialogue choice on the designated person',()=>{
 const seeds=Array.from({length:120},(_,i)=>i+1);
 assert.deepEqual(new Set(seeds.map(n=>chooseCapturePersona(n,'capture',policy))),
  new Set(['receptive','reserved','reluctant']));
 const seed=seeds.find(n=>chooseCapturePersona(n,'capture',policy)==='receptive');
 const old=generateSite(seed,'small',undefined,{mission:'capture'});
 const site=generateSite(seed,'small',undefined,{mission:'capture',...policy});
 const {capturePersona,...rest}=site.encounter;
 assert.equal(capturePersona,'receptive');
 assert.deepEqual(rest,old.encounter);
 const s=newSession(0,seed,'floor-plan','small','capture',site);
 for(const a of s.operators.filter(a=>a.side==='red')){
  const context=suspectMoraleContext(s,a,()=>false);
  assert.equal(context.capturePersona,a.id===s.captureTarget?'receptive':undefined);
 }
 const choices=['receptive','reserved','reluctant'];
 for(const score of [.25,.35,.45,.55,.65,.75]){
  const automatic=moraleResponse(score,0,0,'guard',{});
  for(const capturePersona of choices)
   assert.equal(moraleResponse(score,0,0,'guard',{capturePersona}),automatic);
 }
 assert.equal(challengeResolve(.34,0,0,undefined,undefined,{capturePersona:'receptive'}),'surrender');
 assert.notEqual(challengeResolve(.34,0,0,undefined,undefined,{capturePersona:'reluctant'}),'surrender');
});

test('actual evacuation pauses for fear without dropping the explicit order',()=>{
 const s=newSession(),op=team(s)[0];
 op.heading=0;op.weaponYaw=0;
 const person=createCivilian({id:'civ:p3:wait',role:'rescue',persona:'startled',
  activity:'waiting',position:{x:op.p.x+14,y:op.p.y},heading:0,roomId:'r',appearanceSeed:9,isRescueTarget:true});
 person.state='compliant';person.fear=1;s.civilians=[person];
 s.missionType='rescue';s.mission='extract';
 s.rescue={p:{...person.p},following:null,trail:[]};
 s.scenario.extract={x:op.p.x+120,y:op.p.y};
 assert.equal(planCivilianInteraction(s,op.id,person.id,'evacuate'),true);
 toggling(s);stepSession(s,1/60);
 assert.equal(person.directedMovement?.waitingReason,'fear');
 assert.ok(s.events.includes('PERSON TOO FRIGHTENED — REASSURE OR ESCORT'));
 assert.equal(person.following,null);
 assert.equal(person.state,'escorted');
 assert.equal(person.nav.length,0);
 assert.equal(person.goal,null);
 toggling(s);
 assert.equal(planCivilianInteraction(s,op.id,person.id,'reassure'),true);
 toggling(s);stepSession(s,1/60);
 assert.equal(person.directedMovement?.kind,'evacuate');
 assert.ok(person.fear<.85);
});
