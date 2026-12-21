import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession} from '../src/breach-game.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {ReplaySoundTimeline,replayEventCues} from '../src/breach-replay-audio.ts';

test('replay audio records historical weapon identity and is event-sourced',()=>{
  const s=newSession(0),rec=new MissionRecorder();
  const actor=s.operators.find(a=>a.side==='blue');
  assert.ok(actor);actor.weapon='shotgun';
  rec.capture(s,true);
  s.seconds=.1;s.shots.push({
    id:3,shooterId:actor.id,targetId:null,side:'blue',
    start:{x:10,y:10},end:{x:60,y:20},age:0,
    hit:false,healthBefore:4,healthAfter:4,down:false
  });
  rec.capture(s);
  const index=new ReplaySoundTimeline(rec.ballistics.shots,[]);
  assert.equal(index.events.length,1);
  assert.equal(index.events[0].weapon,'shotgun');
  actor.weapon='smg';
  assert.equal(index.events[0].weapon,'shotgun','future loadout changes cannot rewrite audio');
  assert.equal(index.between(0,.1).length,1);
  assert.equal(index.between(.1,.2).length,0,'same sound never recurs in the next interval');
  assert.deepEqual(index.between(.2,.1),[]);
});

test('sound feed excludes duplicate generic shot events, keeps semantic actions',()=>{
  const index=new ReplaySoundTimeline([],[
    {id:1,t:1,kind:'shot',text:'FIRED',actor:'rook'},
    {id:2,t:1,kind:'door',text:'OPENED',actor:'rook',p:{x:5,y:5}},
    {id:3,t:2,kind:'flash',text:'FLASH',actor:'rook'},
    {id:4,t:2,kind:'wound',text:'HIT',actor:'rook'}
  ]);
  assert.deepEqual(index.events.map(x=>x.kind),['door','flash']);
  assert.equal(index.between(0,2).length,2);
});

test('recorded actions share live cue identities without mistaking throws for detonations',()=>{
 const timeline=new ReplaySoundTimeline([],[
  {id:1,t:1,kind:'door',text:'D1 PRY · FORCED OPEN'},
  {id:2,t:2,kind:'interaction',text:'ROOK MOVED WINDOW',meta:{action:'window-close'}},
  {id:3,t:3,kind:'interaction',text:'ROOK PUSHED DESK',meta:{action:'furniture-push'}},
  {id:4,t:4,kind:'flash',text:'ROOK FLASH OUT'},
  {id:5,t:5,kind:'flash',text:'FLASH DETONATED'},
  {id:6,t:6,kind:'interaction',text:'SMOKE ACTIVE'},
  {id:7,t:7,kind:'impact',text:'FRAG EFFECT'},
  {id:8,t:8,kind:'door',text:'D1 UTILITY COMPLETE'},
  {id:9,t:9,kind:'door',text:'D1 KICK RESISTED'},
  {id:10,t:10,kind:'door',text:'GUARD STRUCK BY DOOR'}
 ]);
 assert.deepEqual(timeline.events.map(e=>replayEventCues(e).map(c=>c.id)),[
  ['doors.pry','doors.forced_open'],['doors.window_close'],['impacts.furniture_push'],
  ['equipment.flash_throw'],['combat.flash'],['combat.smoke_active'],['combat.frag_effect'],
  ['doors.breach_charge'],['doors.kick','doors.kick_resisted'],[]
 ]);
});

test('critical replay events retain exactly committed and disclosed injury, glass and care cues',()=>{
 const timeline=new ReplaySoundTimeline([],[
  {id:1,t:1,kind:'impact',text:'GLASS SHATTERED',p:{x:20,y:30}},
  {id:2,t:2,kind:'down',text:'GUARD DOWN',meta:{audioAction:'collapse',audioDisclosed:false}},
  {id:3,t:3,kind:'down',text:'ROOK DOWN',meta:{audioAction:'collapse',audioDisclosed:true}},
  {id:4,t:4,kind:'down',text:'ROOK CONFIRMED DECEASED'},
  {id:5,t:5,kind:'interaction',text:'ROOK TREATED MOSS',meta:{action:'medical-treatment'}},
  {id:6,t:6,kind:'interaction',text:'CIVILIAN STARTLED',meta:{audioAction:'civilian-startled',audioDisclosed:false}}
 ]);
 assert.deepEqual(timeline.events.map(e=>replayEventCues(e).map(c=>c.id)),[
  ['impacts.glass_break'],['combat.incapacitated','combat.body_fall'],['equipment.bandage']
 ]);
 assert.deepEqual(timeline.events[0].p,{x:20,y:30});
 assert.equal(timeline.between(3,5).length,1);
});
