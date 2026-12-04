import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceReach,powerContactReach,powerContactStandpoint,environmentContact,ENVIRONMENT_STEP_LIMIT} from '../src/breach-environment-contact.ts';
import {validPhysicalContact,physicalContactWeight} from '../src/breach-physical-contact-anchor.ts';
import {outlineStrength,operatorObstructed} from '../src/rendering/breach-operator-outline-pass.ts';
const pt=(x,y)=>({x,y});
const wall=(x)=>({a:pt(x,60),b:pt(x,160)});
const make=(walls=[],cover=[],doors=[])=>({
 site:{walls,bounds:{minX:0,minY:0,maxX:500,maxY:500},
 wallDetails:[{id:'switch',angle:Math.PI/2,height:17}]},
 coverState:cover,doors,operators:[],civilians:[],objectRevision:0
});
const control={id:'switch:room',kind:'switch',sourceDetailId:'switch',roomId:'room',p:pt(100,100)};
test('folder on furniture can be collected from other accessible side, not through an intervening wall',()=>{
 const furniture={fixture:'desk',x:100,y:100,w:20,h:20,topHeight:22};
 const item={id:'folder',kind:'documents',p:pt(80,100),roomId:'room',
  surface:{fixture:'desk',p:pt(106,100),height:22,yaw:0,supportIndex:0},discovered:true,collectedBy:null,collectedAt:null};
 assert.equal(evidenceReach(make([],[furniture]),pt(124,100),item),true);
 assert.equal(evidenceReach(make([wall(115)],[furniture]),pt(124,100),item),false);
 assert.equal(evidenceReach(make([],[furniture]),pt(180,100),item),false);
});
test('switch contact is wall-side aware, can reach over a low fixture and never cross a wall or closed door',()=>{
 const low={x:112,y:100,w:4,h:8,topHeight:5};
 assert.equal(powerContactReach(make([wall(95)],[low]),pt(122,100),control),true);
 assert.equal(powerContactReach(make([wall(95)]),pt(90,100),control),false);
 assert.equal(powerContactReach(make([wall(115)]),pt(122,100),control),false);
 const door={id:'closed',a:pt(115,80),b:pt(115,120),open:false,openedAt:0};
 assert.equal(powerContactReach(make([],[],[door]),pt(122,100),control),false);
});
test('short reach adjustment is bounded and produces actual contact, never remote manipulation',()=>{
 const s=make([wall(95)]),actor={id:'rook',p:pt(141,100),health:4};
 s.operators=[actor];
 assert.equal(powerContactReach(s,actor.p,control),false);
 const step=powerContactStandpoint(s,actor,actor.p,control);
 assert.ok(step);assert.ok(Math.hypot(step.x-actor.p.x,step.y-actor.p.y)<=ENVIRONMENT_STEP_LIMIT);
 assert.equal(powerContactReach(s,step,control),true);
 assert.equal(powerContactStandpoint(s,actor,pt(180,100),control),null);
 const c=environmentContact({...actor,p:step},control.id,control.p,17,1,1.32);
 assert.equal(validPhysicalContact(c,1),true);
 assert.equal(physicalContactWeight(c,1),0);
 assert.ok(physicalContactWeight(c,1.3)>.8);
 assert.equal(physicalContactWeight(c,1.7),0);
});
test('silhouette strengths combine once and use local illumination and camera obstruction',()=>{
 assert.equal(outlineStrength(false,false,1),0);
 assert.equal(outlineStrength(false,false,0),.25);
 assert.equal(outlineStrength(true,true,0),.48);
 assert.equal(outlineStrength(false,true,0),.32);
 const ray={x:1,y:1,z:0};
 assert.equal(operatorObstructed(pt(100,100),38,ray,[],[],[],56),false);
 assert.equal(operatorObstructed(pt(100,100),38,ray,[wall(115)],[],[],56),true);
 assert.equal(operatorObstructed(pt(100,100),38,ray,[],[{x:112,y:100,w:8,h:8,topHeight:40}],[],56),true);
});
