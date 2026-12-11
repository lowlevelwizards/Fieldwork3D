import test from 'node:test';
import assert from 'node:assert/strict';
import {selectPhysicalEntrySettle} from '../src/breach-entry-target-settle.ts';
const p=(x,y)=>({x,y});
const door={id:'D',a:p(100,60),b:p(100,140),kind:'hinged',open:true,
 openFraction:1,locked:false,jammed:false,wedged:false};
const goal=p(130,100),from=p(150,100),bend=p(150,120);
const stand=q=>q.x>104&&(Math.abs(q.y-100)<.001&&q.x>=150||
 Math.abs(q.x-130)<.001&&Math.abs(q.y-92)<.001);
test('CORE C1 preserves original landing envelope before outer fallback',()=>{
 let calls=0,delivered=null;
 const result=selectPhysicalEntrySettle(from,goal,door,[],stand,
 (a,b)=>!(a.x>139&&b.y<100),
 (a,b)=>{calls++;return [bend,p(130,120),b];},
 route=>{delivered=route;});
 assert.deepEqual(result,p(130,92));
 assert.deepEqual(delivered,[bend,p(130,120),result]);
 assert.ok(calls<=3);
 assert.deepEqual(goal,p(130,100),'authored goal is unchanged');
});
test('CORE C1 rejects unsafe close connector and retains real direct fallback',()=>{
 let calls=0,delivered=null;
 const result=selectPhysicalEntrySettle(from,goal,door,[],stand,
 (a,b)=>!(a.x>139&&b.y<100),
 (a,b)=>{calls++;return [b];},
 route=>{delivered=route;});
 assert.deepEqual(result,p(150,100));
 assert.ok(calls<=3);
 assert.equal(delivered,null);
});
test('CORE C1 still does not run cold queries for a direct close landing',()=>{
 let calls=0;
 const result=selectPhysicalEntrySettle(from,goal,door,[],()=>true,()=>true,
 ()=>{calls++;return [];});
 assert.ok(Math.hypot(result.x-goal.x,result.y-goal.y)<=4.001);
 assert.equal(calls,0);
});

test('CORE C1: refine a physically legal close footprint between coarse rings and spokes',()=>{
 const narrow=p(goal.x+10*Math.cos(Math.PI/16),goal.y+10*Math.sin(Math.PI/16));
 const outer=p(150,100);
 const at=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<.001;
 const canStand=q=>at(q,narrow)||at(q,outer);
 const actual=selectPhysicalEntrySettle(from,goal,door,[],canStand,()=>true);
 assert.ok(at(actual,narrow),'the exact small reachable pocket is preferred');
 const blocked=selectPhysicalEntrySettle(from,goal,door,[],canStand,(a,b)=>!at(b,narrow));
 assert.deepEqual(blocked,outer,'an unswept close candidate never replaces safe fallback');
 // A different outer fallback is far enough from the peer occupying the
 // close pocket; the close point remains disqualified despite its sweep.
 const distant=p(130,126);
 const peer=p(narrow.x,narrow.y);
 const crowded=selectPhysicalEntrySettle(from,goal,door,[peer],
  q=>at(q,narrow)||at(q,distant),()=>true);
 assert.deepEqual(crowded,distant);
});
