import test from 'node:test';
import assert from 'node:assert/strict';
import {createA3Session,DEFAULT_A3_CONFIG} from '../src/a3-physicality-scenarios.ts';
import {team,stepSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {evidencePickupContact,evidenceHandAvailable} from '../src/breach-environment-contact.ts';

test('stalled interaction cancels without consuming the queued order',()=>{
 const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'doorway',operators:1,intent:'hold'});
 try{
  const a=team(s)[0],d=s.doors[0];d.locked=true;
  Object.assign(a,{p:{x:235,y:220},priorP:{x:235,y:220},heading:0,weaponYaw:0,lastHitAt:-100});
  const next={id:411,kind:'wait',duration:1,p:{...a.p}};
  a.plan=[{id:410,kind:'tool',toolMethod:'pick',doorId:d.id,p:{...a.p}},next];
  for(let i=0;i<300&&a.plan[0]?.id===410;i++)stepSession(s,1/60);
  assert.equal(d.locked,true);
  assert.equal(a.plan[0]?.id,411);
 }finally{activateSite(null);}
});

test('evidence contact retains its clock and rejects a competing hand claim',()=>{
 const s=createA3Session({...DEFAULT_A3_CONFIG,scenario:'doorway',operators:1,intent:'hold'});
 try{
  const a=team(s)[0];a.p={x:220,y:220};
  const item={id:'test-intel',p:{x:225,y:220},kind:'documents',discovered:true,collectedBy:null,collectedAt:null};
  assert.equal(evidencePickupContact(s,a,item),true);
  const start=a.physicalContact.startedAt;
  s.seconds+=.1;
  assert.equal(evidencePickupContact(s,a,item),true);
  assert.equal(a.physicalContact.startedAt,start);
  assert.equal(evidenceHandAvailable(a,'another-item'),false);
  a.reload=1;
  assert.equal(evidencePickupContact(s,a,item),false);
 }finally{activateSite(null);}
});
