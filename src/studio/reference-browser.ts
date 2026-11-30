/** Host the existing research browser without another operator renderer. */
import {FactionReferenceBrowser} from '../faction-reference-browser.ts';
import {referenceLookForKit} from '../faction-reference-resolver.ts';
import {previewStudioReference,previewStudioProposal,type ReferenceSelection} from './reference-model.ts';
import type {RosterMember} from '../breach-roster.ts';
export function mountStudioReferences(host:HTMLElement,ports:{
 read:()=>RosterMember|null;locked:()=>boolean;current:()=>boolean;
 preview:(member:RosterMember)=>void;apply:(selection:ReferenceSelection)=>boolean;canApplyEquipment?:()=>boolean;close:(message?:string)=>void;
}){
 let disposed=false;
 const active=()=>!disposed&&ports.current();
 const read=()=>active()?ports.read():null;
 const status=host.ownerDocument.createElement('p');status.setAttribute('role','status');
 const panel=host.ownerDocument.createElement('section');host.append(status,panel);
 let browser:FactionReferenceBrowser;
 const preview=(id:string)=>{
  const m=read();if(!m)return;
  try{ports.preview(previewStudioReference(m,id,browser.selectedWeaponPresetId,browser.selectedPackStudyId,browser.selectedSidearmStudy));}
  catch{status.textContent='Reference preview unavailable.';}
 };
 const apply=(selection:ReferenceSelection)=>{
  if(!read()||ports.locked())return;
  const stage=()=>{if(!read()||ports.locked()||selection.kind==='proposal-equipment'&&ports.canApplyEquipment?.()===false)return;if(ports.apply(selection))ports.close('Historical derivative applied · undo available.');else status.textContent='No change applied. Check proposal compatibility and carry fit.';};
  if(selection.kind!=='proposal-equipment'){stage();return;}
  if(ports.canApplyEquipment?.()===false||host.querySelector('dialog[open]'))return;
  const doc=host.ownerDocument,dialog=doc.createElement('dialog');dialog.className='fw-studio-dialog';dialog.setAttribute('aria-label','Stage historical proposal');
  const form=doc.createElement('form');const title=doc.createElement('strong');title.textContent='Stage supported equipment';const note=doc.createElement('p');note.textContent='Existing gear and carry may change. The proposal is a research-informed derivative, not proof of a complete historical kit.';
  const actions=doc.createElement('div');actions.className='fw-studio-dialog-actions';const cancel=doc.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.addEventListener('click',()=>dialog.close());const yes=doc.createElement('button');yes.type='submit';yes.textContent='Confirm';actions.append(cancel,yes);form.append(title,note,actions);dialog.append(form);dialog.addEventListener('close',()=>dialog.remove(),{once:true});form.addEventListener('submit',e=>{e.preventDefault();dialog.close();stage();});host.append(dialog);dialog.showModal();cancel.focus();
 };
 browser=new FactionReferenceBrowser(panel,{
  studioPresentation:true,
  onPreview:preview,onComparePreview:id=>{const m=read();if(!m)return;if(!id){preview(browser.selectedId);return;}try{ports.preview(previewStudioReference(m,id));status.textContent='Comparison preview only · selected look unchanged.';}catch{status.textContent='Comparison preview unavailable.';}},onClose:()=>{if(active())ports.close();},
  compatibility:id=>{const m=read();return m?referenceLookForKit(id,m.loadout,m.wardrobe):{substituted:[],lostPrints:[]};},
  proposalBaseline:()=>read()?.loadout,
  onApply:id=>apply({kind:'reference',id}),
  onProposalPreview:proposal=>{const m=read();if(!m)return;if(!proposal){preview(browser.selectedId);return;}
   try{ports.preview(previewStudioProposal(m,proposal));}catch{status.textContent='Proposal preview unavailable.';}},
  onApplyProposedLook:proposal=>apply({kind:'proposal-look',proposal}),
  onApplyProposedEquipment:proposal=>apply({kind:'proposal-equipment',proposal}),
  canApplyProposedEquipment:()=>active()&&!ports.locked()&&(ports.canApplyEquipment?.()??true)
 });
 browser.show(ports.locked());
 return {dispose(){if(disposed)return;disposed=true;browser.hide();host.replaceChildren();}};
}
