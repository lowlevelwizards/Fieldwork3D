import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TacticalFeedback} from '../src/ui/tactical-feedback.ts';

const screen=(x=200,y=180)=>({x,y});
function previewCalls(mode){
 const calls=[];
 const canvas=new Proxy({},{
  get:(_target,key)=>{
   if(key==='measureText')return (text)=>({width:text.length*6});
   return (...args)=>{calls.push({method:key,args});};
  },
  set:()=>true
 });
 const feedback=new TacticalFeedback();
 feedback.draw(canvas,x=>x,0,{origin:screen(),direction:screen(300,220),mode});
 return calls;
}
test('all precommit intents render a legible label',()=>{
 for(const [mode,label] of Object.entries({
  look:'LOOK · BRIEF',watch:'WATCH · PERSISTENT',
  flash:'FLASH · TARGET',smoke:'SMOKE · TARGET',frag:'FRAG · TARGET',
  suppress:'SUPPRESS · AREA',drag:'DRAG · DESTINATION',
  carry:'CARRY · DESTINATION'
 })){
  const calls=previewCalls(mode);
  assert.ok(calls.some(c=>c.method==='fillText'&&c.args[0]===label),
   'missing intent label for '+mode);
  assert.ok(calls.some(c=>c.method==='stroke'),'missing guide for '+mode);
 }
});
test('WATCH shows a point target; flash and suppress have distinct areas',()=>{
 const watch=previewCalls('watch');
 assert.ok(watch.some(c=>c.method==='arc'&&c.args[2]===10));
 const flash=previewCalls('flash');
 assert.ok(flash.some(c=>c.method==='arc'&&c.args[2]===26));
 const suppress=previewCalls('suppress');
 assert.ok(suppress.some(c=>c.method==='arc'&&c.args[2]===22));
});
test('mobile drag targets retain gesture, command and preview separation',()=>{
 const main=readFileSync(new URL('../src/breach-main.ts',import.meta.url),'utf8');
 const gestures=readFileSync(new URL('../src/breach-canvas-gesture-controller.ts',import.meta.url),'utf8');
 const pointer=readFileSync(new URL('../src/breach-pointer-command-controller.ts',import.meta.url),'utf8');
 const feedback=readFileSync(new URL('../src/ui/breach-tactical-frame-feedback-controller.ts',import.meta.url),'utf8');
 assert.match(gestures,/p\.mode='targetPreview'/);
 assert.match(gestures,/if\(p\.mode==='targetPreview'\)return/);
 assert.match(pointer,/p\.mode==='targetPreview'\|\|p\.mode==='undecided'/);
 assert.match(pointer,/port\.useSelectedGround\(pt\)/);
 assert.match(gestures,/if\(activePointers\.size>=2\)/);
 assert.match(gestures,/pointer\.mode='cameraMulti'/);
 assert.match(pointer,/p\.mode==='cameraMulti'/);
 assert.match(feedback,/const preview:TacticalOrderPreview\|undefined=/);
 assert.match(main,/dispatchTacticalPointerRelease\(/);
});

test('previews obey the owning Session bounds, not the legacy 640 × 740 board',async()=>{
 const {insideTacticalBounds}=await import('../src/ui/aim-target.ts');
 const {sessionWorldGeometry}=await import('../src/breach-world-context.ts');
 const {newSession}=await import('../src/breach-game.ts');
 const feedback=readFileSync(new URL('../src/ui/breach-tactical-frame-feedback-controller.ts',import.meta.url),'utf8');
 assert.match(feedback,/insideTacticalBounds\(cursor,sessionWorldGeometry\(state\)\.bounds\)/);
 assert.doesNotMatch(feedback,/cursor\.x<=W|cursor\.y<=H/);
 const {generateSite}=await import('../src/breach-site.ts');
 const base=generateSite(17,'small');
 const site={...base,bounds:{minX:-250,minY:-140,maxX:1100,maxY:920}};
 const session=newSession(0,17,'full-view','small',undefined,site);
 const bounds=sessionWorldGeometry(session).bounds;
 assert.deepEqual(bounds,site.bounds);
 for(const mode of ['look','watch','flash','smoke','frag','suppress','drag','carry']){
  for(const point of [{x:1000,y:900},{x:-240,y:-120},{x:1100,y:920},{x:-250,y:-140}]){
   assert.equal(insideTacticalBounds(point,bounds),true,mode+' '+JSON.stringify(point));
  }
 }
 for(const point of [{x:-251,y:0},{x:1101,y:0},{x:0,y:921},{x:NaN,y:0},{x:0,y:Infinity}]){
  assert.equal(insideTacticalBounds(point,bounds),false);
 }
});
test('acknowledgment survives one slow frame, then expires and never resurrects stale cues',()=>{
 let clock=1000;const feedback=new TacticalFeedback(()=>clock),calls=[];
 const canvas=new Proxy({},{
  get:(_target,key)=>key==='measureText'?text=>({width:text.length*6}):
    (...args)=>calls.push({method:key,args}),
  set:()=>true
 });
 feedback.emit('command',screen(),'LOOK QUEUED');
 clock=1550;feedback.draw(canvas,x=>x,clock);
 assert.ok(calls.some(c=>c.method==='fillText'&&c.args[0]==='LOOK QUEUED'));
 assert.ok(calls.some(c=>c.method==='fillRect'),'label has contrast backing');
 calls.length=0;clock=1911;feedback.draw(canvas,x=>x,clock);
 assert.equal(calls.length,0,'visible lifetime is bounded');
 feedback.emit('error',screen(),'BLOCKED');
 clock+=1801;feedback.draw(canvas,x=>x,clock);
 assert.equal(calls.length,0,'suspended stale pulse is discarded');
 feedback.emit('select',screen());
 feedback.clear();feedback.draw(canvas,x=>x,clock);
 assert.equal(calls.length,0,'clear discards transient feedback');
});
test('reduced motion keeps route, ring and warning brackets spatially static',()=>{
 let clock=1000;const feedback=new TacticalFeedback(()=>clock),calls=[];
 const canvas=new Proxy({},{
  get:(_target,key)=>key==='measureText'?text=>({width:text.length*6}):
    (...args)=>calls.push({method:key,args}),
  set:()=>true
 });
 feedback.emit('route',screen(300,220),undefined,screen());
 feedback.emit('error',screen(),'BLOCKED');
 feedback.draw(canvas,x=>x,clock,undefined,true);
 const shapes=calls.filter(c=>['arc','moveTo','lineTo','fillText'].includes(c.method));
 calls.length=0;clock+=100;feedback.draw(canvas,x=>x,clock,undefined,true);
 assert.deepEqual(calls.filter(c=>['arc','moveTo','lineTo','fillText'].includes(c.method)),shapes);
});
test('labels stay within narrow viewport and invalid projections do not consume first visible frame',()=>{
 let clock=1000;const feedback=new TacticalFeedback(()=>clock),calls=[];
 const canvas=new Proxy({},{
  get:(_target,key)=>key==='measureText'?text=>({width:text.length*6}):
    (...args)=>calls.push({method:key,args}),
  set:()=>true
 });
 feedback.emit('command',screen(2,3),'QUEUED');
 feedback.draw(canvas,()=>({x:NaN,y:NaN}),clock,undefined,false,{width:320,height:568});
 assert.equal(calls.length,0);
 clock=1500;feedback.draw(canvas,x=>x,clock,undefined,false,{width:320,height:568});
 const rect=calls.find(c=>c.method==='fillRect').args;
 assert.ok(rect[0]>=4&&rect[1]>=4&&rect[0]+rect[2]<=316&&rect[1]+rect[3]<=564);
 assert.ok(calls.some(c=>c.method==='fillText'&&c.args[0]==='QUEUED'));
});


