import {newSession,team} from '../src/breach-game.ts';
import {MissionRecorder,applyReplayFrame} from '../src/breach-replay.ts';
import {ReplayPlaybackController} from '../src/breach-replay-playback-controller.ts';
import {actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
const make=()=>newSession(0,78220,'floor-plan','medium','clear',undefined,{},8);
const original=make(),rec=new MissionRecorder();
for(const a of team(original))a.equipment=initialEquipmentLoadout();
for(const a of original.operators)a.weaponLightOn=false;
original.seenGround=new Set(Array.from({length:702},(_,i)=>i+','+(i%29)));
for(let i=0;i<25;i++){
 original.seconds=1+i*.05;
 if(i>0&&i<16)original.operators[0].p.x+=.5;
 rec.capture(original,true);
}
const s=make(),p=new ReplayPlaybackController();
const median=x=>x.sort((a,b)=>a-b)[Math.floor(x.length/2)];
function run(times,optimized,lighting){
 p.reset();let checksum=0;
 const start=performance.now();
 for(const time of times){
  p.seek(time,rec.duration);
  if(optimized)p.applyRecordedFrame(rec,s);else applyReplayFrame(s,rec.sample(time));
  if(lighting)for(const level of actorLightingLevels(s).values())checksum+=level;
  checksum+=s.coverState[0].x+s.operators[0].p.x+s.seenGround.size;
  checksum+=sessionWorldGeometry(s).revision*0;
 }
 return {ms:performance.now()-start,checksum};
}
for(const [name,times] of [['same',Array(250).fill(1.1)],['moving',Array.from({length:250},(_,i)=>1+(i%70)/60)]]){
 for(const lighting of [false,true]){
  const b=[],a=[];let checksum;
  for(let i=0;i<6;i++){
   const before=run(times,false,lighting),after=run(times,true,lighting);
   if(Math.abs(before.checksum-after.checksum)>1e-6)throw Error('checksum');
   if(i){b.push(before.ms);a.push(after.ms);}checksum=after.checksum;
  }
  console.log(JSON.stringify({name,lighting,n:times.length,baseline:median(b),optimized:median(a),checksum}));
 }
}
console.log({actors:s.operators.length,cover:s.coverState.length,ground:s.seenGround.size});
