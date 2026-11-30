import type {LoadoutSlot} from '../equipment-loadouts.ts';
import type {OperatorPose} from '../breach-operator-animation-contract.ts';
export type StudioGestureKind='helmet'|'watch'|'gear'|'stretch'|'settle';
export type StudioGesture=Readonly<{kind:StudioGestureKind;weight:number}>;
const smooth=(n:number)=>{const x=Math.max(0,Math.min(1,n));return x*x*(3-2*x);};
export function studioGestureFor(slot:LoadoutSlot|null,component:string,looks:{headwear:string;wrist:string},cursor:number):StudioGestureKind|null{
 if(slot==='head')return looks.headwear!=='bare'?'helmet':null;
 if(slot==='hands'&&component==='wrist')return looks.wrist!=='wrist-none'?'watch':null;
 if(slot==='armor'||slot==='rig'||slot==='belt'||slot==='top')return 'gear';
 if(slot===null){const cues:StudioGestureKind[]=looks.wrist!=='wrist-none'?['stretch','settle','watch']:['stretch','settle'];return cues[Math.max(0,Math.floor(cursor))%cues.length];}
 return null;
}
export type StudioGestureFrame=Pick<OperatorPose,'studioGesture'|'retentionTransition'|'coverStanceDrop'>;
export function sampleStudioGesture(kind:StudioGestureKind,elapsed:number,held:boolean):StudioGestureFrame|null{
 if(!Number.isFinite(elapsed)||elapsed<0||elapsed>=3.2)return null;
 const weight=smooth(elapsed/.85)*smooth((3.2-elapsed)/.9);
 const reach=kind==='helmet'||kind==='watch'||kind==='gear';
 return {studioGesture:{kind,weight},retentionTransition:reach&&held&&weight>0?{mode:'held-one',desired:'held-one',weight}:undefined,coverStanceDrop:kind==='settle'?.42*weight:0};
}
/** Chest-local cosmetic hand targets, consumed by the existing arm solver. */
export function studioGestureHand(kind:StudioGestureKind):readonly [number,number,number]|null{
 return kind==='helmet'?[1,12,-5.7]:kind==='watch'?[9,3,-3.6]:kind==='gear'?[7,-1,-10]:null;
}
