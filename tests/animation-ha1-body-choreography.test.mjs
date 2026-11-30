import test from 'node:test';
import assert from 'node:assert/strict';
import {compileBodyChoreography,readBodyChoreography,validateBodyChoreography,
 sampleBodyPose,sampleBodyEvent,sampleBodyContact,mirrorBodyPose,
 composeBodyLayer,blendBodyTransition,selectBodyVariation}
 from '../src/breach-body-choreography.ts';
import {choreographyMarkersBetween,throwSupportGesture}
 from '../src/breach-animation-choreography.ts';

const raw=(overrides={})=>({
 version:1,format:'fieldwork-body-choreography',id:'ha1-test',
 duration:1,mode:'additive',timing:{kind:'contact-phase',phase:'landing'},
 mask:['pelvisY','pelvisSide','kneeLeftForward'],
 keys:[
  {at:0,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0},ease:'smooth'},
  {at:.5,value:{pelvisY:-1,pelvisSide:.6,kneeLeftForward:.3}},
  {at:1,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0}}
 ],markers:[{at:.5,kind:'contact',name:'load-peak'}],...overrides
});
const clip=()=>compileBodyChoreography(raw());

test('HA1 validated immutable body clip, independent sampling and JSON roundtrip',()=>{
 const input=raw(),c=compileBodyChoreography(input);
 const before=JSON.stringify(c);
 input.keys[1].value.pelvisY=-2;
 input.mask.push('torsoYaw');
 assert.equal(sampleBodyPose(c,.5).pelvisY,-1);
 assert.equal(sampleBodyPose(c,.25).pelvisY,-.5);
 assert.equal(sampleBodyPose(c,.75).pelvisY,-.5);
 const endpoint=sampleBodyPose(c,0);endpoint.pelvisY=2;
 assert.equal(sampleBodyPose(c,0).pelvisY,0);
 assert.ok(Object.isFrozen(c.keys[1].value));
 assert.ok(Object.isFrozen(c.mask));
 assert.deepEqual(readBodyChoreography(before),c);
 assert.equal(JSON.stringify(c),before);
 assert.equal(choreographyMarkersBetween(c,.4,.6).length,1);
 assert.equal(choreographyMarkersBetween(c,.6,.4).length,0);
});

test('HA1 rejects malformed channels, masks, phases, limits and time',()=>{
 const invalid=[
  raw({mode:'replace'}),
  raw({format:'old'}),
  raw({mask:['pelvisY','pelvisY']}),
  raw({mask:['worldPosition']}),
  raw({mask:['constructor']}),
  raw({mask:['pelvisY','pelvisSide']}),
  raw({timing:{kind:'contact-phase',phase:'planted'}}),
  raw({timing:{kind:'contact-phase',phase:'swinging'},duration:2}),
  raw({keys:[{at:0,value:{pelvisY:0}},{at:1,value:{pelvisY:1}}]}),
  raw({keys:[{at:0,value:{pelvisY:NaN,pelvisSide:0,kneeLeftForward:0}},
    {at:1,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0}}]}),
  raw({keys:[{at:0,value:{pelvisY:4,pelvisSide:0,kneeLeftForward:0}},
    {at:1,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0}}]}),
  raw({keys:[{at:0,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0}},
    {at:0,value:{pelvisY:0,pelvisSide:0,kneeLeftForward:0}}]})
 ];
 for(const c of invalid)assert.throws(()=>validateBodyChoreography(c));
 assert.throws(()=>readBodyChoreography('null'));
 assert.throws(()=>readBodyChoreography(' '.repeat(100001)));
});

test('HA1 contact phase is authoritative, mirrored and neutral at boundaries',()=>{
 const c=clip(),f={phase:'landing',progress:.5};
 const before=JSON.stringify(f);
 const left=sampleBodyContact(c,f,0);
 const right=sampleBodyContact(c,f,1);
 assert.deepEqual(left.pose,{pelvisY:-1,pelvisSide:.6,kneeLeftForward:.3});
 assert.deepEqual(right.pose,{pelvisY:-1,pelvisSide:-.6,kneeRightForward:.3});
 assert.deepEqual(right.mask,['pelvisY','pelvisSide','kneeRightForward']);
 assert.deepEqual(mirrorBodyPose(mirrorBodyPose(left.pose)),left.pose);
 assert.equal(sampleBodyContact(c,{phase:'planted',progress:.5},0),null);
 assert.equal(sampleBodyContact(c,{phase:'landing'},0),null);
 assert.equal(sampleBodyContact(c,{phase:'landing',progress:NaN},0),null);
 assert.equal(sampleBodyContact(c,{phase:'landing',progress:1.1},0),null);
 assert.equal(sampleBodyContact(c,{phase:'landing',progress:0},0).weight,0);
 assert.equal(sampleBodyContact(c,{phase:'landing',progress:1},0).weight,0);
 assert.equal(sampleBodyContact(c,f,0,.4).weight,.4);
 sampleBodyContact(c,{phase:'landing',progress:.9},0);
 assert.deepEqual(sampleBodyContact(c,f,0),left);
 assert.equal(JSON.stringify(f),before);
});

test('HA1 event clips use existing action age and fade at boundaries',()=>{
 const c=compileBodyChoreography(raw({timing:{kind:'event'}}));
 assert.equal(sampleBodyEvent(c,-1),null);
 assert.equal(sampleBodyEvent(c,1.1),null);
 assert.equal(sampleBodyEvent(c,NaN),null);
 assert.equal(sampleBodyEvent(c,.5,1,0),null);
 assert.equal(sampleBodyContact(c,{phase:'landing',progress:.5},0),null);
 assert.equal(sampleBodyEvent(clip(),.5),null);
 assert.equal(sampleBodyEvent(c,0).weight,0);
 assert.equal(sampleBodyEvent(c,1).weight,0);
 assert.equal(sampleBodyEvent(c,.04,1,.08).weight,.5);
 assert.equal(sampleBodyEvent(c,.5).weight,1);
 assert.deepEqual(sampleBodyEvent(c,.5,1,.08,true).pose,
  {pelvisY:-1,pelvisSide:-.6,kneeRightForward:.3});
 assert.deepEqual(throwSupportGesture(-1),{forward:0,lift:0});
 assert.deepEqual(throwSupportGesture(.70),{forward:0,lift:0});
});

test('HA1 layering preserves unowned channels, respects priority mask and bounds',()=>{
 const c=clip(),base=Object.freeze({pelvisY:-2.5,pelvisSide:.2,torsoYaw:.8});
 const layer=sampleBodyContact(c,{phase:'landing',progress:.5},0);
 assert.deepEqual(composeBodyLayer(base,layer,['pelvisY']),
  {pelvisY:-3,pelvisSide:.2,torsoYaw:.8});
 assert.equal(composeBodyLayer(base,null),base);
 assert.equal(composeBodyLayer(base,{...layer,weight:0}),base);
 assert.equal(composeBodyLayer(base,{...layer,weight:NaN}),base);
 assert.deepEqual(composeBodyLayer(base,{...layer,mode:'absolute',weight:.5},
  ['pelvisY']),{pelvisY:-1.75,pelvisSide:.2,torsoYaw:.8});
 assert.deepEqual(base,{pelvisY:-2.5,pelvisSide:.2,torsoYaw:.8});
});

test('HA1 transition interruption is explicit and deterministic; variation is stable',()=>{
 const from={pelvisY:0,torsoYaw:.1},to={pelvisY:2,torsoYaw:.3};
 const mid=blendBodyTransition(from,to,.5,1,['pelvisY']);
 assert.deepEqual(mid,{pelvisY:1,torsoYaw:.1});
 const next={pelvisY:-1};
 assert.deepEqual(blendBodyTransition(mid,next,0,1,['pelvisY']),mid);
 assert.deepEqual(blendBodyTransition(mid,next,1,1,['pelvisY']),
  {pelvisY:-1,torsoYaw:.1});
 const choices=['a','b','c','d'];
 const selected=selectBodyVariation(choices,17,5,'walk');
 assert.ok(choices.includes(selected));
 assert.equal(selectBodyVariation([],17,5,'walk'),undefined);
 assert.equal(selectBodyVariation(choices,17,5,'walk'),selected);
 assert.ok(new Set(Array.from({length:30},(_,i)=>
  selectBodyVariation(choices,17,i,'walk'))).size>1);
});

test('HA1 Workbench edits retain typed masks, exact endpoints and immutable keys',async()=>{
 const {upsertWorkbenchBodyKey,removeWorkbenchBodyKey,
  readBodyChoreography:readEditorBody}=await import(
   '../src/operator-workbench-choreography.ts');
 const c=clip(),v={pelvisY:-.5,pelvisSide:.3,kneeLeftForward:.1};
 const edited=upsertWorkbenchBodyKey(c,.25,v,'smooth');
 assert.equal(edited.keys.length,4);
 assert.deepEqual(sampleBodyPose(edited,.25),v);
 assert.deepEqual(readEditorBody(JSON.stringify(edited)),edited);
 assert.equal(c.keys.length,3);
 assert.equal(removeWorkbenchBodyKey(edited,0),edited);
 assert.equal(removeWorkbenchBodyKey(edited,1),edited);
 assert.equal(removeWorkbenchBodyKey(edited,.25).keys.length,3);
 assert.throws(()=>upsertWorkbenchBodyKey(c,.2,{pelvisY:0}));
 assert.throws(()=>upsertWorkbenchBodyKey(c,2,v));
});
