import test from 'node:test';import assert from 'node:assert/strict';
import {carryItemLabel,carryContentSummary} from '../src/ui/carry-presentation.ts';
const input={items:[{id:'rook/carbine/0',kind:'primary-mag'},{id:'rook/carbine/1',kind:'primary-mag'},{id:'kit:medical',kind:'medical'},{id:'field:flashbang:0',kind:'flash'}]};
test('carry presentation groups actual items without exposing internal instance identities',()=>{
 const manifest={placements:[{carrier:'belt',itemIds:['kit:medical','field:flashbang:0']},{carrier:'backpack',itemIds:['rook/carbine/0','rook/carbine/1']}]};
 assert.deepEqual(carryContentSummary(input,manifest,{'kit:medical':'First Aid Kit'}),[{carrier:'belt',items:[{name:'First Aid Kit',quantity:1},{name:'Flashbang',quantity:1}]},{carrier:'backpack',items:[{name:'Primary magazine',quantity:2}]}]);
 assert.equal(carryItemLabel('unknown:serial',input),'Equipment item');
});
