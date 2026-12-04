import test from 'node:test';
import assert from 'node:assert/strict';
import {retreatDoorClosureEligible,contestedDoorChoice}
 from '../src/breach-ai-door-response.ts';
const door={id:'x',a:{x:20,y:20},b:{x:20,y:55},
 open:true,openedAt:0,openFraction:1,kind:'hinged'};
test('E4-B: closure requires real door reach and no direct contact',()=>{
 const actor={x:28,y:38};
 assert.equal(retreatDoorClosureEligible(actor,door,25,0,false,null),true);
 assert.equal(retreatDoorClosureEligible(actor,door,25,0,true,null),false);
 assert.equal(retreatDoorClosureEligible({x:250,y:38},door,25,0,false,null),false);
 assert.equal(retreatDoorClosureEligible(actor,{...door,open:false},25,0,false,null),false);
 assert.equal(retreatDoorClosureEligible(actor,{...door,wedged:true},25,0,false,null),false);
 assert.equal(retreatDoorClosureEligible(actor,{...door,kind:'shutter'},25,0,false,null),false);
});
test('E4-B: known close threat and closure cooldown prevent opportunistic abuse',()=>{
 const p={x:28,y:38};
 assert.equal(retreatDoorClosureEligible(p,door,25,0,false,{x:45,y:40}),false);
 assert.equal(retreatDoorClosureEligible(p,door,25,21,false,null),false);
});

test('IR5 door events produce local, varied and bounded NPC reactions',()=>{
 const actor={x:28,y:38},closed={...door,open:false,openFraction:0};
 const evidence={id:12,kind:'kick',estimate:{x:22,y:38},uncertainty:20,intensity:.8,at:25};
 const facts={personality:'guard',morale:.9,suppression:.1,ammunition:8,now:25.1,lastResponseAt:0};
 assert.equal(contestedDoorChoice(actor,[closed],evidence,facts)?.choice,'brace');
 assert.equal(contestedDoorChoice(actor,[closed],evidence,{...facts,personality:'cautious'})?.choice,'withdraw');
 assert.equal(contestedDoorChoice(actor,[closed],evidence,{...facts,personality:'aggressor'})?.choice,'area');
 assert.equal(contestedDoorChoice(actor,[door],evidence,facts)?.choice,'open-withdraw');
 assert.notEqual(contestedDoorChoice(actor,[{...closed,latchBroken:true}],evidence,facts)?.choice,'brace');
 for(const change of [{now:26},{lastResponseAt:25},{now:24}])
   assert.equal(contestedDoorChoice(actor,[closed],evidence,{...facts,...change}),null);
 assert.equal(contestedDoorChoice({x:250,y:38},[closed],evidence,facts),null);
 assert.equal(contestedDoorChoice(actor,[closed,{...closed,id:'ambiguous'}],evidence,facts),null);
 assert.equal(contestedDoorChoice(actor,[closed],{...evidence,kind:'footstep'},facts),null);
 assert.equal(contestedDoorChoice(actor,[{...closed,operatingMode:'automatic'}],evidence,facts),null);
});
