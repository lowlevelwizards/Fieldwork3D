import {criticalBattleAudioAction} from '../src/breach-audio-event-cues.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,planDoorFlash,enemies} from '../src/breach-game.ts';
import {dispatchTacticalContextCommand} from '../src/breach-tactical-context-command.ts';
import {contextActionChoices} from '../src/ui/context-actions.ts';
import {createDoorOrderHandler} from '../src/breach-order-door.ts';
import {advanceDoor,pushDoor,kickDoor} from '../src/breach-door.ts';
import {doorBlocksSightRay,activateSite} from '../src/breach-core.ts';
import {validateThrow} from '../src/breach-flash.ts';
import {coveringVisible} from '../src/breach-window-covering-interaction.ts';
import {rememberDoorObservation} from '../src/breach-intel.ts';

function fixture(extra={}){
 const s=newSession(),a=team(s)[0],sounds=[],messages=[],recorded=[];
 const door={id:'P',a:{x:200,y:250},b:{x:238,y:250},open:false,openedAt:-1,
   hinge:'a',swing:1,openFraction:0,...extra};
 s.doors=[door];a.p={x:236,y:271};s.intel.mode='full-view';rememberDoorObservation(s.intel,door);
 const handle=createDoorOrderHandler({notify:(_,text)=>messages.push(text),approach:()=>false,
   hear:(_,p,r,k)=>sounds.push([k,r]),battleEvent:(_s,kind,_a,p,text,meta)=>recorded.push({kind,p,text,meta}),pairedLeaves:(_,d)=>[d]});
 function order(action){
  const result=dispatchTacticalContextCommand({state:s,selected:a.id,actor:a,door,action,
    selectedActiveWatch:false,medicalCandidate:()=>null});
  assert.equal(result.outcome,'accepted');
  const node=a.plan[0];
  assert.equal(node.kind,'door');
  for(let i=0;i<180&&a.plan[0]===node;i++){
    s.seconds+=1/60;handle(s,a,node,1/60);advanceDoor(door,1/60);
  }
  assert.notEqual(a.plan[0],node,messages.join());
  advanceDoor(door,1);rememberDoorObservation(s.intel,door);
 }
 return {s,a,door,order,sounds,messages,recorded};
}
test('quiet peek settles at the gap and can close, open more, push or kick',()=>{
 const {door,order,sounds,messages}=fixture();
 order('ctxPeek');
 assert.equal(door.openFraction,.21,messages.join());
 assert.deepEqual(sounds,[['door',32]]);
 const pushed={...door},kicked={...door};
 assert.ok(pushDoor(pushed,1));advanceDoor(pushed,1);assert.ok(pushed.openFraction>.9);
 assert.ok(kickDoor(kicked,{x:236,y:271}).opened);assert.ok(kicked.pushTarget>=1);
 order('ctxClose');assert.equal(door.openFraction,0);
 order('ctxPeek');order('ctxOpen');assert.ok(door.openFraction>.9);
 const ids=contextActionChoices({door:true,doorPartial:true,flashRemaining:1,fragRemaining:1}).map(c=>c.id);
 for(const id of ['ctxOpen','ctxClose','ctxKick','ctxDoorFlash','ctxFrag'])assert.ok(ids.includes(id));
});
test('pane break opens locked glazing once and respects other barriers',()=>{
 for(const style of ['glazed','french']){
  const {order,door,sounds,messages,recorded}=fixture({style,locked:true});
  order('ctxDoorGlass');
  assert.equal(door.glassShattered,true,messages.join());assert.equal(door.locked,false);
  assert.ok(door.open);assert.equal(door.glassIntegrity,0);assert.ok(door.glassShatteredAt>0);
  assert.deepEqual(sounds.filter(x=>x[0]==='glass'),[['glass',260]]);
  assert.equal(recorded.filter(e=>criticalBattleAudioAction(e)==='glass-break').length,1);
 }
 for(const extra of [{style:'wood'},{style:'glazed',wedged:true},{style:'glazed',heldBy:'other'}]){
  const {door,order}=fixture({...extra,locked:true});order('ctxDoorGlass');
  assert.ok(door.locked&&!door.open&&!door.glassShattered);
 }
});
test('a peek passes direct sight and throws at the latch edge only',()=>{
 const {door,order,s,a}=fixture();order('ctxPeek');
 const from=a.p,to={x:236,y:212},blocked={x:210,y:212};
 assert.equal(doorBlocksSightRay([door],{a:from,b:to}),false);
 assert.equal(doorBlocksSightRay([door],{a:from,b:blocked}),true);
 const direct=validateThrow(from,to,[door],[],{walls:[]});
 assert.ok(direct.valid&&direct.mode==='direct');
 assert.equal(validateThrow(from,blocked,[door],[],{walls:[]}).valid,false);
 assert.ok(planDoorFlash(s,a.id,door.id,to));
 assert.deepEqual(a.plan.map(n=>n.kind),['flash']);
});
test('visible control face survives a hidden window center',()=>{
 const w={x:40,y:60,width:90,vertical:false};
 const c={family:'horizontal-blind',side:1,integrity:1};
 assert.equal(coveringVisible(w,c,{x:40,y:82},p=>p.y===68),true);
 assert.equal(coveringVisible(w,c,{x:40,y:82},()=>false),false);
});

test('outside watch uses an unobstructed window, then reacts to actual sound evidence',()=>{
 const p=(x,y)=>({x,y});
 const site={seed:31061,name:'Outside watch',layout:'open',training:false,
   rooms:[{id:'room',x:200,y:50,w:140,h:140}],roomCount:1,walls:[],doors:[],cover:[],
   windows:[{id:'view',x:200,y:110,vertical:true,width:48,style:'standard',sillHeight:14,headHeight:44}],
   entrance:p(140,110),spawn:[p(90,140),p(90,170),p(90,200),p(90,240)],
   enemies:[p(145,110)],enemyHeadings:[0],objective:p(300,300),extract:p(100,300),
   bounds:{minX:0,minY:0,maxX:520,maxY:380}};
 const s=newSession(0,undefined,'true-blind','standard','hold',site);
 try{
  const a=enemies(s)[0],ai=createEnemyDecisionController({enemies,inSight:()=>false,
    approach:()=>false,cachedEnemyRoute:()=>[],requestClearFireStep:()=>false,
    hear:()=>{},battleEvent:()=>{}});
  s.seconds=2;
  Object.assign(a,{watch:null,alert:'idle',contact:null,contacted:false,encounterReactionUntil:0,
    encounterRoutine:[],personality:'aggressor',encounterRole:'investigator'});
  ai.decide(s,a,1/60);
  assert.ok(a.watch?.x>200&&a.watch.y===110,JSON.stringify(a.watch));
  s.seconds+=.1;
  const origin=p(145,175);
  s.noise.push({id:s.nextNoiseId++,p:origin,radius:260,time:s.seconds,kind:'glass'});
  ai.decide(s,a,1/60);
  assert.equal(a.alert,'investigating');
  assert.ok(a.heard.y>150);assert.notDeepEqual(a.heard,origin);
  assert.deepEqual(a.watch,a.heard);
 }finally{activateSite(null);}
});
