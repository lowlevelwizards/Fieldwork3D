import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {itemCorrection} from '../src/breach-held-item-fit.ts';

test('compact firing fit is not pushed by an off-axis prop; real overlaps still clear',()=>{
 const shape=[0,20].flatMap(x=>[-.5,.5].map(z=>new Vector3(x,0,z)));
 const fit=()=>({base:new Vector3(5,15,6),rotation:new Quaternion()});
 const correction=(cover,precise,walls=[])=>itemCorrection(shape,1,{
  doors:[],world:{
   someWallNearPoint:(_point,_radius,probe)=>walls.some(probe),
   someCoverNearPoint:(_point,_radius,probe)=>[cover].some(probe)
  }},0,0,fit,precise);
 const beside={x:12,y:0,w:4,h:4,topHeight:30};
 assert.ok(correction(beside,false).dx<0,'default broad carry guard remains');
 assert.deepEqual(correction(beside,true),{dx:0,dz:0});
 const crossing={...beside,y:6};
 assert.ok(correction(crossing,true).dx<0,'artwork crossing the prop still clears');
 const wall={a:{x:12,y:-30},b:{x:12,y:30}};
 assert.deepEqual(correction(beside,true,[wall]),correction(beside,false,[wall]),
  'wall clearance is unchanged');
});

test('the rendered held item is not pushed behind an angled corner it clears',()=>{
 const shape=[0,36].flatMap(x=>[-.5,.5].map(z=>new Vector3(x,0,z)));
 const corner={a:{x:10,y:10},b:{x:10,y:30}};
 const correction=(side,precise)=>itemCorrection(shape,1,{
  doors:[],world:{
   someWallNearPoint:(_point,_radius,probe)=>probe(corner),
   someCoverNearPoint:()=>false
  }},0,0,()=>({
   base:new Vector3(0,28,side),rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.5)
  }),precise);
 assert.notDeepEqual(correction(7,false),{dx:0,dz:0},'radial guard plane alone misclassifies the corner');
 assert.deepEqual(correction(7,true),{dx:0,dz:0});
 assert.notDeepEqual(correction(12,true),{dx:0,dz:0},'actual jamb contact still gets corrected');
});
