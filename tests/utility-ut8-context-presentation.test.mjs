import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionContextActions} from '../src/ui/context-action-presentation.ts';
import {presentationCensus} from '../scripts/verification/ut8-presentation-census.mjs';
import {availablePaletteActions} from '../src/ui/tactical-palette-controller.ts';
const rows=presentationCensus().contexts;
test('every context preserves descriptors exactly, excludes state strip, bounds direct slots',()=>{
 for(const {id,actions} of rows){
  const before=JSON.stringify(actions),{primary,more}=partitionContextActions(actions);
  assert.equal(JSON.stringify(actions),before,id);
  assert.deepEqual([...primary,...more].map(x=>x.id).sort(),actions.filter(x=>x.group!=='state').map(x=>x.id).sort(),id);
  assert.ok(primary.length+(more.length?1:0)<=6,id);
  for(const action of [...primary,...more])assert.ok(actions.includes(action),id);
 }
});
test('ordinary shortcuts stay direct; optional equipment goes under More',()=>{
 const ordinary=partitionContextActions(rows.find(r=>r.id==='ordinary').actions);
 assert.deepEqual(ordinary.primary.map(a=>a.id),['ctxLook','ctxWatch','ctxWait','ctxFlash','ctxSuppress']);
 assert.equal(ordinary.more.length,0);
 const optional=partitionContextActions(rows.find(r=>r.id==='issued-optional').actions);
 assert.ok(optional.primary.some(a=>a.id==='ctxWatch'));
 assert.ok(optional.more.some(a=>a.id==='ctxSmoke'));
 assert.ok(optional.more.some(a=>a.id==='ctxSwitchWeapon'));
});
test('direct watch release and door rescue actions stay direct in small contexts',()=>{
 const watch=partitionContextActions(availablePaletteActions(true,{}));
 assert.deepEqual(watch.primary.map(a=>a.id),['ctxWatch','ctxDelete']);
 const wedge=partitionContextActions(rows.find(r=>r.id==='door-wedged').actions);
 assert.ok(wedge.primary.some(a=>a.id==='ctxTool-unwedge'));
 assert.equal(wedge.more.length,0);
 const mixed=partitionContextActions(rows.find(r=>r.id==='mixed-context-stress').actions);
 assert.deepEqual(mixed.primary.slice(0,3).map(a=>a.id),['ctxLook','ctxWatch','ctxWait']);
 assert.ok(mixed.more.length>0);
});

test('narrow and portrait budgets preserve all actions and their exact state',()=>{
 for(const slots of [4,5,6])for(const {id,actions} of rows){
  const {primary,more}=partitionContextActions(actions,slots);
  assert.ok(primary.length+(more.length?1:0)<=slots,id+' '+slots);
  const all=[...primary,...more];
  assert.deepEqual(all.map(a=>a.id).sort(),actions.filter(a=>a.group!=='state').map(a=>a.id).sort());
  assert.ok(all.every(a=>actions.includes(a)));
 }
});

test('depleted optional utilities remain disabled with specific allowance explanations',()=>{
 const depleted=rows.find(r=>r.id==='depleted').actions;
 for(const [id,name] of [['ctxSmoke','smoke'],['ctxFrag','frag'],['ctxTool-mark-location','markers']]){
  const a=depleted.find(a=>a.id===id);
  assert.ok(a&&a.disabled,id);
  assert.match(a.label,/×0$/);
  assert.match(a.title,new RegExp('No unqueued '+name));
  const {primary,more}=partitionContextActions(depleted,5);
  assert.ok([...primary,...more].includes(a),'disabled action identity retained');
 }
 const ordinary=rows.find(r=>r.id==='ordinary').actions;
 assert.ok(!ordinary.some(a=>['ctxSmoke','ctxFrag','ctxTool-mark-location'].includes(a.id)));
});

import {optionalUtilityAllowance} from '../src/ui/optional-utility-presentation.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {availableThrowableOrders,availableMarkerOrders} from '../src/breach-utility-budget.ts';
import {spendDeployedFieldItem} from '../src/equipment-deployed-field-use.ts';
test('optional presentation follows actual reservation, release and expenditure without granting stock',()=>{
 for(const item of ['smoke','frag','chem-light']){
  const a={id:'rook',equipment:{...initialEquipmentLoadout(),fieldInventory:{version:1,stacks:[{itemId:item,quantity:1,location:'rig'}]}},flashCharges:0,wedgeRemaining:0,restraintRemaining:0,spareMagazines:[],plan:[]};
  const allowance=()=>item==='chem-light'?availableMarkerOrders(a):availableThrowableOrders(item,0,[a],a.id);
  const label=events=>optionalUtilityAllowance(a,events,item,allowance());
  assert.equal(label([]),1);
  a.plan.push(item==='chem-light'?{kind:'tool',toolMethod:'mark-location'}:{kind:'flash',utilityItem:item});
  assert.equal(label([]),0,'reserved item remains visible but disabled');
  a.plan.pop();
  assert.equal(label([]),1,'released reservation restores existing credit');
  assert.equal(spendDeployedFieldItem(a,item),true);
  assert.equal(allowance(),0);
  assert.equal(label([]),undefined,'absence of retained receipt is not invented evidence');
  const receipt={id:1,t:1,kind:'interaction',actor:'rook',text:'fixture receipt',meta:{equipmentReceipt:{id:item,kind:'spent'}}};
  assert.equal(label([receipt]),0,'spent receipt preserves zero allowance');
  assert.equal(label([{...receipt,actor:'moss'}]),undefined,'another actor cannot reveal or grant allowance');
  assert.equal(label([{...receipt,meta:{equipmentReceipt:{id:item,kind:'recovered'}}}]),undefined,'non-spend receipt is not proof of consumption');
  assert.equal(allowance(),0,'projection cannot mutate authority');
 }
});
