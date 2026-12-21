import test from 'node:test';import assert from 'node:assert/strict';
import {chooseCombatAction} from '../src/breach-ai-combat.ts';
const idle={visible:false,remembered:false,laneClear:true,ammunition:10,suppression:0,morale:1};
test('the live combat policy distinguishes memory, confirmed contact and withdrawal',()=>{
 assert.notEqual(chooseCombatAction(idle),'engage');
 assert.equal(chooseCombatAction({...idle,remembered:true}),'investigate');
 assert.equal(chooseCombatAction({...idle,visible:true}),'engage');
 assert.equal(chooseCombatAction({...idle,visible:true,suppression:.9,morale:.2}),'withdraw');
});
