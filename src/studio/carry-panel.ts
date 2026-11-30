/** SU7: reuse the existing automatic carry editor; authorization remains with the host. */
import {createAutomaticCarryEditor} from '../ui/automatic-carry-editor.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import type {FieldInventory,FieldCarryLocation} from '../equipment-field-inventory.ts';
import type {Carrier} from '../equipment-fixed-carrier-slots.ts';
import type {RosterState,RosterMember} from '../breach-roster.ts';
export function refitStudioCarry(roster:RosterState,id:string):RosterState{
 const member=roster.members.find(m=>m.id===id);if(!member)return roster;
 const quote=quoteUnifiedPreparation(member,{kind:'refit'});
 if(!quote.ok)return roster;
 return {...roster,members:roster.members.map(m=>m.id===id?{...m,loadout:quote.kit,magazines:quote.magazines}:m)};
}
export function mountStudioCarry(host:HTMLElement,ports:{
 current:()=>boolean;read:()=>RosterMember|null;locked:()=>boolean;preview:(member:RosterMember)=>void;
 commit:(inventory:FieldInventory)=>boolean;refit:()=>boolean;
 inspect:(location:FieldCarryLocation)=>void;close:(message?:string)=>void
}){
 let selectedCarrier:Carrier|undefined;
 let disposed=false;const active=()=>!disposed&&ports.current();
 const doc=host.ownerDocument;
 function render(message=''){
  if(!active())return;host.replaceChildren();
  const source=ports.read();if(!source)return;
  ports.preview(source);
  const heading=doc.createElement('div');heading.className='fw-studio-carry-heading';
  const title=doc.createElement('strong');title.textContent='Carried Equipment';
  const description=doc.createElement('p');description.textContent='Placement is automatic. Select a carrier to inspect its contents.';
  heading.append(title,description);
  const head=doc.createElement('div');head.className='fw-studio-panel-actions';
  const close=doc.createElement('button');close.type='button';close.textContent='BACK TO ITEMS';close.addEventListener('click',()=>{if(active())ports.close();});
  const auto=doc.createElement('button');auto.type='button';auto.textContent='REFIT STORAGE';auto.disabled=ports.locked();
  auto.addEventListener('click',()=>{if(active()&&host.contains(auto)&&!ports.locked()){const changed=ports.refit();render(changed?'Storage refitted · undo available.':'No change or no valid fit.');}});
  head.append(close,auto);
  const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=message;status.hidden=!message;
  const editor=createAutomaticCarryEditor(source,{presentation:'studio',locked:ports.locked(),selectedCarrier,onSelectCarrier:carrier=>{selectedCarrier=carrier;},onCommit:inventory=>{
   if(active()&&host.contains(editor)&&!ports.locked())render(ports.commit(inventory)?'Field equipment updated · undo available.':'Change rejected by current carry fit.');
  },onInspectLocation:location=>{if(active()&&host.contains(editor))ports.inspect(location);}});
  host.append(heading,head,status,editor);
  const chosen=editor.querySelector<HTMLButtonElement>('[data-carrier][aria-pressed=true]');if(chosen){selectedCarrier=chosen.dataset.carrier as Carrier;ports.inspect(selectedCarrier==='armor'?'rig':selectedCarrier);}
 }
 render();return {dispose(){if(disposed)return;disposed=true;host.replaceChildren();}};
}
