/** HA8 — deterministic idle personality, using the existing presentation
 * clock and stable actor appearance seed. No autonomous gaze, movement,
 * stance command, hand ownership, or accumulating renderer state. */
import type {IdleLifeState} from './breach-idle-life.ts';
export type IdleStyle='neutral'|'relaxed'|'attentive'|'tense'|'recovering'|'injured'|'resting'|'uneasy'|'supported'|'low-rest';
export type AuthoredIdleState=IdleLifeState&Readonly<{
 tension?:number;injury?:number;recovery?:number;blocked?:boolean;
 turning?:number;grounded?:boolean;exclusiveAction?:boolean;
}>;
export type IdleExpression=Readonly<{
 breathe:number;glance:number;sway:number;weight:number;headDip:number;
 supportWeight:number;style:IdleStyle;
}>;
const unit=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):0;
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const hash=(seed:number,ordinal:number,salt:number)=>{
 let n=(seed^Math.imul(ordinal+1,0x9e3779b1)^salt)>>>0;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
};
const styles={
 neutral:{breath:.115,period:4.6,glance:.055,sway:.012,dip:0,support:.14},
 relaxed:{breath:.145,period:5.2,glance:.072,sway:.019,dip:.008,support:.22},
 resting:{breath:.135,period:5.6,glance:.035,sway:.019,dip:.035,support:.22},
 uneasy:{breath:.10,period:3.7,glance:.071,sway:.012,dip:.006,support:.10},
 supported:{breath:.11,period:5.1,glance:.031,sway:.006,dip:.023,support:0},
 'low-rest':{breath:.11,period:5.4,glance:.032,sway:.006,dip:.05,support:0},
 attentive:{breath:.080,period:4.0,glance:.035,sway:.006,dip:0,support:.08},
 tense:{breath:.075,period:3.0,glance:.021,sway:.004,dip:0,support:.06},
 recovering:{breath:.155,period:3.5,glance:.025,sway:.009,dip:.025,support:.12},
 injured:{breath:.095,period:3.8,glance:.022,sway:.008,dip:.035,support:.08}
} satisfies Record<IdleStyle,Record<string,number>>;
export function idleStyle(p:AuthoredIdleState):IdleStyle{
 if((p.injury??0)>0)return 'injured';
 if((p.recovery??0)>.2)return 'recovering';
 if((p.tension??0)>.65||p.blocked)return 'tense';
 if(p.precontact==='watch'||p.precontact==='observe'||p.precontact==='inspect')return 'attentive';
 if(p.precontact==='resting'||p.precontact==='uneasy'||p.precontact==='supported'||p.precontact==='low-rest')return p.precontact;
 if(p.precontact==='relaxed'||p.precontact==='conversation')return 'relaxed';
 return 'neutral';
}
/** Sparse seeded looks with a dwell, return, and long quiet interval.
 * Every window starts/ends at zero, so seeking or crossing a window
 * boundary is independent of evaluation order. */
function glanceAt(t:number,seed:number){
 const window=7.5,offset=hash(seed,0,11)*window;
 const u=t+offset,n=Math.floor(u/window),age=u-n*window;
 const begin=.6+hash(seed,n,19)*2.7;
 const duration=1.1+hash(seed,n,23)*1.2;
 const q=(age-begin)/duration;
 if(q<=0||q>=1)return 0;
 const envelope=smooth(q/.25)*(1-smooth((q-.68)/.32));
 return (hash(seed,n,29)*2-1)*envelope;
}
export function authoredIdleAt(seconds:number,seed:number,p:AuthoredIdleState):IdleExpression{
 const style=idleStyle(p),s=styles[style];
 const suppressed=p.aiming||p.firing||p.reloading||p.down||p.surrender||
  p.interacting||p.exclusiveAction||!Number.isFinite(p.speed);
 const weight=suppressed?0:(1-smooth(Math.max(0,p.speed)/7))*
  (1-smooth(Math.abs(p.turning??0)/1.5));
 if(weight===0)return {breathe:0,glance:0,sway:0,weight:0,headDip:0,supportWeight:0,style};
 const t=Math.max(0,Number.isFinite(seconds)?seconds:0);
 const phase=hash(seed,0,31)*Math.PI*2;
 const period=s.period*(.9+.2*hash(seed,0,37));
 // Slightly unequal inhale/exhale, with no random walk or abrupt resets.
 const q=(t/period+phase/(2*Math.PI))%1;
 const breath=q<.38?smooth(q/.38):1-smooth((q-.38)/.62);
 const drift=Math.sin(t*.29+phase)*.65+Math.sin(t*.13+phase*.7)*.35;
 const observe=p.precontact==='observe'?.026:0;
 return {breathe:(breath-.5)*2*s.breath*weight,
  glance:glanceAt(t,seed)*s.glance*weight,
  sway:drift*s.sway*weight,weight,
  headDip:(s.dip+observe)*weight,
  supportWeight:p.grounded?s.support*(.65+.35*drift)*weight:0,style};
}

/** Distinct standing silhouettes; no seat or surface without a live contact.
 * Blend the body expression before IK so hands and firearm keep their owner. */
export function idleStanceShape(style:IdleLifeState['precontact'],weight:number,seed:number){
 const w=unit(weight),side=(seed>>>0)%2?1:-1;
 return {lean:(style==='resting'?-.09:style==='uneasy'?-.045:style==='relaxed'?.035:0)*w,
  roll:(style==='resting'?.045:style==='relaxed'?.027:0)*side*w,
  compression:(style==='resting'?.45:style==='uneasy'?.25:0)*w};
}
