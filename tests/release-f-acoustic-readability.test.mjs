import test from 'node:test';
import assert from 'node:assert/strict';
import {acousticCues,activeAcousticHistory,disclosedAcousticHistory,validAcousticHistory,ACOUSTIC_CUE_LIMIT} from '../src/breach-acoustic-visual.ts';
import {acousticArc,bindVisualSoundSetting,setVisualSoundEnabled,drawAcousticFeedback} from '../src/breach-acoustic-feedback.ts';
import {newSession} from '../src/breach-game.ts';
import {recordSpokenVisual} from '../src/breach-speech-visual.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
const e=(kind='door',extra={})=>({id:1,kind,p:{x:0,y:0},time:1,radius:100,visual:{friendly:true},...extra});
test('undisclosed, future, expired and malformed acoustic events fail closed',()=>{
 const events=[e('gunshot',{visual:undefined}),e('gunshot',{time:2}),e('door',{time:0}),e('door',{p:null}),e('door',{radius:NaN}),e()];
 assert.equal(acousticCues(events,1.2).length,1);
 assert.equal(activeAcousticHistory(events,1.2).length,1);
 assert.equal(validAcousticHistory([events[0]],1.2),false);
 assert.equal(validAcousticHistory([e()],1.2),true);
 assert.equal(validAcousticHistory(undefined,0),true);
 assert.equal(validAcousticHistory({},0),false);
});
test('quiet, walk, run, gunfire and directional speech have different presentation without changing acoustic radius',()=>{
 const cues=['crouch','walk','run'].map(movement=>acousticCues([e('footstep',{visual:{friendly:true,movement}})],1.2)[0]);
 assert.ok(cues[0].radius<cues[1].radius&&cues[1].radius<cues[2].radius);
 const warning=acousticCues([e('warning',{visual:{friendly:true,heading:1.4}})],1.2)[0];
 assert.equal(warning.heading,1.4);
 assert.equal(acousticCues([e('gunshot')],1.2)[0].heading,undefined);
 assert.ok(acousticCues([e()],1.1)[0].alpha>acousticCues([e()],1.3)[0].alpha);
});
test('burst coalescing, bounded priority and geometry clipping',()=>{
 const many=Array.from({length:22},(_,i)=>e('footstep',{id:i,p:{x:i*12,y:0}}));
 many.push(e('gunshot',{p:{x:0,y:0}}),e('gunshot',{p:{x:1,y:0}}));
 const cues=acousticCues(many,1.2);
 assert.equal(cues.length,ACOUSTIC_CUE_LIMIT);
 assert.equal(cues.filter(c=>c.kind==='gunshot').length,1);
 const full=acousticArc(cues[0],()=>true,()=>true);
 const clipped=acousticArc(cues[0],p=>p.x<=0,(a,b)=>a.x<=0&&b.x<=0);
 assert.equal(full.length,12);assert.ok(clipped.length>0&&clipped.length<12);
 assert.ok(clipped.every(([a,b])=>a.x<=0&&b.x<=0));
 assert.equal(acousticArc(cues[0],()=>true,()=>false).length,0);
 const speech=acousticCues([e('speech',{visual:{friendly:true,heading:0}})],1.2)[0];
 const forward=acousticArc(speech,()=>true,()=>true);
 assert.equal(forward.length,6);assert.ok(forward.every(([a,b])=>a.x>0&&b.x>0));
});
test('completed speech is presentation-only and hidden replies are not recorded',()=>{
 const s=newSession(0);s.seconds=1;s.phase='running';
 const friendly=s.operators.find(a=>a.side==='blue'),enemy=s.operators.find(a=>a.side==='red');
 assert.ok(friendly&&enemy);enemy.p={x:-10000,y:-10000};
 const count=s.noise.length;
 recordSpokenVisual(s,friendly);recordSpokenVisual(s,enemy);
 assert.equal(s.noise.length,count);assert.equal(s.speechVisuals.length,1);
 assert.equal(s.speechVisuals[0].visual.heading,friendly.heading);
 for(let i=0;i<20;i++)recordSpokenVisual(s,friendly);
 assert.equal(s.speechVisuals.length,10);
});
test('historical cues are detached, bounded, safe across seek and compatible with legacy film',()=>{
 const s=newSession(0);s.seconds=1.2;s.phase='running';
 s.noise=[e(),e('gunshot',{visual:undefined})];
 const frame=snapshot(s);assert.equal(frame.acousticCues.length,1);
 s.noise[0].p.x=999;assert.equal(frame.acousticCues[0].p.x,0);
 const restored=newSession(0);applyReplayFrame(restored,frame);
 assert.equal(restored.noise.length,1);assert.equal(restored.noise[0].p.x,0);
 restored.noise[0].p.x=7;assert.equal(frame.acousticCues[0].p.x,0);
 const old={...frame};delete old.acousticCues;applyReplayFrame(restored,old);
 assert.deepEqual(restored.noise,[]);assert.deepEqual(restored.speechVisuals,[]);
 assert.equal(disclosedAcousticHistory(Array.from({length:40},()=>e()),1.2).length,32);
});
test('personal playback and visual preference gate painting before geometry queries',()=>{
 class Button extends EventTarget{setAttribute(k,v){this[k]=v;}}
 const button=new Button();setVisualSoundEnabled(true);bindVisualSoundSetting(button);
 assert.equal(button['aria-pressed'],'true');
 const inaccessible=new Proxy({}, {get(){throw Error('must not draw');}});
 drawAcousticFeedback(inaccessible,{phase:'running',noise:[e()]},p=>p,true);
 button.dispatchEvent(new Event('click'));assert.equal(button['aria-pressed'],'false');
 drawAcousticFeedback(inaccessible,{phase:'running',noise:[e()]},p=>p,false);
 setVisualSoundEnabled(true);
});
