import test from 'node:test';
import assert from 'node:assert/strict';
import {activateSite} from '../src/breach-core.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {fieldQuantity} from '../src/equipment-field-inventory.ts';
import {executeTacticalUtilityOrder} from '../src/breach-order-utility.ts';
const p={x:100,y:100};
const actor=(id,order)=>({id,name:id.toUpperCase(),side:'blue',health:4,
 p:{...p},plan:[order],syncReady:null,actionTimer:0,velocity:30,
 magazine:0,weapon:'carbine',reload:0,flashCharges:1,lastThrowAt:-1});
function harness(operators=[]){
 const s={operators,doors:[],flashRemaining:2,grenades:[],
  nextEffectId:100,seconds:2};
 const events=[],done=[];
 const h={pop:a=>{done.push(a.id);a.plan.shift();a.actionTimer=0;},
  notify:(_s,e)=>events.push(e),beginReload:()=>true,
  fail:(_s,_a,_n,e)=>events.push(e),clearIssue:a=>{a.orderIssue=null;},
  rotate:()=>true,battleEvent:(_s,kind)=>events.push(kind)};
 return {s,h,events,done};
}
test('SYNC completes together when all living participants signal the same code',()=>{
 const n={kind:'sync',syncCode:'A',p};const a=actor('rook',n),b=actor('moss',{...n});
 const x=harness([a,b]);
 assert.equal(executeTacticalUtilityOrder(x.s,a,n,1/60,x.h),true);
 assert.equal(x.done.length,0);
 executeTacticalUtilityOrder(x.s,b,b.plan[0],1/60,x.h);
 assert.deepEqual(x.done,['rook','moss']);
 assert.ok(x.events.includes('GO CODE A'));
});
test('RELOAD starts once and completes when its timer resolves',()=>{
 const n={kind:'reload',p},a=actor('rook',n),x=harness([a]);
 executeTacticalUtilityOrder(x.s,a,n,1/60,x.h);
 assert.ok(a.actionTimer>0);assert.equal(x.done.length,0);
 executeTacticalUtilityOrder(x.s,a,n,1/60,x.h);
 assert.deepEqual(x.done,['rook']);
});
test('FLASH spends exactly one charge and emits one projectile after .3 seconds',()=>{
 activateSite({walls:[],cover:[],doors:[]});
 try{
  const n={kind:'flash',p,aimPoint:{x:165,y:100}};
  const a=actor('rook',n),x=harness([a]);
  for(let i=0;i<17;i++)executeTacticalUtilityOrder(x.s,a,n,1/60,x.h);
  assert.equal(x.s.grenades.length,0);
  executeTacticalUtilityOrder(x.s,a,n,1/60,x.h);
  assert.equal(x.s.grenades.length,1);
  assert.equal(a.flashCharges,0);assert.equal(x.s.flashRemaining,1);
  assert.equal(x.s.grenades[0].id,100);
  assert.deepEqual(x.done,['rook']);
 }finally{activateSite(null);}
});
test('utility validation failures do not spend equipment or create effects',()=>{
 const cases=[
  {order:{kind:'flash',p},shared:2,charges:1,reason:'FLASH INVALID TARGET'},
  {order:{kind:'flash',p,aimPoint:p},shared:0,charges:1,reason:'FLASH UNAVAILABLE · TEAM ALLOWANCE EXHAUSTED'},
  {order:{kind:'flash',p,aimPoint:p},shared:2,charges:0,reason:'FLASH UNAVAILABLE · CHECK OPERATOR EQUIPMENT'}
 ];
 for(const item of cases){
  const a=actor('rook',item.order),x=harness([a]);
  a.flashCharges=item.charges;x.s.flashRemaining=item.shared;
  assert.equal(executeTacticalUtilityOrder(x.s,a,item.order,1/60,x.h),true);
  assert.deepEqual(x.events,[item.reason]);assert.equal(x.s.grenades.length,0);
  assert.equal(x.s.flashRemaining,item.shared);assert.equal(a.flashCharges,item.charges);
  assert.equal(x.done.length,0);assert.equal(x.s.nextEffectId,100);
 }
});

test('item-specific utility execution spends one physical item without consuming the shared flash allowance',()=>{
 activateSite({walls:[],cover:[],doors:[]});
 try{
  for(const item of ['smoke','frag']){
   const n={kind:'flash',utilityItem:item,p,aimPoint:{x:165,y:100}};
   const a=actor('rook',n),x=harness([a]);
   a.equipment={...initialEquipmentLoadout(),fieldInventory:{version:1,stacks:[{itemId:item,location:'rig',quantity:1}]}};
   for(let i=0;i<18;i++)executeTacticalUtilityOrder(x.s,a,n,1/60,x.h);
   assert.equal(x.s.grenades.length,1);
   assert.equal(x.s.grenades[0].utilityItem,item);
   assert.equal(fieldQuantity(a.equipment.fieldInventory,item),0);
   assert.equal(a.flashCharges,1);assert.equal(x.s.flashRemaining,2);
   assert.deepEqual(x.done,['rook']);
  }
 }finally{activateSite(null);}
});
