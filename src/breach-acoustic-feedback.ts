/** Shared map/projected tactical feedback. No scene resources or sim writes. */
import type {Pt} from './breach-core.ts';
import type {Session} from './breach-game.ts';
import {liveVisibility,unobstructed} from './breach-visual-acquisition.ts';
import {acousticCues,type AcousticCue} from './breach-acoustic-visual.ts';
const KEY='fieldwork.visualSound.v1';
let enabled=true;
try{if(typeof localStorage!=='undefined')enabled=localStorage.getItem(KEY)!=='off';}catch{}
export function setVisualSoundEnabled(value:boolean){
 enabled=value;
 try{if(typeof localStorage!=='undefined')localStorage.setItem(KEY,value?'on':'off');}catch{}
}
export function bindVisualSoundSetting(button:HTMLButtonElement|null){
 if(!button)return;
 const sync=()=>{button.textContent=enabled?'VISUAL SOUND ON':'VISUAL SOUND OFF';
  button.setAttribute('aria-pressed',String(enabled));};
 button.addEventListener('click',()=>{setVisualSoundEnabled(!enabled);sync();});
 sync();
}
export function acousticArc(c:AcousticCue,visible:(p:Pt)=>boolean,
 clear:(a:Pt,b:Pt)=>boolean):[Pt,Pt][]{
 const directional=c.heading!==undefined;
 const count=directional?6:12,start=directional?c.heading!-.72:0;
 const span=directional?1.44:Math.PI*2;
 const points=Array.from({length:count+1},(_,i)=>{
  const angle=start+i*span/count;
  return {x:c.p.x+Math.cos(angle)*c.radius,y:c.p.y+Math.sin(angle)*c.radius};
 });
 const valid=points.map(p=>visible(p)&&clear(c.p,p));
 const result:[Pt,Pt][]=[];
 for(let i=0;i<count;i++){
  if(valid[i]&&valid[i+1]&&clear(points[i],points[i+1]))
   result.push([points[i],points[i+1]]);
 }
 return result;
}
export function drawAcousticFeedback(draw:CanvasRenderingContext2D,s:Session,
 project:(p:Pt)=>Pt,personal:boolean,width=1.3):void{
 if(!enabled||personal||s.phase==='planning'||(!s.noise?.length&&!s.speechVisuals?.length))return;
 const cues=acousticCues(s.speechVisuals?.length?[...s.noise,...s.speechVisuals]:s.noise,s.seconds);
 if(!cues.length)return;
 const visible=(p:Pt)=>liveVisibility(s,p);
 const clear=(a:Pt,b:Pt)=>unobstructed(a,b,s,false);
 draw.save();draw.lineCap='round';draw.lineWidth=width;
 for(const cue of cues){
  if(!cue.friendly&&!visible(cue.p))continue;
  draw.strokeStyle=cue.color;draw.globalAlpha=cue.alpha;draw.beginPath();
  for(const [a,b] of acousticArc(cue,visible,clear)){
   const start=project(a),end=project(b);
   if(![start.x,start.y,end.x,end.y].every(Number.isFinite))continue;
   draw.moveTo(start.x,start.y);draw.lineTo(end.x,end.y);
  }
  draw.stroke();
 }
 draw.restore();
}
