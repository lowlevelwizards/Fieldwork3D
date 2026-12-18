/** HA9: environmental body language, derived only from existing resolved
 * action/contact evidence. No simulation, door, traversal or anchor writes. */
import type {ContactSelection} from './breach-physical-contact-anchor.ts';
import type {ContactOwners} from './breach-pose-contacts.ts';
export type InteractionStyle='none'|'door'|'tool'|'brace'|'teammate'|'covering'|'environment'|'equipment'|'traversal'|'impact';
export type InteractionEvidence=Readonly<{
 owners:ContactOwners;contact?:ContactSelection|null;doorWeight?:number;
 doorActive?:boolean;lockpick?:boolean;lockpickProgress?:number;
 equipment?:boolean;equipmentProgress?:number;traversal?:number;
 impact?:number;speed:number;aim?:number;down?:boolean;surrender?:boolean;
 firing?:boolean;exclusive?:boolean;grounded?:boolean;
}>;
export type InteractionExpression=Readonly<{
 style:InteractionStyle;weight:number;compression:number;supportWeight:number;
 headPitch:number;elbowDrop:number;elbowOutward:number;
}>;
const unit=(x:number)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
const smooth=(x:number)=>{const t=unit(x);return t*t*(3-2*t);};
const pulse=(x:number)=>{const t=unit(x);return t===0||t===1?0:Math.sin(Math.PI*t)**2;};
const neutral:InteractionExpression=Object.freeze({
 style:'none',weight:0,compression:0,supportWeight:0,headPitch:0,elbowDrop:0,elbowOutward:0
});
const profiles={
 door:[.18,.13,.025,.55,.24],
 tool:[.12,.09,.048,.40,.16],
 brace:[.24,.20,.012,.65,.30],
 teammate:[.08,.10,.009,.35,.20],
 covering:[.13,.12,.012,.40,.24],
 environment:[.16,.13,.045,.50,.24],
 equipment:[.12,.09,.035,.24,.16],
 traversal:[0,0,.045,0,0],
 impact:[0,0,.028,0,0]
} as const;
export function interactionExpression(p:InteractionEvidence):InteractionExpression{
 if(p.down||p.surrender||p.firing||p.exclusive||!Number.isFinite(p.speed))return neutral;
 const aim=1-unit(p.aim??0);
 if(aim===0)return neutral;
 let style:Exclude<InteractionStyle,'none'>|null=null,weight=0;
 const contact=p.contact;
 // Actual resolved support-hand claim has priority over inferred action cues.
 if(contact?.contact.limb==='support-hand'&&contact.contact.intent!=='weapon-rest'&&
  (p.owners.action==='hold'||p.owners.action==='door')){
  style=contact.contact.intent;weight=unit(contact.weight);
 }else if(p.doorActive&&p.owners.action==='door'){
  style=p.lockpick?'tool':'door';weight=unit(p.doorWeight??0);
 }else if(p.equipment&&p.owners.action==='throw'){
  style='equipment';weight=pulse(p.equipmentProgress??0);
 }else if(p.owners.action==='hold'&&(p.traversal??0)>0){
  style='traversal';weight=pulse(p.traversal??0);
 }else if(p.owners.action==='push'||p.owners.action==='hold'){
  style='impact';weight=unit(p.impact??0);
 }
 if(!style||weight<=0)return neutral;
 // Equipment and held contacts keep their original hand targets; this
 // request only alters the preferred support bend and unowned head.
 weight*=aim*(1-.65*smooth(Math.max(0,p.speed)/35));
 const [compression,support,head,drop,outward]=profiles[style];
 const toolFocus=style==='tool'&&p.lockpick?
   .65+.35*pulse(p.lockpickProgress??0):1;
 return {style,weight,compression:p.grounded?compression*weight:0,
  supportWeight:p.grounded?support*weight:0,
  headPitch:head*weight*toolFocus,elbowDrop:drop*weight,
  elbowOutward:outward*weight};
}
