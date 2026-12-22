import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,enemies,toggling,stepSession} from '../src/breach-game.ts';
import {generateSite} from '../src/breach-site.ts';
import {utilityAreaPreview,paintUtilityAreaPreview} from '../src/ui/utility-area-preview.ts';
import {fragGameInjury,flashGameEffect,utilityGameRadius} from '../src/breach-utility-game-effects.ts';
import {SMOKE_GAME_RADIUS} from '../src/breach-utility-smoke.ts';
import {TacticalFeedback} from '../src/ui/tactical-feedback.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
const near=(a,b)=>Math.abs(a-b)<1e-6;
const make=()=>newSession(0,29,'true-blind','small','clear',generateSite(29,'small',undefined,{mission:'clear'},{archetype:'house'}));
const canvas=()=>{const calls=[];const ctx=new Proxy({globalAlpha:1},{
 get:(target,key)=>key in target?target[key]:key==='measureText'?t=>({width:t.length*6}):(...args)=>calls.push({key,args}),
 set:(target,key,val)=>{target[key]=val;return true;}
 });return {ctx,calls};};
test('all utility areas use world-space game radius and known wall clipping never exposes unknown geometry',()=>{
 const s=make(),world=sessionWorldGeometry(s);
 const wall=world.walls.find(w=>Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)>30);
 const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y,len=Math.hypot(dx,dy);
 const p={x:(wall.a.x+wall.b.x)/2-dy/len*25,y:(wall.a.y+wall.b.y)/2+dx/len*25};
 s.intel.walls.clear();s.intel.doors.clear();
 const before=JSON.stringify([...s.intel.walls]);
 for(const item of ['flashbang','smoke','frag']){
  const area=utilityAreaPreview(s,p,item);
  assert.equal(area.length,64);
  assert.ok(area.every(q=>near(Math.hypot(q.x-p.x,q.y-p.y),utilityGameRadius(item))));
 }
 assert.equal(before,JSON.stringify([...s.intel.walls]));
 const hidden=utilityAreaPreview(s,p,'flashbang');
 s.intel.walls.add(world.walls.indexOf(wall));
 const known=utilityAreaPreview(s,p,'flashbang');
 assert.ok(known.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<utilityGameRadius('flashbang')-10));
 assert.notDeepEqual(known,hidden);
 // Smoke remains the game's actual circular region.
 assert.ok(utilityAreaPreview(s,p,'smoke').every(q=>near(Math.hypot(q.x-p.x,q.y-p.y),SMOKE_GAME_RADIUS)));
});
test('held placement and queued overlay project the same shape rather than fixed screen pixels',()=>{
 const s=make();s.intel.walls.clear();
 const center={x:120,y:120},area=utilityAreaPreview(s,center,'smoke'),{ctx,calls}=canvas();
 const project=p=>({x:p.x*2,y:p.y*.7});
 paintUtilityAreaPreview(ctx,area,project,'smoke');
 const outline=calls.filter(c=>c.key==='moveTo'||c.key==='lineTo').map(c=>c.args);
 assert.equal(outline.length,64);
 assert.ok(outline.some(([x])=>near(x,(center.x+SMOKE_GAME_RADIUS)*2)));
 calls.length=0;
 new TacticalFeedback().draw(ctx,project,0,{origin:{x:90,y:90},direction:center,mode:'smoke',utilityArea:area});
 assert.ok(calls.filter(c=>c.key==='lineTo').length>=64);
 assert.ok(!calls.some(c=>c.key==='arc'&&c.args[2]===26),'no obsolete fixed screen area');
});
test('game profiles grade effect by relative position and preserve existing outside-area rule',()=>{
 const r=utilityGameRadius('flashbang');
 assert.ok(flashGameEffect(0).duration>flashGameEffect(r*.75).duration);
 assert.ok(flashGameEffect(0).suppression>flashGameEffect(r*.75).suppression);
 assert.equal(flashGameEffect(r+1),null);
 const f=utilityGameRadius('frag');assert.equal(fragGameInjury(0),3);
 assert.equal(fragGameInjury(f*.45),2);assert.equal(fragGameInjury(f*.9),1);
 assert.equal(fragGameInjury(f+1),0);
});
function exercise(item){
 const s=make(),bounds=s.site.bounds,p={x:bounds.minX+35,y:bounds.maxY-40};
 const blue=team(s);assert.ok(blue.length>=4);
 const radius=utilityGameRadius(item);
 for(let i=0;i<blue.length;i++){
  const a=blue[i];a.p={x:p.x+radius*[.12,.44,.85,1.2][i],y:p.y};a.priorP={...a.p};
  a.plan=[];a.health=4;a.injuryStage=0;a.suppression=0;a.flashUntil=-100;
 }
 for(const foe of enemies(s)){foe.p={x:bounds.maxX-20,y:bounds.minY+20};foe.priorP={...foe.p};}
 toggling(s);
 s.grenades.push({id:s.nextEffectId++,p:{...p},from:{...p},to:{...p},age:1,fuse:1,utilityItem:item,ownerId:blue[3].id,ownerSide:'blue'});
 stepSession(s,1/60);return {s,blue};
}
test('actual session detonation applies graded game state to friendlies and restores it in replay',()=>{
 const {s,blue}=exercise('flashbang');
 assert.ok(blue[0].flashUntil>blue[1].flashUntil&&blue[1].flashUntil>blue[2].flashUntil);
 assert.ok(blue[0].suppression>blue[2].suppression);
 assert.ok(blue[3].flashUntil<s.seconds);
 const {s:frag,blue:actors}=exercise('frag');
 assert.deepEqual(actors.map(a=>a.injuryStage),[3,2,1,0]);
 assert.ok(actors[0].health===0&&actors[0].downedAt!=null);
 assert.equal(actors[0].medical.wounds[0].severity,2);
 assert.equal(actors[2].medical.wounds[0].severity,1);
 assert.equal(actors[3].medical.wounds.length,0);
 const frame=snapshot(frag);applyReplayFrame(frag,frame);
 assert.deepEqual(team(frag).map(a=>a.injuryStage),[3,2,1,0]);
});
