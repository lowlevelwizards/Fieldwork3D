import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Group,Vector3} from 'three';
import {sweepDisplayedCarry} from '../src/breach-pose-transition-director.ts';
import {presentedWeaponSeat} from '../src/rendering/breach-presented-weapon-seat.ts';
import {presentedLightSources} from '../src/rendering/breach-local-illumination.ts';
import {laserGameTrace} from '../src/rendering/breach-laser-game-trace.ts';

const fit=(x,angle=0)=>{
 const origin=new Vector3(x,0,0),rotation=new Euler(0,0,angle);
 const at=x=>new Vector3(x,0,0).applyEuler(rotation).add(origin);
 return {origin,rotation,stock:at(-2),primary:at(2),support:at(8),
  handling:'ready',twoHanded:true,primaryReachable:true,contactError:0,stockError:0};
};
test('clear endpoints do not permit a carry arc to cross an obstructed middle',()=>{
 const start=fit(0),end=fit(6),sampled=[];
 const shown=sweepDisplayedCarry(start,end,.05,true,false,p=>{
  sampled.push(p.origin.x);return p.origin.x<=2||p.origin.x>=4;
 });
 assert.ok(sampled.some(x=>x>2&&x<4));
 assert.ok(shown.origin.x>0&&shown.origin.x<=2);
 assert.ok(shown.origin.distanceTo(shown.support)>7.999);
});
test('normal travel is bounded, emergency travel is faster, and reversal starts at the shown pose',()=>{
 const a=fit(0),b=fit(9,.45),yes=()=>true;
 const normal=sweepDisplayedCarry(a,b,.017,false,false,yes);
 const urgent=sweepDisplayedCarry(a,b,.017,true,false,yes);
 assert.ok(normal.origin.x>0&&normal.origin.x<=68*.017+1e-6);
 assert.ok(urgent.origin.x>normal.origin.x);
 const interrupted=sweepDisplayedCarry(normal,a,0,false,false,yes);
 assert.strictEqual(interrupted,normal);
 const backward=sweepDisplayedCarry(normal,a,.004,false,false,yes);
 assert.ok(backward.origin.x<normal.origin.x);
 assert.ok(normal.origin.distanceTo(backward.origin)<=68*.004+1e-6);
});
test('visual sockets follow the positioned, rotated and scaled art including laser height',()=>{
 const root=new Group(),weapon=new Group(),lens=new Group();
 root.add(weapon);weapon.add(lens);
 root.position.set(4,25,9);weapon.position.set(1,0,0);
 weapon.rotation.z=-Math.PI/6;weapon.scale.x=2;
 lens.position.set(5,0,1);
 const socket=presentedWeaponSeat(weapon,{x:5,y:0,z:1});
 assert.deepEqual(presentedWeaponSeat(lens,{x:0,y:0,z:0}),socket);
 assert.ok(Math.abs(socket.y-20)<1e-9);
 assert.ok(Math.abs(socket.pitch+Math.PI/6)<1e-9);
 const cue=laserGameTrace(socket,'red',[]);
 assert.ok(Math.abs(cue.endHeight-.4)<1e-9);
 assert.equal(cue.height,socket.y);
});
test('display seats replace only an existing mounted receiver source without mutating gameplay',()=>{
 const light={id:'weapon:a',p:{x:1,y:2},heading:0,kind:'mounted'};
 const handheld={...light,id:'weapon:b',kind:'portable'};
 const seat={p:{x:9,y:8},heading:.2};
 const result=presentedLightSources([light,handheld],
  new Map([['weapon:a',seat],['weapon:b',seat],['weapon:hidden',seat]]));
 assert.equal(result.length,2);
 assert.deepEqual(result[0],{...light,...seat});assert.strictEqual(result[1],handheld);
 assert.deepEqual(light.p,{x:1,y:2});
});

test('an impossible rendered two-hand fit publishes an intentional support guard',async()=>{
 const {resolveHandlingDecision}=await import('../src/breach-handling-decision.ts');
 const {createOperatorRig,poseOperator}=await import('../src/breach-operator-rig.ts');
 const base={x:0,z:0,heading:0,weaponYaw:0,weapon:'carbine',aim:0,velocity:0,
  recoil:0,posture:'stand',handlingIntent:'look'};
 const wall={a:{x:5,y:-60},b:{x:5,y:60}};
 const handlingDecision=resolveHandlingDecision(base,[],[],[wall],[],{view:'display'});
 assert.equal(handlingDecision.placement.blocked,true);
 const rig=createOperatorRig('visual-support-guard','blue');
 try{
  poseOperator(rig,{...base,handlingDecision,seconds:1,stride:0,injury:0,
   lastDoorAt:-100,lastThrowAt:-100,reload:0,reloadDuration:2,aimBlend:0,
   shotHeading:0,travelYaw:0,aiming:false,firing:false,down:false,surrender:false,
   turning:0,poseContactAudit:true,
   poseSolids:{doors:[],world:{
    someWallNearPoint:(_p,_r,accept)=>accept(wall),someCoverNearPoint:()=>false
   }}},1/60);
  assert.equal(rig.root.userData.fieldHandling.supportHand,'guard');
  assert.ok(!rig.arms[0].outOfReach);
 }finally{rig.dispose();}
});
