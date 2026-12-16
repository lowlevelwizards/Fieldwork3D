import test from 'node:test';
import assert from 'node:assert/strict';
import {transportKneePole,rollContactAnkle,boundPassiveChestYaw} from '../src/breach-coherent-anatomy.ts';
const point=(x,y,z)=>({x,y,z});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, String(a)+' != '+b);
test('transport keeps knee pole perpendicular and continuous through forward extension',()=>{
 let previous;
 for(let i=-100;i<=100;i++){
  const angle=Math.PI/2+i*.001,dir=point(Math.sin(angle),-Math.cos(angle),0);
  const pole=point(4.5,0,1.1);
  assert.equal(transportKneePole(pole,point(0,0,0),dir),true);
  near(dot(pole,dir),0);near(dot(pole,pole),4.5**2+1.1**2);
  if(previous)assert.ok(dot(pole,previous)>21);
  previous=pole;
 }
});
test('degenerate and inverted axes leave the requested pole unchanged',()=>{
 for(const axis of [point(0,0,0),point(0,1,0)]){
  const pole=point(4.5,0,-1.1);
  assert.equal(transportKneePole(pole,point(0,0,0),axis),false);
  assert.deepEqual(pole,point(4.5,0,-1.1));
 }
});
test('heel and toe roll preserve the sole edge at any yaw',()=>{
 for(const pitch of [-.2,-.05,.05,.16])for(const yaw of [-2,0,1.2]){
  const ankle=point(2,20,3),original={...ankle};
  assert.equal(rollContactAnkle(ankle,point(2,0,3),pitch,yaw,0,30),1);
  const px=pitch<0?5.6:-2.4,py=-1.45;
  const rx=Math.cos(pitch)*px-Math.sin(pitch)*py;
  const ry=Math.sin(pitch)*px+Math.cos(pitch)*py;
  near(ankle.x+Math.cos(yaw)*rx,original.x+Math.cos(yaw)*px);
  near(ankle.y+ry,original.y+py);
  near(ankle.z-Math.sin(yaw)*rx,original.z-Math.sin(yaw)*px);
 }
});
test('unreachable roll preserves the original target',()=>{
 const ankle=point(2,20,3);
 assert.equal(rollContactAnkle(ankle,point(2,0,3),.16,0,0,10),0);
 assert.deepEqual(ankle,point(2,20,3));
});
test('passive yaw preserves small requests and bounds extreme requests',()=>{
 assert.equal(boundPassiveChestYaw(.2),.2);
 assert.equal(boundPassiveChestYaw(2),.85);
 assert.equal(boundPassiveChestYaw(-2),-.85);
});

test('raised toes use their actual lowest vertex',()=>{
 for(const [style,px,py] of [['leather-boots',.15,-1.45],['bare-feet',4.85,-1.45]]){
  const pitch=-.01,yaw=0,ankle=point(0,20,0);
  assert.equal(rollContactAnkle(ankle,point(0,0,0),pitch,yaw,0,30,style),1);
  near(ankle.x+Math.cos(pitch)*px-Math.sin(pitch)*py,px);
  near(ankle.y+Math.sin(pitch)*px+Math.cos(pitch)*py,20+py);
 }
});

test('reach limits smoothly reduce roll without moving the original contact target',()=>{
 const hip=point(0,0,0),ankle=point(0,20,0);
 const fraction=rollContactAnkle(ankle,hip,-.2,0,0,20.5);
 assert.ok(fraction>0&&fraction<1);
 near(Math.hypot(ankle.x,ankle.y,ankle.z),20.5);
});
