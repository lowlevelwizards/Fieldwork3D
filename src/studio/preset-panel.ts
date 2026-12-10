import {libraryButton,libraryFavorites,mountLibraryGrid,libraryBrowseControls,libraryFilter} from './library-grid.ts';
import {confirmStudioAction} from './confirmation.ts';
/** One preset UI, two explicitly different preset scopes. */
import {STUDIO_PRESET_STORAGE_KEY,STUDIO_PRESET_LIMIT,readStudioPresets,saveStudioPreset,deleteStudioPreset,commitStudioPresetChange,normalizeStudioPresetName,type StudioPreset} from '../operator-studio-presets.ts';
import {KIT_PRESET_KEY,KIT_PRESET_LIMIT,readKitPresets,captureKitPreset,commitKitPresets,type StudioKitPreset} from './kit-presets.ts';
import type {StudioRosterMember} from './reference-model.ts';
type StoragePort={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
export function mountStudioPresets(host:HTMLElement,ports:{
 current:()=>boolean;read:()=>StudioRosterMember|null;locked:()=>boolean;
 applyAppearance:(preset:StudioPreset)=>boolean;applyKit?:(preset:StudioKitPreset)=>boolean;kitScopeNote?:string;
 close:(message?:string)=>void;storage:()=>StoragePort;
 thumbnail?:(member:StudioRosterMember,valid:()=>boolean)=>Promise<string|null>;
 preview?:(member:StudioRosterMember)=>void;previewAppearance?:(preset:StudioPreset)=>StudioRosterMember|null;previewKit?:(preset:StudioKitPreset)=>StudioRosterMember|null;
}){
 const doc=host.ownerDocument;
 let disposed=false,scope:'appearance'|'kit'='appearance',selected='',appearance:StudioPreset[]=[],kits:StudioKitPreset[]=[];
 const active=()=>!disposed&&ports.current();
 let query='',searchOpen=false,filterOpen=false,favoriteOnly='all',retire=()=>{},creating=false;
 const favorites=libraryFavorites(host,'fieldwork3d.studio-preset-favorites.v1');
 const key=(name:string)=>scope+':'+name;
 let storageAvailable=true;
 try{const storage=ports.storage();appearance=readStudioPresets(storage.getItem(STUDIO_PRESET_STORAGE_KEY));kits=readKitPresets(storage.getItem(KIT_PRESET_KEY));}
 catch{storageAvailable=false;}
 function confirmPreset(title:string,message:string,apply:()=>void){confirmStudioAction(host,{title,message,apply,valid:()=>active()&&!ports.locked()});}
 function render(message=''){
  if(!active())return;retire();host.replaceChildren();host.dataset.libraryView=selected||creating?'inspect':'browse';
  const head=doc.createElement('div');head.className='fw-studio-panel-actions';
  function button(label:string,run:()=>void,disabled=false){
   const b=doc.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;
   b.addEventListener('click',()=>{if(active()&&host.contains(b)&&!b.disabled)run();});return b;
  }
  head.append(button('Appearance',()=>{scope='appearance';selected='';creating=false;render();},scope==='appearance'));
  if(ports.applyKit)head.append(button('Full kits',()=>{scope='kit';selected='';creating=false;render();},scope==='kit'));
  const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=message||(!storageAvailable?'Preset storage unavailable.':'');
  const help=doc.createElement('p');help.textContent=scope==='appearance'?'Appearance only · compatible with equipped items.':
   'Configuration · weapons, wearables, quantities and appearance. Does not save owned items or career records.';
  if(scope==='kit'&&ports.kitScopeNote)help.textContent=ports.kitScopeNote+' No owned items, magazine serials or career records are saved.';
  const rows=scope==='appearance'?appearance:kits;
  const list=doc.createElement('div');list.className='fw-library-preset-list';
  if(!selected&&!creating){
   const paint=()=>{retire();list.replaceChildren();const term=query.trim().toLowerCase();retire=mountLibraryGrid(list,[...rows].sort((a,b)=>a.name.localeCompare(b.name)).filter(row=>(!term||row.name.toLowerCase().includes(term))&&(favoriteOnly==='all'||favorites.has(key(row.name)))).map(row=>({id:key(row.name),title:row.name,subtitle:scope==='appearance'?'Appearance':'Full kit',preview:()=>scope==='appearance'?ports.previewAppearance?.(row as StudioPreset)??null:ports.previewKit?.(row as StudioKitPreset)??null})),{open:id=>{selected=id.slice(scope.length+1);render();},thumbnail:ports.thumbnail,current:active,favorites,onFavorite:()=>{if(favoriteOnly!=='all')paint();},empty:'No matching presets.'});};
   host.append(head);libraryBrowseControls(host,{query,searchOpen,filterOpen,search:v=>{query=v;paint();},toggleSearch:()=>{searchOpen=!searchOpen;render();if(searchOpen)host.querySelector<HTMLInputElement>('input[type=search]')?.focus();},toggleFilters:()=>{filterOpen=!filterOpen;render();}});
   if(filterOpen){const filters=doc.createElement('div');filters.className='fw-library-filters';filters.append(libraryFilter(doc,'Favorites',favoriteOnly,[['all','All presets'],['yes','Favorites only']],v=>{favoriteOnly=v;render();}));host.append(filters);}
   if(favoriteOnly!=='all'){const chips=doc.createElement('div');chips.className='fw-library-chips';chips.append(button('Favorites ×',()=>{favoriteOnly='all';render();}));host.append(chips);}
   host.append(button('+ Save current',()=>{creating=true;render();},!storageAvailable||ports.locked()),list,status);paint();return;
  }
  const name=doc.createElement('input');name.placeholder='Preset name';name.maxLength=32;name.value=selected;name.setAttribute('aria-label','Preset name');
  const actions=doc.createElement('div');actions.className='fw-studio-panel-actions';
  const row=rows.find(x=>x.name===selected),locked=ports.locked();
  const baseline=ports.read();const proposal=row?(scope==='appearance'?ports.previewAppearance?.(row as StudioPreset):ports.previewKit?.(row as StudioKitPreset)):null;
  if(baseline)ports.preview?.(proposal??baseline);
  const previewLabel=doc.createElement('p');previewLabel.className='fw-studio-preset-preview-label';previewLabel.textContent=row?(proposal?'Preview only · not applied':'Current operator · preset incompatible or unavailable'):'Current operator';
  const applyButton=button('USE PRESET',()=>{
   if(ports.locked())return;
   const result=scope==='appearance'?ports.applyAppearance(row as StudioPreset):ports.applyKit?.(row as StudioKitPreset);
   if(result)ports.close('Preset applied · undo available.');else status.textContent='No change applied or configuration cannot fit current equipment.';
  },!row||locked||!!(scope==='appearance'?ports.previewAppearance:ports.previewKit)&&!proposal);applyButton.className='fw-library-apply';
  const saveButton=button('SAVE CURRENT',()=>{
   const member=ports.read(),label=normalizeStudioPresetName(name.value);if(!member||!label||ports.locked())return;
   const existing=rows.find(x=>x.name.toLowerCase()===label.toLowerCase());
   const save=()=>{if(!active()||ports.locked())return;
   if(scope==='appearance'){
    if(!existing&&appearance.length>=STUDIO_PRESET_LIMIT){status.textContent='Appearance library full. Replace or delete a preset.';return;}
    const result=commitStudioPresetChange(appearance,saveStudioPreset(appearance,label,member.wardrobe),raw=>ports.storage().setItem(STUDIO_PRESET_STORAGE_KEY,raw));
    if(!result.saved){status.textContent='Save failed. Existing library preserved.';return;}appearance=result.presets;
   }else{
    if(!existing&&kits.length>=KIT_PRESET_LIMIT){status.textContent='Configuration library full.';return;}
    const p=captureKitPreset(member,label);if(!p){status.textContent='Current configuration cannot be represented by a supported recipe.';return;}
    const next=existing?kits.map(x=>x===existing?p:x):[...kits,p];
    const result=commitKitPresets(kits,next,raw=>ports.storage().setItem(KIT_PRESET_KEY,raw));
    if(!result.saved){status.textContent='Save failed. Existing library preserved.';return;}kits=result.presets;
   }
   selected=label;creating=false;render('Preset saved.');};
   if(existing)confirmPreset('Replace preset','Replace '+existing.name+' with the current operator configuration?',save);else save();
  },!storageAvailable||locked);
  const deleteButton=button('DELETE',()=>{
   if(!row||ports.locked())return;
   confirmPreset('Delete preset','Delete '+row.name+' from the saved library? Equipped items will not change.',()=>{
   if(scope==='appearance'){const result=commitStudioPresetChange(appearance,deleteStudioPreset(appearance,row.name),raw=>ports.storage().setItem(STUDIO_PRESET_STORAGE_KEY,raw));if(!result.saved){status.textContent='Delete failed.';return;}appearance=result.presets;}
   else{const result=commitKitPresets(kits,kits.filter(x=>x.name!==row.name),raw=>ports.storage().setItem(KIT_PRESET_KEY,raw));if(!result.saved){status.textContent='Delete failed.';return;}kits=result.presets;}
   if(favorites.has(key(row.name)))favorites.toggle(key(row.name));selected='';render('Preset deleted.');});
  },!row||!storageAvailable||locked);
  const title=doc.createElement('h2');title.textContent=row?.name??'Save current preset';
  const details=doc.createElement('details');details.className='fw-library-research';const summary=doc.createElement('summary');summary.textContent='Manage preset';details.append(summary,help,name,actions);
  const manage=(duplicate:boolean)=>{
   if(!row||locked||!storageAvailable)return;const label=normalizeStudioPresetName(name.value);if(!label||rows.some(x=>x.name.toLowerCase()===label.toLowerCase())){status.textContent='Enter a unique preset name.';return;}
   if(duplicate&&rows.length>=(scope==='appearance'?STUDIO_PRESET_LIMIT:KIT_PRESET_LIMIT)){status.textContent='Library full.';return;}
   if(scope==='appearance'){const next=duplicate?[...appearance,{...(row as StudioPreset),name:label}]:appearance.map(x=>x===row?{...x,name:label}:x);const result=commitStudioPresetChange(appearance,next,raw=>ports.storage().setItem(STUDIO_PRESET_STORAGE_KEY,raw));if(!result.saved){status.textContent='Save failed.';return;}appearance=result.presets;}
   else{const next=duplicate?[...kits,{...(row as StudioKitPreset),name:label}]:kits.map(x=>x===row?{...x,name:label}:x);const result=commitKitPresets(kits,next,raw=>ports.storage().setItem(KIT_PRESET_KEY,raw));if(!result.saved){status.textContent='Save failed.';return;}kits=result.presets;}
   if(!duplicate&&favorites.has(key(row.name))){favorites.toggle(key(row.name));favorites.toggle(key(label));}selected=label;render(duplicate?'Preset duplicated.':'Preset renamed.');
  };
  if(row){const top=doc.createElement('div');top.className='fw-library-inspect-title';const star=libraryButton(doc,favorites.has(key(row.name))?'★':'☆',()=>{favorites.toggle(key(row.name));star.textContent=favorites.has(key(row.name))?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(key(row.name))));},'Favorite preset');star.setAttribute('aria-pressed',String(favorites.has(key(row.name))));top.append(title,star);actions.append(button('Rename',()=>manage(false),locked||!storageAvailable),button('Duplicate',()=>manage(true),locked||!storageAvailable),saveButton,deleteButton);host.append(top,previewLabel,applyButton,details,status);}
  else{host.append(title,help,name,saveButton,status);name.focus();}
  if(scope==='kit'&&row&&(row as StudioKitPreset).source){
   const source=(row as StudioKitPreset).source!,p=doc.createElement('p');
   p.textContent='Historical derivative · '+(source.referenceId??source.timelineId??'research proposal')+(source.year?' · '+source.year:'')+' · not a verified complete historical kit.';details.append(p);
  }
 }
 render();return {back(){if(!selected&&!creating)return false;selected='';creating=false;render();return true;},dispose(){if(disposed)return;disposed=true;retire();host.replaceChildren();delete host.dataset.libraryView;}};
}
