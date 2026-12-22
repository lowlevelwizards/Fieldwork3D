import {paintUtilityAreaPreview} from './utility-area-preview.ts';
/** Transient screen-projected responses for user-authored tactical orders.
 * Effects never inspect enemy/hidden world state; callers pass only approved points. */
export type FeedbackPoint={x:number;y:number};
export type FeedbackKind='select'|'node'|'route'|'armed'|'command'|'error'|'cancel';
/** A prospective command, never confirmed until its game rule validates on release. */
export type TacticalPreviewMode='look'|'watch'|'flash'|'smoke'|'frag'|'suppress'|'drag'|'carry';
export type TacticalOrderPreview={origin:FeedbackPoint;direction:FeedbackPoint;mode:TacticalPreviewMode;utilityArea?:readonly FeedbackPoint[]};
type Effect={kind:FeedbackKind;point:FeedbackPoint;from?:FeedbackPoint;
  text?:string;born:number;duration:number;firstDraw?:number};
export class TacticalFeedback{
  private events:Effect[]=[];
  private readonly clock:()=>number;
  constructor(clock:()=>number=()=>performance.now()){this.clock=clock;}
  emit(kind:FeedbackKind,point:FeedbackPoint,text?:string,from?:FeedbackPoint){
    this.events.push({kind,point:{...point},from:from?{...from}:undefined,
      text,born:this.clock(),duration:kind==='route'?490:
        kind==='error'?830:kind==='armed'?460:kind==='cancel'?240:360});
    if(this.events.length>20)this.events.splice(0,this.events.length-20);
  }
  clear(){this.events.length=0}
  draw(g:CanvasRenderingContext2D,project:(p:FeedbackPoint)=>FeedbackPoint,
    now:number,preview?:TacticalOrderPreview,reducedMotion=false,
    viewport?:Readonly<{width:number;height:number}>){
    const labelAt=(label:string,x:number,y:number,color:string,padding:number)=>{
      const half=g.measureText(label).width/2+padding;
      if(viewport){
        if(half*2+8>viewport.width||viewport.height<26)return;
        x=Math.max(half+4,Math.min(viewport.width-half-4,x));
        y=Math.max(13,Math.min(viewport.height-13,y));
      }
      g.fillStyle='#1c2d29';g.fillRect(x-half,y-9,half*2,18);
      g.fillStyle=color;g.fillText(label,x,y);
    };
    // Start the visible pulse on its first render, but discard stale events
    // after suspension. Compact in place instead of allocating a new array
    // on every frame, including idle frames.
    let retained=0;
    for(const e of this.events){
      if(now-e.born>=1800)continue;
      const first=e.firstDraw??now;
      if(now-first>=e.duration)continue;
      this.events[retained++]=e;
      const t=Math.min(1,Math.max(0,(now-first)/e.duration));
      const motionT=reducedMotion?0.45:t;
      const p=project(e.point);
      if(!Number.isFinite(p.x+p.y))continue;
      e.firstDraw=first;
      const fade=reducedMotion?Math.min(1,(1-t)*2):Math.pow(1-t,1.4);
      g.save();g.globalAlpha=fade;
      const color=e.kind==='error'?'#d79380':
        e.kind==='cancel'?'#9caf9f':e.kind==='armed'?'#ebc48a':'#d7d0a3';
      g.strokeStyle=color;g.fillStyle=color;
      g.lineWidth=e.kind==='select'?2.3:1.8;
      if(e.kind==='route'&&e.from){
        const a=project(e.from),q=p;
        if(Number.isFinite(a.x+a.y)){
        g.setLineDash([5,5]);g.lineDashOffset=reducedMotion?0:-45*t;
        g.beginPath();g.moveTo(a.x,a.y);
        const reveal=reducedMotion?1:Math.min(1,.3+t*2.4);
        g.lineTo(a.x+(q.x-a.x)*reveal,
          a.y+(q.y-a.y)*reveal);g.stroke();
        }
      }
      g.setLineDash([]);
      g.beginPath();
      g.arc(p.x,p.y,(e.kind==='armed'?12:8)+(reducedMotion?0:24*motionT),
        0,Math.PI*2);g.stroke();
      g.beginPath();g.arc(p.x,p.y,reducedMotion?4:3+3*(1-motionT),0,Math.PI*2);g.fill();
      if(e.kind==='error'){
        // Only the attempted position is known. Never infer unseen blockers.
        const r=12+(reducedMotion?0:5*t);g.lineWidth=2.2;g.beginPath();
        g.moveTo(p.x-r,p.y-r+6);g.lineTo(p.x-r,p.y-r);g.lineTo(p.x-r+6,p.y-r);
        g.moveTo(p.x+r-6,p.y-r);g.lineTo(p.x+r,p.y-r);g.lineTo(p.x+r,p.y-r+6);
        g.moveTo(p.x-r,p.y+r-6);g.lineTo(p.x-r,p.y+r);g.lineTo(p.x-r+6,p.y+r);
        g.moveTo(p.x+r-6,p.y+r);g.lineTo(p.x+r,p.y+r);g.lineTo(p.x+r,p.y+r-6);
        g.stroke();
      }
      if(e.text&&t<.72){
        g.font='600 11px "Work Sans",sans-serif';
        g.textAlign='center';g.textBaseline='middle';
        const label=e.text.toUpperCase(),y=p.y-26-(reducedMotion?0:6*t);
        labelAt(label,p.x,y,color,6);
      }
      g.restore();
    }
    this.events.length=retained;
    if(preview){
      const p=project(preview.origin),q=project(preview.direction);
      if(!Number.isFinite(p.x+p.y+q.x+q.y))return;
      const angle=Math.atan2(q.y-p.y,q.x-p.x);
      const separation=Math.hypot(q.x-p.x,q.y-p.y);
      const radius=Math.min(68,Math.max(22,separation));
      const isAim=preview.mode==='look'||preview.mode==='watch';
      const isArea=['flash','smoke','frag','suppress'].includes(preview.mode);
      const lineColor=preview.mode==='flash'?'#ebc17c':
        preview.mode==='smoke'?'#b6cfcb':preview.mode==='frag'?'#df9e84':preview.mode==='suppress'?'#dfaa87':'#d7d5aa';
      const captions:Record<TacticalPreviewMode,string>={
        look:'LOOK · BRIEF',watch:'WATCH · PERSISTENT',
        flash:'FLASH · TARGET',smoke:'SMOKE · TARGET',frag:'FRAG · TARGET',
        suppress:'SUPPRESS · AREA',drag:'DRAG · DESTINATION',
        carry:'CARRY · DESTINATION'
      };
      g.save();
      g.strokeStyle=lineColor;g.fillStyle=lineColor;g.lineWidth=1.8;
      g.globalAlpha=.82;g.setLineDash([5,5]);g.beginPath();
      g.moveTo(p.x,p.y);
      if(isAim){
        g.lineTo(p.x+Math.cos(angle)*radius,p.y+Math.sin(angle)*radius);
      }else g.lineTo(q.x,q.y);
      g.stroke();g.setLineDash([]);
      if(isAim){
        // LOOK shows a facing arrow; WATCH also shows its tracked location.
        const tip={x:p.x+Math.cos(angle)*radius,y:p.y+Math.sin(angle)*radius};
        g.beginPath();g.moveTo(tip.x,tip.y);
        g.lineTo(tip.x-Math.cos(angle-.48)*10,tip.y-Math.sin(angle-.48)*10);
        g.moveTo(tip.x,tip.y);
        g.lineTo(tip.x-Math.cos(angle+.48)*10,tip.y-Math.sin(angle+.48)*10);
        g.stroke();
        if(preview.mode==='watch'){
          g.beginPath();g.arc(q.x,q.y,10,0,Math.PI*2);g.stroke();
          g.beginPath();g.arc(q.x,q.y,3,0,Math.PI*2);g.fill();
        }
      }else{
        // A prospective destination, not a guarantee that a throw or shot is valid.
        const areaRadius=preview.mode==='flash'||preview.mode==='smoke'||preview.mode==='frag'?26:preview.mode==='suppress'?22:11;
        const item=preview.mode==='flash'?'flashbang':preview.mode==='frag'||preview.mode==='smoke'?preview.mode:null;
        if(preview.utilityArea?.length&&item){
          paintUtilityAreaPreview(g,preview.utilityArea,project,item);
          g.globalAlpha=.9;g.beginPath();g.arc(q.x,q.y,5,0,Math.PI*2);g.stroke();
        }else{
          g.globalAlpha=.67;g.beginPath();
          g.arc(q.x,q.y,areaRadius,0,Math.PI*2);g.stroke();
        }
        if(isArea){
          if(!preview.utilityArea?.length||!item){
            g.globalAlpha=.14;g.beginPath();
            g.arc(q.x,q.y,areaRadius,0,Math.PI*2);g.fill();
          }
        }else{
          g.globalAlpha=.8;g.beginPath();
          g.moveTo(q.x-7,q.y);g.lineTo(q.x+7,q.y);
          g.moveTo(q.x,q.y-7);g.lineTo(q.x,q.y+7);g.stroke();
        }
      }
      // Label is offset so the touch itself does not cover the instruction.
      const label=captions[preview.mode];
      g.globalAlpha=.94;g.font='700 10px "Work Sans",sans-serif';
      g.textAlign='center';g.textBaseline='middle';
      const labelX=isAim?p.x+Math.cos(angle)*radius:q.x;
      const labelY=(isAim?p.y+Math.sin(angle)*radius:q.y)-34;
      labelAt(label,labelX,labelY,lineColor,7);
      g.restore();
    }
  }
}
