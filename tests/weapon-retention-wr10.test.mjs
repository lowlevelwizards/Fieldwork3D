import test from 'node:test';import assert from 'node:assert/strict';
import {hasGroundedPrimary,ownGroundedPrimary,usesUnslungPlacement} from '../src/breach-grounded-primary.ts';
test('WR10 exact world identity distinguishes temporary placement from evidence',()=>{
 const a={id:'a',side:'blue',groundedPrimaryId:7,weaponConfiguration:{slots:{sling:'sling-none'}}};
 const item={id:7,ownerId:'a',status:'loose',temporaryPlacement:true};
 const s={droppedFirearms:[item],doors:[],coverState:[],civilians:[]};
 assert.ok(hasGroundedPrimary(a));assert.equal(ownGroundedPrimary(s,a),item);
 assert.equal(usesUnslungPlacement(s,a),true);
 item.status='secured';assert.equal(ownGroundedPrimary(s,a),undefined);
 assert.equal(hasGroundedPrimary(a),true);
 assert.equal(ownGroundedPrimary({...s,droppedFirearms:[{...item,status:'loose',ownerId:'b'}]},a),undefined);
});

import {newSession,team} from '../src/breach-game.ts';
import {issueStarterWeapon} from '../src/breach-weapon-issue.ts';
import {setWeaponAttachment} from '../src/equipment-weapon-assemblies.ts';
import {prepareGroundedPrimary,retrieveGroundedPrimary,advanceGroundRecovery,deliberatePrimarySettlement} from '../src/breach-grounded-primary.ts';
import {activateSite} from '../src/breach-core.ts';
test('WR10 new friendly starter is slung; explicit unslung world placement is unique and reversible',()=>{
 const s=newSession(),a=team(s)[0];
 try{
  // Legacy no-site session intentionally has no configured starter.
  const issued=issueStarterWeapon(a.id);
  a.weapon=issued.weapon;a.weaponConfiguration=issued.weaponConfiguration;
  assert.equal(a.weaponConfiguration.slots.sling,'sling-two-point');
  a.weaponConfiguration=setWeaponAttachment(a.weaponConfiguration,'sling','sling-none');
  const ammo=a.magazine;
  for(let i=0;i<60&&!hasGroundedPrimary(a);i++)prepareGroundedPrimary(s,a,1/60);
  assert.ok(hasGroundedPrimary(a));
  const item=ownGroundedPrimary(s,a);
  assert.ok(item);assert.equal(item.loadedRounds,ammo);
  prepareGroundedPrimary(s,a,1/60);
  assert.equal(s.droppedFirearms.filter(w=>w.temporaryPlacement&&w.ownerId===a.id).length,1);
  assert.equal(retrieveGroundedPrimary(s,a),true);
  assert.equal(item.status,'retrieved');assert.equal(hasGroundedPrimary(a),false);
  assert.equal(a.magazine,ammo);
 }finally{activateSite(null);}
});

test('OCI deliberate placement persists until explicit retrieval and has a bounded settlement receipt',()=>{
 const s=newSession(),a=team(s)[0];
 try{
  const issued=issueStarterWeapon(a.id);a.weapon=issued.weapon;a.weaponConfiguration=issued.weaponConfiguration;
  for(let i=0;i<60&&!hasGroundedPrimary(a);i++)prepareGroundedPrimary(s,a,1/60,true);
  const item=ownGroundedPrimary(s,a);assert.ok(item?.deliberatePlacement);
  assert.equal(advanceGroundRecovery(s,a,1),false);assert.equal(a.groundedPrimaryId,item.id);
  assert.deepEqual(deliberatePrimarySettlement(s,a,new Set()),{disposition:'lost',rounds:0});
  assert.deepEqual(deliberatePrimarySettlement({...s,handoverCompleted:true,handoverUnresolvedThreats:0},a,new Set()),{disposition:'returned',rounds:item.loadedRounds+item.reserveRounds});
  assert.equal(retrieveGroundedPrimary(s,a),true);
  assert.equal(deliberatePrimarySettlement(s,a,new Set()),null);
 }finally{activateSite(null);}
});


import {GROUNDED_PRIMARY_REACH} from '../src/breach-grounded-primary.ts';
import {resolvePhysicalContactEpisode} from '../src/breach-physical-contact-episode.ts';
test('WH2 own-primary contact uses the same reach as actual retrieval',()=>{
 const facts={action:'secure-firearm',from:{x:0,y:0},target:{x:32,y:0},
  authoredAt:{x:0,y:0},targetVisible:true,handLaneClear:true,canStand:()=>true};
 assert.equal(resolvePhysicalContactEpisode(facts).kind,'ready');
 assert.equal(resolvePhysicalContactEpisode({...facts,contactReach:GROUNDED_PRIMARY_REACH}).kind,'approach');
 assert.equal(resolvePhysicalContactEpisode({...facts,from:{x:2,y:0},contactReach:GROUNDED_PRIMARY_REACH}).kind,'ready');
});

test('WH2 deliberate placement promotes existing loose temporary item without duplicating it',()=>{
 const s=newSession(),a=team(s)[0];
 try{
  const issued=issueStarterWeapon(a.id);
  a.weapon=issued.weapon;a.weaponConfiguration=setWeaponAttachment(issued.weaponConfiguration,'sling','sling-none');
  for(let i=0;i<60&&!hasGroundedPrimary(a);i++)prepareGroundedPrimary(s,a,1/60);
  const item=ownGroundedPrimary(s,a);assert.ok(item);
  assert.equal(prepareGroundedPrimary(s,a,1/60,true),true);
  assert.equal(item.deliberatePlacement,true);
  assert.equal(advanceGroundRecovery(s,a,1),false);
  assert.equal(s.droppedFirearms.filter(w=>w.temporaryPlacement&&w.ownerId===a.id).length,1);
  item.status='secured';
  assert.equal(prepareGroundedPrimary(s,a,1/60,true),false);
 }finally{activateSite(null);}
});


import {firearmIdentity,firearmCustodyIssues} from '../src/breach-firearm-identity.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
test('WH3 stable physical identity and loaded ammunition survive repeated placement and replay',()=>{
 const s=newSession(),a=team(s)[0];
 try{
  const issued=issueStarterWeapon(a.id);a.weapon=issued.weapon;a.weaponConfiguration=issued.weaponConfiguration;
  a.primaryFirearmId='campaign:test:weapon:3';
  const loaded=a.magazine,reserve=a.reserve,magazine=a.insertedMagazineId;
  for(let i=0;i<60&&!hasGroundedPrimary(a);i++)prepareGroundedPrimary(s,a,1/60,true);
  const first=ownGroundedPrimary(s,a);assert.ok(first);
  assert.equal(first.physicalId,a.primaryFirearmId);
  assert.equal(first.loadedRounds,loaded);assert.equal(first.reserveRounds,0);
  assert.equal(a.magazine,0);assert.equal(a.reserve,reserve);assert.equal(a.insertedMagazineId,'');
  assert.deepEqual(firearmCustodyIssues(s),[]);
  const ground=snapshot(s);
  assert.equal(retrieveGroundedPrimary(s,a),true);
  assert.equal(a.magazine,loaded);assert.equal(a.reserve,reserve);assert.equal(a.insertedMagazineId,magazine);
  const held=snapshot(s);
  for(let i=0;i<60&&!hasGroundedPrimary(a);i++)prepareGroundedPrimary(s,a,1/60,true);
  const second=ownGroundedPrimary(s,a);assert.ok(second);
  assert.notEqual(second.id,first.id);assert.equal(second.physicalId,first.physicalId);
  assert.deepEqual(firearmCustodyIssues(s),[]);
  assert.deepEqual(deliberatePrimarySettlement(s,a,new Set([a.id])),
   {disposition:'lost',rounds:0,...(reserve?{carriedRounds:reserve}:{})});
  applyReplayFrame(s,ground);
  assert.equal(a.primaryFirearmId,first.physicalId);assert.equal(a.magazine,0);
  applyReplayFrame(s,held);
  assert.equal(a.magazine,loaded);assert.equal(a.groundedPrimaryId,null);
  assert.deepEqual(firearmCustodyIssues(s),[]);
 }finally{activateSite(null);}
});

import {issuedPrimarySettlement} from '../src/breach-grounded-primary.ts';
test('WH E original serial follows actual recovered teammate rather than stale placement',()=>{
 const original={id:'rook',primaryFirearmId:'issued:1',groundedPrimaryId:7,reserve:12,magazine:0};
 const holder={id:'moss',primaryFirearmId:'issued:1',groundedPrimaryId:null,magazine:5};
 const world={droppedFirearms:[{id:7,ownerId:'rook',physicalId:'issued:1',
  temporaryPlacement:true,status:'retrieved',loadedRounds:8,reserveRounds:0}]};
 assert.deepEqual(issuedPrimarySettlement(world,original,[original,holder],
  'issued:1',new Set(['rook','moss'])),{disposition:'returned',rounds:5,carriedRounds:12});
 assert.deepEqual(issuedPrimarySettlement(world,original,[original,holder],
  'issued:1',new Set(['rook'])),{disposition:'lost',rounds:0,carriedRounds:12});
 assert.equal(issuedPrimarySettlement(world,{...holder,id:'rook'},[holder],
  'issued:1',new Set(['rook'])),null);
 const replacement={...original,primaryFirearmId:'issued:2',groundedPrimaryId:null};
 assert.deepEqual(issuedPrimarySettlement(world,replacement,[replacement,holder],
  'issued:1',new Set(['moss'])),{disposition:'returned',rounds:5});
});

import {releaseCasualtyPrimary,orderKeepsPrimaryGrounded} from '../src/breach-grounded-primary.ts';
test('B: casualty weapon ownership remains independent of the transported body',()=>{
 const s=newSession(),a=team(s)[0];
 try{
  const issued=issueStarterWeapon(a.id);a.weapon=issued.weapon;
  a.weaponConfiguration=setWeaponAttachment(issued.weaponConfiguration,'sling','sling-none');
  a.health=0;const rounds=a.magazine,reserve=a.reserve;
  assert.equal(releaseCasualtyPrimary(s,a),true);
  const item=ownGroundedPrimary(s,a);assert.ok(item?.deliberatePlacement);
  const point={...item.p};a.p={x:a.p.x+50,y:a.p.y};
  assert.deepEqual(item.p,point);assert.equal(item.loadedRounds,rounds);assert.equal(a.reserve,reserve);
  assert.equal(releaseCasualtyPrimary(s,a),false);assert.deepEqual(firearmCustodyIssues(s),[]);
  assert.equal(deliberatePrimarySettlement(s,a,new Set([a.id])).disposition,'lost');
 }finally{activateSite(null);}
});
test('B: adjacent two-handed actions retain placement but movement does not',()=>{
 for(const kind of ['treat','recover-medical','evacuate','tool'])assert.ok(orderKeepsPrimaryGrounded({kind}));
 assert.ok(orderKeepsPrimaryGrounded({kind:'interact',interaction:'restrain-civilian'}));
 assert.equal(orderKeepsPrimaryGrounded({kind:'move'}),false);
});
