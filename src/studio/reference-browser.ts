import {confirmStudioAction} from './confirmation.ts';
/** Host the existing research browser without another operator renderer. */
import {FactionReferenceBrowser} from '../faction-reference-browser.ts';
import {referenceLookForKit} from '../faction-reference-resolver.ts';
import {previewStudioReference,previewStudioProposal,type ReferenceSelection} from './reference-model.ts';
import type {RosterMember} from '../breach-roster.ts';
export function mountStudioReferences(host:HTMLElement,ports:{
 read:()=>RosterMember|null;locked:()=>boolean;current:()=>boolean;
 preview:(member:RosterMember)=>void;thumbnail?:(member:RosterMember,valid:()=>boolean)=>Promise<string|null>;apply:(selection:ReferenceSelection)=>boolean;canApplyEquipment?:()=>boolean;close:(message?:string)=>void;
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
  confirmStudioAction(host,{title:'Stage historical proposal',message:'Existing gear and carry may change. The proposal is a research-informed derivative, not proof of a complete historical kit.',apply:stage,valid:()=>!!read()&&!ports.locked()&&ports.canApplyEquipment?.()!==false});
 };
 browser=new FactionReferenceBrowser(panel,{
  studioPresentation:true,
  renderLookThumbnail:ports.thumbnail?(id,valid)=>{const m=read();if(!m||!valid())return Promise.resolve(null);try{return ports.thumbnail!(previewStudioReference(m,id),()=>active()&&valid());}catch{return Promise.resolve(null);}}:undefined,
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
