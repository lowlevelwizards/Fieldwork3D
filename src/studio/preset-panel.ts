/** One preset UI, two explicitly different preset scopes. */
import {STUDIO_PRESET_STORAGE_KEY,STUDIO_PRESET_LIMIT,readStudioPresets,saveStudioPreset,deleteStudioPreset,commitStudioPresetChange,normalizeStudioPresetName,type StudioPreset} from '../operator-studio-presets.ts';
import {KIT_PRESET_KEY,KIT_PRESET_LIMIT,readKitPresets,captureKitPreset,commitKitPresets,type StudioKitPreset} from './kit-presets.ts';
import type {StudioRosterMember} from './reference-model.ts';
type StoragePort={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
export function mountStudioPresets(host:HTMLElement,ports:{
 current:()=>boolean;read:()=>StudioRosterMember|null;locked:()=>boolean;
 applyAppearance:(preset:StudioPreset)=>boolean;applyKit?:(preset:StudioKitPreset)=>boolean;kitScopeNote?:string;
 close:(message?:string)=>void;storage:()=>StoragePort;
}){
 const doc=host.ownerDocument;
 let disposed=false,scope:'appearance'|'kit'='appearance',selected='',appearance:StudioPreset[]=[],kits:StudioKitPreset[]=[];
 const active=()=>!disposed&&ports.current();
 let storageAvailable=true;
 try{const storage=ports.storage();appearance=readStudioPresets(storage.getItem(STUDIO_PRESET_STORAGE_KEY));kits=readKitPresets(storage.getItem(KIT_PRESET_KEY));}
 catch{storageAvailable=false;}
 function render(message=''){
  if(!active())return;host.replaceChildren();
  const head=doc.createElement('div');head.className='fw-studio-panel-actions';
  function button(label:string,run:()=>void,disabled=false){
   const b=doc.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;
   b.addEventListener('click',()=>{if(active()&&host.contains(b)&&!b.disabled)run();});return b;
  }
  head.append(button('BACK TO ITEMS',()=>ports.close()),button('APPEARANCE',()=>{scope='appearance';selected='';render();},scope==='appearance'));
  if(ports.applyKit)head.append(button('OPERATOR CONFIGURATION',()=>{scope='kit';selected='';render();},scope==='kit'));
  const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=message||(!storageAvailable?'Preset storage unavailable.':'');
  const help=doc.createElement('p');help.textContent=scope==='appearance'?'Compatible appearance only. Uses your existing Studio preset library.':
   'Primary and supported secondary builds, wearables, field equipment quantities and appearance. No owned items, magazine serials or campaign records are saved. Old configurations without a sidearm field retain the current sidearm.';
  if(scope==='kit'&&ports.kitScopeNote)help.textContent=ports.kitScopeNote+' No owned items, magazine serials or career records are saved.';
  const list=doc.createElement('select');list.setAttribute('aria-label','Saved configuration');
  const none=doc.createElement('option');none.value='';none.textContent='SELECT PRESET';list.append(none);
  const rows=scope==='appearance'?appearance:kits;
  for(const row of rows){const opt=doc.createElement('option');opt.value=row.name;opt.textContent=row.name;list.append(opt);}
  list.value=selected;list.addEventListener('change',()=>{selected=list.value;render();});
  const name=doc.createElement('input');name.placeholder='Preset name';name.maxLength=32;name.value=selected;name.setAttribute('aria-label','Preset name');
  const actions=doc.createElement('div');actions.className='fw-studio-panel-actions';
  const row=rows.find(x=>x.name===selected),locked=ports.locked();
  actions.append(button('APPLY',()=>{
   if(ports.locked())return;
   const result=scope==='appearance'?ports.applyAppearance(row as StudioPreset):ports.applyKit?.(row as StudioKitPreset);
   if(result)ports.close('Preset applied · undo available.');else status.textContent='No change applied or configuration cannot fit current equipment.';
  },!row||locked));
  actions.append(button('SAVE CURRENT',()=>{
   const member=ports.read(),label=normalizeStudioPresetName(name.value);if(!member||!label||ports.locked())return;
   const existing=rows.find(x=>x.name.toLowerCase()===label.toLowerCase());
   if(existing&&!window.confirm('Replace preset '+existing.name+'?'))return;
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
   selected=label;render('Preset saved.');
  },!storageAvailable||locked));
  actions.append(button('DELETE',()=>{
   if(!row||ports.locked()||!window.confirm('Delete '+row.name+'?'))return;
   if(scope==='appearance'){const result=commitStudioPresetChange(appearance,deleteStudioPreset(appearance,row.name),raw=>ports.storage().setItem(STUDIO_PRESET_STORAGE_KEY,raw));if(!result.saved){status.textContent='Delete failed.';return;}appearance=result.presets;}
   else{const result=commitKitPresets(kits,kits.filter(x=>x.name!==row.name),raw=>ports.storage().setItem(KIT_PRESET_KEY,raw));if(!result.saved){status.textContent='Delete failed.';return;}kits=result.presets;}
   selected='';render('Preset deleted.');
  },!row||!storageAvailable||locked));
  host.append(head,help,list,name,actions,status);
  if(scope==='kit'&&row&&(row as StudioKitPreset).source){
   const source=(row as StudioKitPreset).source!,p=doc.createElement('p');
   p.textContent='Historical derivative · '+(source.referenceId??source.timelineId??'research proposal')+(source.year?' · '+source.year:'')+' · not a verified complete historical kit.';host.append(p);
  }
 }
 render();return {dispose(){if(disposed)return;disposed=true;host.replaceChildren();}};
}
