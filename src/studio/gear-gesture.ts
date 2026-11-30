import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {OperatorPose} from '../breach-operator-animation-contract.ts';
export type StudioGestureKind='helmet'|'watch'|'gear'|'stretch'|'settle'|'inspect';
export type StudioGesture=Readonly<{kind:StudioGestureKind;weight:number}>;
const smooth=(n:number)=>{const x=Math.max(0,Math.min(1,n));return x*x*(3-2*x);};
export function studioGestureFor(slot:LoadoutSlot|null,component:string,looks:{headwear:string;wrist:string;armorStyle?:string;rigStyle?:string;beltStyle?:string;top?:string},cursor:number):StudioGestureKind|null{
 if(slot==='primary'&&component!=='secondary')return 'inspect';
 if(slot==='head')return ['soviet-steel','pasgt','ach','mich-2001','mich-2002','m1-steel','ddr-m56'].includes(looks.headwear)?'helmet':null;
 if(slot==='hands'&&component==='wrist')return looks.wrist!=='wrist-none'?'watch':null;
 if(slot==='armor')return looks.armorStyle&&looks.armorStyle!=='armor-bare'?'gear':null;
 if(slot==='rig')return looks.rigStyle&&looks.rigStyle!=='no-rig'?'gear':null;
 if(slot==='belt')return looks.beltStyle&&looks.beltStyle!=='no-belt'?'gear':null;
 if(slot==='top')return looks.top&&looks.top!=='base-layer'?'gear':null;
 if(slot===null){const cues:StudioGestureKind[]=looks.wrist!=='wrist-none'?['stretch','settle','watch']:['stretch','settle'];return cues[Math.max(0,Math.floor(cursor))%cues.length];}
 return null;
}
export type StudioGestureFrame=Pick<OperatorPose,'studioGesture'|'retentionTransition'|'coverStanceDrop'>;
export function sampleStudioGesture(kind:StudioGestureKind,elapsed:number,held:boolean):StudioGestureFrame|null{
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=3.2)return null;
 const weight=smooth(elapsed/.85)*smooth((3.2-elapsed)/.9);
 const reach=kind==='helmet'||kind==='watch'||kind==='gear'||kind==='inspect';
 return {studioGesture:{kind,weight},retentionTransition:reach&&held&&weight>0?{mode:'held-one',desired:'held-one',weight}:undefined,coverStanceDrop:kind==='settle'?.42*weight:0};
}
/** Chest-local cosmetic hand targets, consumed by the existing arm solver. */
export function studioGestureHand(kind:StudioGestureKind):readonly [number,number,number]|null{
 return kind==='helmet'?[1,12,-5.7]:kind==='watch'?[9,3,-3.6]:kind==='gear'?[7,-1,-10]:null;
}
