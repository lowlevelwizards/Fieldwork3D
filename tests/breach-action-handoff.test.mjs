import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,stepSession,team,enemies} from '../src/breach-game.ts';
import {createCombatFiringPipeline} from '../src/breach-firing-pipeline.ts';
import {actorActionOwner,hasArmedDrag} from '../src/breach-action-handoff.ts';
import {urgentFireMode,compactSpreadScale} from '../src/breach-fire-urgency.ts';
import {authoredAttentionHeading} from '../src/breach-order-lifecycle.ts';
import {recordReactiveArea} from '../src/breach-reactive-area.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';

const pt=(x,y)=>({x,y});
function fixture(){
 const site={seed:6431,name:'HANDOFF',layout:'open',training:false,rooms:[],roomCount:0,
  walls:[],doors:[],cover:[],windows:[],entrance:pt(100,120),
  spawn:[pt(150,120),pt(140,168),pt(120,245),pt(120,290)],enemies:[pt(213,120)],
  enemyHeadings:[Math.PI],objective:pt(400,300),extract:pt(110,300),
  bounds:{minX:0,minY:0,maxX:460,maxY:440}};
 const s=newSession(0,undefined,'full-view','standard','hold',site);
 const [a]=team(s),b=enemies(s)[0];
 for(const other of team(s).slice(1))other.health=0;
 const watch={mode:'track',point:pt(221,120)};
 Object.assign(a,{heading:0,weaponYaw:0,aim:.95,stability:1,fireCd:0,
  firePolicy:'engage',plan:[],velocity:0,pace:'walk',aimInstruction:watch});
 Object.assign(b,{health:100,encounterReactionUntil:Infinity,velocity:0,plan:[]});
 s.civilians=[];s.phase='running';s.seconds=3;
 const pipeline=(visible=true)=>createCombatFiringPipeline({team,enemies,
  inSight:(actor,other)=>visible&&actor===a&&other===b,isSeen:()=>true,
  liveVisibility:()=>true,unobstructed:()=>true,beginReload(){},advanceReload(){},
  notify(){},hear(){},battleEvent(){}});
 return {s,a,b,watch,pipeline};
}
const tick=(fire,s,a,n=15)=>{
 for(let i=0;i<n;i++){
  a.fireCd=Math.max(0,a.fireCd-1/60);
  fire(s,a,1/60);s.seconds+=1/60;
 }
};
function activeOrder(a,kind,extra={}){
 a.plan=[{id:101,p:{...a.p},kind,...extra}];a.activeNode=101;a.actionTimer=.3;
}
function release(a){
 a.plan=[];a.activeNode=-1;a.actionTimer=0;
}
test('a queued action is not physical contact; active & released grip veto a ready shot',()=>{
 const {a,s,watch,pipeline}=fixture(),{fire}=pipeline(),ammo=a.magazine;
 activeOrder(a,'door',{method:'open'});
 assert.equal(actorActionOwner(a,s.seconds,false),'free');
 a.doorHandContact={doorId:'test',fraction:.8,mode:'handle',point:pt(163,122),
  startedAt:s.seconds-.3,releasedAt:null};
 tick(fire,s,a,3);
 assert.equal(a.shots,0);assert.equal(a.magazine,ammo);
 release(a);
 a.doorHandContact={...a.doorHandContact,releasedAt:s.seconds};
 const frame=snapshot(s);
 tick(fire,s,a,3);
 assert.equal(a.shots,0);
 assert.equal(a.aimInstruction,watch);
 assert.equal(authoredAttentionHeading(s,a),0);
 tick(fire,s,a,45);
 assert.ok(a.shots>0,'combat resumes without deleting the authored WATCH');
 assert.ok(s.shots.every(q=>Number.isFinite(q.muzzleHeight)&&Number.isFinite(q.shotYaw)));
 applyReplayFrame(s,frame);
 assert.equal(actorActionOwner(a,s.seconds,false),'door','replay restores historical release');
});
test('waiting on a door order leaves WATCH and firing available until the action starts',()=>{
 const {a,s,pipeline,watch}=fixture();
 activeOrder(a,'door',{method:'open'});
 tick(pipeline().fire,s,a,15);
 assert.ok(a.shots>0,'a running wait clock must not claim hands');
 assert.equal(a.aimInstruction,watch);
});
test('action owners withhold direct and area fire without spending ammunition',()=>{
 const actions=[
  ['reload',a=>{a.reload=.5;}],
  ['door',(a,s)=>{activeOrder(a,'door');Object.assign(a,{lastDoorId:'test',lastDoorAt:s.seconds-.3,lastDoorMethod:'open'});}],
  ['kick',(a,s)=>{activeOrder(a,'door',{method:'kick'});Object.assign(a,{lastDoorId:'test',lastDoorAt:s.seconds-.3,lastDoorMethod:'kick'});}],
  ['tool',a=>activeOrder(a,'tool',{toolMethod:'pick'})],
  ['equipment',a=>activeOrder(a,'flash')],
  ['medical',a=>activeOrder(a,'treat')],
  ['equipment',a=>activeOrder(a,'interact',{interaction:'restrain-suspect'})],
  ['transport',a=>{a.carryingId='patient';}],
  ['transport',a=>{a.transportContact={kind:'release'};}],
  ['traverse',a=>{a.traversal={};}],
  ['traverse',a=>{a.squeeze=true;}],
  ['switch',a=>activeOrder(a,'switch-weapon')],
  ['restow',a=>{a.retentionHolstering=true;}],
  ['down',a=>{a.surrendered=true;}],
  ['down',a=>{a.health=0;}],
 ];
 for(const path of ['visible','area'])for(const [owner,setup] of actions){
  const {s,a,b,pipeline}=fixture();
  if(path==='area'){
   a.firePolicy='suppress';a.suppressPoint={...b.p};
   recordReactiveArea(b.p,a.p,a,'hit',s.seconds,[],()=>true);
  }
  setup(a,s);
  assert.equal(actorActionOwner(a,s.seconds,false),owner);
  const ammo=a.magazine,{fire}=pipeline(path==='visible');
  tick(fire,s,a,2);
  assert.equal(a.shots,0,path+' '+owner);assert.equal(a.magazine,ammo);
 }
});
test('real fixed-step open order releases hand ownership without deleting WATCH',()=>{
 const {s,a,b,watch}=fixture();
 b.health=0;b.surrendered=true;
 const d={id:'handoff-door',a:pt(166,104),b:pt(166,139),kind:'hinged',hinge:'a',
   open:false,openFraction:0,openedAt:-100,swing:1,style:'wood'};
 s.doors.push(d);
 a.firePolicy='hold';a.aim=0;a.plan=[{id:104,kind:'door',p:{...a.p},doorId:d.id,method:'open'}];
 let sawDoor=false;
 for(let i=0;i<180;i++){
  stepSession(s,1/60);
  sawDoor||=actorActionOwner(a,s.seconds,false)==='door';
 }
 assert.equal(sawDoor,true);
 assert.ok(d.open);
 assert.equal(actorActionOwner(a,s.seconds,false),'free');
 assert.deepEqual(a.aimInstruction,watch);
});
test('only a reciprocal armed drag with the actual settled sidearm frees the firing hand',()=>{
 const {a,b}=fixture();
 a.equipment={...a.equipment,secondary:{weapon:'glock-19',loadedRounds:5}};
 a.secondarySwitch={active:'secondary',desired:'secondary',fraction:1};
 a.carryingId=b.id;a.transportArmed=true;b.carriedById=a.id;b.transportMode='drag';
 assert.equal(hasArmedDrag(a,[b]),true);
 assert.equal(actorActionOwner(a,3,true),'free');
 b.transportMode='carry';assert.equal(hasArmedDrag(a,[b]),false);
 b.transportMode='drag';a.secondarySwitch.fraction=.9;assert.equal(hasArmedDrag(a,[b]),false);
});
test('only a valid compact bore may use point fire; spread grows continuously with compression',()=>{
 const ready={blocked:false,carryOverride:'ready',muzzle:{yaw:0,pitch:.05},compression:0};
 assert.equal(urgentFireMode('ads',.9,ready,0),'ads');
 for(const carryOverride of ['high','low'])assert.equal(urgentFireMode('ads',.9,{...ready,carryOverride},0),null);
 const short={...ready,carryOverride:'short'};
 assert.equal(urgentFireMode('ads',.9,short,0),'point');
 assert.equal(urgentFireMode('ads',.9,{...short,muzzle:{yaw:0,pitch:.7}},0),null);
 assert.equal(urgentFireMode('ads',.9,{...short,muzzle:{yaw:.8,pitch:0}},0),null);
 assert.equal(urgentFireMode('ads',.9,{...short,blocked:true},0),null);
 assert.deepEqual([0,.25,.5,1].map(compression=>Number(compactSpreadScale({...short,compression}).toFixed(2))),[1,1.17,1.34,1.68]);
});

test('a disclosed civilian beyond the selected target vetoes the actual outgoing ray',()=>{
 const control=fixture();
 tick(control.pipeline().fire,control.s,control.a,1);
 const q=control.s.shots[0];
 assert.ok(q,'control fires on this tick');
 const x=229, y=q.start.y+Math.tan(q.shotYaw)*(x-q.start.x);
 const {a,s,pipeline}=fixture();
 const person=createCivilian({id:'behind',position:pt(x,y),heading:0,appearanceSeed:244});
 s.civilians=[person];
 const before=a.magazine,{fire}=pipeline();
 tick(fire,s,a,1);
 assert.equal(a.shots,0);assert.equal(a.magazine,before);
 assert.equal(a.lastFireBlock,'friendly');assert.equal(person.health,2);
 s.civilians=[];
 tick(fire,s,a,12);
 assert.ok(a.shots>0,'the same firing route resumes when the civilian leaves');
});
