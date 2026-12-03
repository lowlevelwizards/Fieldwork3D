import test from 'node:test';
import assert from 'node:assert/strict';
import {kickDoor,PUSHED_OPEN_LIMIT,doorWouldStrikeActors,initialOpeningYieldCandidate} from '../src/breach-door.ts';
import {createDoorOrderHandler} from '../src/breach-order-door.ts';
import {kickReachableImpactFraction} from '../src/breach-door-kick-cover.ts';
import {newSession,team} from '../src/breach-game.ts';
import {doorRangeSite,prepareDoorRangeCase} from '../src/breach-door-test-cases.ts';
import {activateSite,OPERATOR_RADIUS} from '../src/breach-core.ts';
import {doorLeafSegment,doorCenter} from '../src/breach-core.ts';

const door=()=>({id:'ENTRY',a:{x:290,y:260},b:{x:332,y:260},
 kind:'hinged',hinge:'a',swing:-1,open:true,openFraction:.44,
 pushTarget:1,angularVelocity:0,kicks:0,latchIntegrity:1.05});
const face=(d,push=true)=>{
 const center=doorCenter(d);
 const leaf=doorLeafSegment({...d,openFraction:.62});
 const cross=(p)=>(d.b.x-d.a.x)*(p.y-center.y)-
   (d.b.y-d.a.y)*(p.x-center.x);
 const leafSide=Math.sign(cross(leaf.b));
 return {x:center.x,y:center.y+(push?-1:1)*leafSide*24};
};
test('an ajar hinged door accepts a deliberate physical kick from its push face',()=>{
 const d=door();
 const result=kickDoor(d,face(d));
 assert.equal(result.pushSide,true);
 assert.equal(result.opened,true);
 assert.equal(d.open,true);
 assert.equal(d.pushTarget,PUSHED_OPEN_LIMIT);
 assert.ok(d.angularVelocity>=9);
 assert.equal(d.openFraction,.44,
  'impulse only requests real hinge advance, not a swept collision bypass');
});
test('a kick on the pull side cannot reverse the hinge through a person',()=>{
 const d=door();
 const result=kickDoor(d,face(d,false));
 assert.equal(result.pushSide,false);
 assert.equal(result.opened,false);
 assert.equal(d.pushTarget,1);
 assert.equal(d.angularVelocity,0);
});
test('locked closed door still needs repeat latch impacts',()=>{
 const d={...door(),open:false,openFraction:0,locked:true};
 const outcome=kickDoor(d,face(d));
 assert.equal(outcome.pushSide,true);
 assert.equal(outcome.opened,true);
 assert.equal(d.open,true);
 assert.equal(d.locked,false);
});
test('a wedged leaf remains unkickable and unchanged',()=>{
 const d={...door(),wedged:true};
 assert.equal(kickDoor(d,face(d)).opened,false);
 assert.equal(d.openFraction,.44);
});

test('Q5 live: ajar panel kick impacts a real defender behind the leaf',()=>{
 const s=newSession(0,undefined,'full-view','small','hold',
  doorRangeSite('ajar-outward'),{enableCivilians:false});
 try{
  prepareDoorRangeCase(s,'ajar-outward');
  const d=s.doors[0],attacker=team(s)[0],defender=team(s)[1];
  const fromFraction=d.openFraction;
  const finishFraction=Math.min(PUSHED_OPEN_LIMIT,Math.max(.60,fromFraction+.42));
  const hitLeaf=doorLeafSegment({...d,openFraction:finishFraction-.07});
  defender.side='red';
  defender.p={x:hitLeaf.a.x+(hitLeaf.b.x-hitLeaf.a.x)*.84,
   y:hitLeaf.a.y+(hitLeaf.b.y-hitLeaf.a.y)*.84};
  defender.priorP={...defender.p};
  assert.equal(doorWouldStrikeActors({...d,openFraction:fromFraction},
   finishFraction,[defender.p],OPERATOR_RADIUS+1),true,
   'defender must physically occupy the kick sweep');
  attacker.p=face(d);attacker.priorP={...attacker.p};
  attacker.actionTimer=0;
  const n={id:903,kind:'door',method:'kick',doorId:d.id,p:{...attacker.p}};
  attacker.plan=[n];
  const sideEffects=[];
  const handler=createDoorOrderHandler({
   approach:()=>false,advanceTraversal:()=>false,
   notify:(_s,message)=>sideEffects.push(message),
   hear:()=>{},battleEvent:(_s,kind,_actor,_point,text)=>sideEffects.push(text),
   inSight:()=>false,liveVisibility:()=>false,
   pairedLeaves:(_s,leaf)=>[leaf],movePhysicalProp:()=>false,
   beginReload:()=>false
  });
  s.seconds=1;
  assert.equal(handler(s,attacker,n,.44),true);
  assert.ok(d.pushTarget>=1.55,'kick drives the real wide hinge target');
  assert.ok((defender.doorStunUntil??0)>s.seconds,
   'contact causes a bounded defensive stun');
  assert.ok(sideEffects.some(x=>x.includes('STRUCK BY DOOR')));
 }finally{activateSite(null);}
});

test('Q5 kick impact never transmits through an immovable cabinet',()=>{
 const s=newSession(0,undefined,'full-view','small','hold',
  doorRangeSite('swing-furniture'),{enableCivilians:false});
 try{
  const door=s.doors[0];
  door.open=true;door.openFraction=0;
  const limit=kickReachableImpactFraction(s,door,0,.90);
  assert.ok(limit>.2&&limit<.5,
   'real fixture must stop the kick sweep before an actor behind it');
 }finally{activateSite(null);}
});


test('IR3: a wide force request can yield a stunned shoulder without changing ordinary yield',()=>{
 const d={...door(),openFraction:1.04,pushTarget:PUSHED_OPEN_LIMIT,latchBroken:true};
 const leaf=doorLeafSegment(d),next=doorLeafSegment({...d,openFraction:1.105});
 const dx=leaf.b.x-leaf.a.x,dy=leaf.b.y-leaf.a.y,len=Math.hypot(dx,dy);
 const mid={x:leaf.a.x+dx*.75,y:leaf.a.y+dy*.75};
 const future={x:next.a.x+(next.b.x-next.a.x)*.75,y:next.a.y+(next.b.y-next.a.y)*.75};
 const side=Math.sign((future.x-mid.x)*(-dy)+(future.y-mid.y)*dx);
 const p={x:mid.x-dy/len*(OPERATOR_RADIUS+1)*side,y:mid.y+dx/len*(OPERATOR_RADIUS+1)*side};
 assert.equal(initialOpeningYieldCandidate(d,p),null,'ordinary shoulder yield never extends a wide swing');
 const candidate=initialOpeningYieldCandidate(d,p,2.5,true);
 assert.ok(candidate,'wide swing has a genuine shoulder contact');
 assert.ok(Math.hypot(candidate.x-p.x,candidate.y-p.y)<=2.50001);
 assert.equal(initialOpeningYieldCandidate({...d,heldBy:'guard'},p,2.5,true),null);
 assert.equal(initialOpeningYieldCandidate({...d,wedged:true},p,2.5,true),null);
 assert.equal(initialOpeningYieldCandidate({...d,kind:'sliding'},p,2.5,true),null);
 assert.equal(d.openFraction,1.04,'candidate never advances the door or mutates a body');
});
