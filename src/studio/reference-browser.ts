import {FACTION_REFERENCES} from '../faction-reference-catalog.ts';
import {libraryButton,libraryFavorites,mountLibraryGrid,libraryBrowseControls,libraryFilter} from './library-grid.ts';
import {confirmStudioAction} from './confirmation.ts';
/** Host the existing research browser without another operator renderer. */
import {FactionReferenceBrowser} from '../faction-reference-browser.ts';
import {referenceLookForKit} from '../faction-reference-resolver.ts';
import {previewStudioReference,previewStudioProposal,type ReferenceSelection} from './reference-model.ts';
import type {RosterMember} from '../breach-roster.ts';
export function mountStudioReferences(host:HTMLElement,ports:{
 read:()=>RosterMember|null;locked:()=>boolean;current:()=>boolean;
 preview:(member:RosterMember)=>void;thumbnail?:(member:RosterMember,valid:()=>boolean)=>Promise<string|null>;apply:(selection:ReferenceSelection)=>boolean;canApplyEquipment?:()=>boolean;referenceOffered?:(id:string)=>boolean;canApplyLook?:(id:string)=>boolean;close:(message?:string)=>void;
}){
 let disposed=false;
 const active=()=>!disposed&&ports.current();
 const read=()=>active()?ports.read():null;
 const status=host.ownerDocument.createElement('p');status.setAttribute('role','status');
 const doc=host.ownerDocument;const panel=doc.createElement('section');
 let selected='',query='',searchOpen=false,filterOpen=false,country='all',role='all',era='all',favoriteOnly='all',retire=()=>{},research:HTMLDetailsElement|null=null;
 const favorites=libraryFavorites(host,'fieldwork3d.studio-reference-favorites.v1');
 let browser:FactionReferenceBrowser|null=null;
 const preview=(id:string)=>{
  const m=read();if(!m)return;
  try{ports.preview(previewStudioReference(m,id,browser?.selectedWeaponPresetId,browser?.selectedPackStudyId,browser?.selectedSidearmStudy));}
  catch{status.textContent='Reference preview unavailable.';}
 };
 const apply=(selection:ReferenceSelection)=>{
  if(!read()||ports.locked()||selection.kind==='reference'&&(ports.referenceOffered?.(selection.id)===false||ports.canApplyLook?.(selection.id)===false))return;
  const stage=()=>{if(!read()||ports.locked()||selection.kind==='proposal-equipment'&&ports.canApplyEquipment?.()===false)return;if(ports.apply(selection))ports.close('Historical derivative applied · undo available.');else status.textContent='No change applied. Check proposal compatibility and carry fit.';};
  if(selection.kind!=='proposal-equipment'){stage();return;}
  confirmStudioAction(host,{title:'Stage historical proposal',message:'Existing gear and carry may change. The proposal is a research-informed derivative, not proof of a complete historical kit.',apply:stage,valid:()=>!!read()&&!ports.locked()&&ports.canApplyEquipment?.()!==false});
 };
 function openResearch(){
 browser=new FactionReferenceBrowser(panel,{
  studioPresentation:true,

  onPreview:preview,onComparePreview:id=>{const m=read();if(!m)return;if(!id){preview(browser?.selectedId??selected);return;}try{ports.preview(previewStudioReference(m,id));status.textContent='Comparison preview only · selected look unchanged.';}catch{status.textContent='Comparison preview unavailable.';}},onClose:()=>{if(active()&&research)research.open=false;},
  compatibility:id=>{const m=read();return m?referenceLookForKit(id,m.loadout,m.wardrobe):{substituted:[],lostPrints:[]};},
  proposalBaseline:()=>read()?.loadout,
  onApply:id=>apply({kind:'reference',id}),
  onProposalPreview:proposal=>{const m=read();if(!m)return;if(!proposal){preview(browser?.selectedId??selected);return;}
   try{ports.preview(previewStudioProposal(m,proposal));}catch{status.textContent='Proposal preview unavailable.';}},
  onApplyProposedLook:proposal=>apply({kind:'proposal-look',proposal}),
  onApplyProposedEquipment:proposal=>apply({kind:'proposal-equipment',proposal}),
  canApplyProposedEquipment:()=>active()&&!ports.locked()&&(ports.canApplyEquipment?.()??true)
 });
 browser.show(ports.locked());browser.select(selected);
 }
 function render(focusSearch=false){
  if(!active())return;retire();browser?.hide();browser=null;research=null;host.replaceChildren();host.dataset.libraryView=selected?'inspect':'browse';
  status.textContent='';status.hidden=false;
  if(selected){
   const r=FACTION_REFERENCES.find(x=>x.id===selected);if(!r){selected='';render();return;}
   const heading=doc.createElement('h2');heading.textContent=r.name;const sub=doc.createElement('p');sub.textContent=r.country+' · '+r.era.label;
   const star=libraryButton(doc,favorites.has(r.id)?'★':'☆',()=>{favorites.toggle(r.id);star.textContent=favorites.has(r.id)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(r.id)));},'Favorite reference');star.setAttribute('aria-pressed',String(favorites.has(r.id)));
   const top=doc.createElement('div');top.className='fw-library-inspect-title';top.append(heading,star);
   const use=libraryButton(doc,'USE LOOK',()=>apply({kind:'reference',id:r.id}));use.className='fw-library-apply';use.disabled=ports.locked()||ports.canApplyLook?.(r.id)===false;
   const note=doc.createElement('small');note.textContent=use.disabled&&!ports.locked()?'Not compatible with current issue or campaign authorization.':'Applies compatible appearance; equipped weapons and gear are retained.';
   const details=doc.createElement('details');research=details;details.className='fw-library-research';const summary=doc.createElement('summary');summary.textContent='Equipment & historical details';details.append(summary,panel);panel.replaceChildren();details.addEventListener('toggle',()=>{if(!active()||research!==details)return;if(details.open&&!browser){use.hidden=true;note.hidden=true;openResearch();}else if(!details.open){browser?.hide();browser=null;use.hidden=false;note.hidden=false;preview(r.id);}});
   host.append(top,sub,use,note,details,status);preview(r.id);return;
  }
  const results=doc.createElement('div');const paint=()=>{retire();results.replaceChildren();const term=query.trim().toLowerCase();const rows=FACTION_REFERENCES.filter(r=>ports.referenceOffered?.(r.id)!==false&&(country==='all'||r.country===country)&&(role==='all'||r.organization===role)&&(era==='all'||(era==='historic'?r.era.start<2000:r.era.end>=2000))&&(favoriteOnly==='all'||favorites.has(r.id))&&(!term||[r.name,r.country,r.weaponFamily,r.summary,r.era.label,r.uniformCamo??''].some(x=>x.toLowerCase().includes(term))));retire=mountLibraryGrid(results,rows.map(r=>({id:r.id,title:r.name,subtitle:r.era.label,preview:()=>{const m=read();return m?previewStudioReference(m,r.id):null;}})),{open:id=>{selected=id;render();},thumbnail:ports.thumbnail,current:active,favorites,onFavorite:()=>{if(favoriteOnly!=='all')paint();}});};
  const input=libraryBrowseControls(host,{query,searchOpen,filterOpen,search:v=>{query=v;paint();},toggleSearch:()=>{searchOpen=!searchOpen;render(searchOpen);},toggleFilters:()=>{filterOpen=!filterOpen;render();}});
  if(filterOpen){const filters=doc.createElement('div');filters.className='fw-library-filters';filters.append(libraryFilter(doc,'Country',country,[['all','All countries'],...[...new Set(FACTION_REFERENCES.filter(r=>ports.referenceOffered?.(r.id)!==false).map(r=>r.country))].sort().map(c=>[c,c] as [string,string])],v=>{country=v;render();}),libraryFilter(doc,'Role',role,[['all','All roles'],['military','Military'],['special-operations','Special operations'],['police','Police'],['irregular','Irregular']],v=>{role=v;render();}),libraryFilter(doc,'Era',era,[['all','All eras'],['historic','Before 2000'],['modern','2000 onward']],v=>{era=v;render();}),libraryFilter(doc,'Favorites',favoriteOnly,[['all','All references'],['yes','Favorites only']],v=>{favoriteOnly=v;render();}));host.append(filters);}
  if(country!=='all'||role!=='all'||era!=='all'||favoriteOnly!=='all'){const chips=doc.createElement('div');chips.className='fw-library-chips';for(const [value,label,clear] of [[country,country,()=>country='all'],[role,role,()=>role='all'],[era,era==='historic'?'Before 2000':'2000 onward',()=>era='all'],[favoriteOnly,'Favorites',()=>favoriteOnly='all']] as const){if(value!=='all')chips.append(libraryButton(doc,label+' ×',()=>{clear();render();}));}host.append(chips);}
  host.append(results,status);paint();if(focusSearch)input.focus();
 }
 render();
 return {back(){if(research?.open){research.open=false;return true;}if(!selected)return false;selected='';render();return true;},dispose(){if(disposed)return;disposed=true;retire();browser?.hide();host.replaceChildren();delete host.dataset.libraryView;}};
}
