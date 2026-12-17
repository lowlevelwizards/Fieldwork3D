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
