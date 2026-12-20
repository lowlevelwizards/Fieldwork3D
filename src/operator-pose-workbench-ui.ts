/** Standalone Operator Lab pose-authoring UI. Never imported by battle. */
import * as THREE from 'three';
import {DEFAULT_SHADOW_MAP_SIZE} from './rendering/shadow-map-budget.ts';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createOperatorRig,poseOperator} from './breach-operator-rig.ts';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {OperatorPose} from './breach-operator-animation-contract.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {BODY_CHANNELS,BODY_CHANNEL_LIMITS,compileBodyChoreography,readBodyChoreography,sampleBodyPose,type BodyChannel,type BodyChoreography,type BodyPose} from './breach-body-choreography.ts';
import {mirrorWorkbenchBodyClip,upsertWorkbenchBodyKey,removeWorkbenchBodyKey,addWorkbenchBodyMarker} from './operator-workbench-choreography.ts';
import {AUTHORED_SHORT_REFERENCES,PRESET_CATALOG,PRESET_IDS,
 applyToAllWeapons,newPoseLibrary,parsePoseLibrary,referenceForPreset,
 specForPreset,transferPoseToWeapon,planStanceTransfer,applyStanceTransfer,type StanceTransferPlan,type PoseLibrary}
 from './operator-pose-library.ts';
import {
 WORKBENCH_TARGETS,captureWorkbenchPose,cloneWorkbenchPose,
 snapWorkbenchHandsToGun,assistWorkbenchReach,applyWorkbenchPose,weaponWorkbenchContacts,
 interpolateWorkbenchPose,interpolateWorkbenchContactPose,readWorkbenchPose,
 type WorkbenchPose,type WorkbenchTarget,type WorkbenchReport,type Vec3
} from './operator-pose-workbench.ts';
import {createWorkbenchChoreography,sampleWorkbenchChoreography,
 upsertWorkbenchKey,removeWorkbenchKey,addWorkbenchMarker,
 readWorkbenchChoreography,isolateWorkbenchPose,advanceWorkbenchClock,type WorkbenchChoreography,type WorkbenchIsolation}
 from './operator-workbench-choreography.ts';

import {newRuntimePoseLibrary,bundledRuntimePoseLibrary,parseRuntimePoseLibrary,getRuntimePoseLibrary,installRuntimePoseLibrary,withRuntimePosePreview,resolveRuntimePose,resolveRuntimeContacts,poseScopeKey,RUNTIME_POSE_STORAGE,DRAFT_POSE_STORAGE,type PoseScope,type RuntimePoseLibrary,type WeaponContactRecipe} from './breach-runtime-pose-library.ts';
import {READY_ENDPOINT,authoredRuntimePose,type Handling} from './breach-weapon-pose.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from './equipment-loadouts.ts';
import {LabDistanceMotionCache,sampleLabMovementImpulse,sampleLabMomentumChoreography,type LabTrack} from './breach-lab-tracks.ts';
import {WORKBENCH_SESSION_STORAGE,readWorkbenchSession,readWorkbenchBackup,type WorkbenchSession,type SessionEdit,type WorkbenchBackup} from './operator-workbench-session.ts';
import {createWorkbenchThumbnails} from './operator-workbench-thumbnails.ts';
type Selection=WorkbenchTarget|'torso'|'weaponRotation';
const get=<T extends HTMLElement>(id:string):T=>{
 const item=document.getElementById(id);
 if(!item)throw Error('Missing workbench control '+id);
 return item as T;
};
const stage=get<HTMLElement>('stage');
const canvas=get<HTMLCanvasElement>('preview');
const status=get<HTMLOutputElement>('status');
const readout=get<HTMLOutputElement>('readout');
const weaponPicker=get<HTMLSelectElement>('wbWeapon');
const targetTitle=get<HTMLElement>('wbSelected');
const axisHint=get<HTMLElement>('wbAxisHint');
const xyzControls=get<HTMLElement>('xyzControls');
const follow=get<HTMLInputElement>('wbFollow');
const fine=get<HTMLInputElement>('wbFine'),dragAxis=get<HTMLSelectElement>('wbDragAxis'),reachAssist=get<HTMLInputElement>('wbReachAssist');
const previewSlider=get<HTMLInputElement>('blend');
const previewValue=get<HTMLOutputElement>('blendValue');
const jsonField=get<HTMLTextAreaElement>('poseJson');
const libraryStats=get<HTMLOutputElement>('wbLibraryStats');
const presetStatus=get<HTMLOutputElement>('wbPresetStatus');
const bulkStatus=get<HTMLOutputElement>('wbBulkStatus');
const sourceControl=get<HTMLSelectElement>('wbTransferSource');
const sourceStatus=get<HTMLOutputElement>('wbSourceStatus');
const replaceGenerated=get<HTMLInputElement>('wbReplaceGenerated');
const poseSlot=get<HTMLSelectElement>('wbPoseSlot'),poseScope=get<HTMLSelectElement>('wbPoseScope');
const runtimeStatus=get<HTMLOutputElement>('wbRuntimeStatus'),motionReport=get<HTMLOutputElement>('wbMotionReport');
const publishedAtOpen=getRuntimePoseLibrary();let published=publishedAtOpen;
let runtimeDraft:RuntimePoseLibrary=newRuntimePoseLibrary();
try{runtimeDraft=parseRuntimePoseLibrary(localStorage.getItem(DRAFT_POSE_STORAGE)??JSON.stringify(published));}catch{runtimeDraft=parseRuntimePoseLibrary(JSON.stringify(published));}
const currentSlot=()=>poseSlot.value as Handling;
const carryStops=[
 {slot:'low',label:'Fully down',steep:true},
 {slot:'low',label:'Low ready'},
 {slot:'ready',label:'Ready'},
 {slot:'point',label:'Point shoot'},
 {slot:'ads',label:'ADS'},
 {slot:'high',label:'High ready'},
 {slot:'high',label:'High-high ready',steep:true},
] as const;
const shortSweepStops=[
 {label:'Ready',compression:0},
 {label:'Short-stock 25%',compression:.25},
 {label:'Short-stock 50%',compression:.5},
 {label:'Short-stock 75%',compression:.75},
 {label:'Short-stock',compression:1},
] as const;
let shortSweep=false;
const carrySlider=get<HTMLInputElement>('wbCarrySlider');
const carryValue=get<HTMLOutputElement>('wbCarryValue');
const carryExit=get<HTMLButtonElement>('wbCarryExit');
const carryFit=get<HTMLOutputElement>('wbCarryFit');
const carryHint=get<HTMLElement>('wbCarryHint');
const deepLowSegments=8;
let carryKeys:WorkbenchPose[]|null=null;

let workspace='pose';
function openWorkspace(next:string){
 if(next===workspace)return;
 if(workspace==='library'){clearTransferPreview();retireCatalogThumbnails();}
 if(workspace==='test'||workspace==='animate'){endPreview();if(workspace==='test')testCompare.checked=false;if(workspace==='animate')compareToggle.checked=false;refreshReference();resize();applyAndRenderTargets();}
 workspace=next;
 for(const el of document.querySelectorAll<HTMLElement>('[data-workspace-panel]'))el.hidden=el.dataset.workspacePanel!==next;
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-workspace]'))button.setAttribute('aria-pressed',String(button.dataset.workspace===next));
 get<HTMLElement>('wbWorkspaceContent').scrollTop=0;
 if(next==='library')renderCatalogBrowser();
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-workspace]'))button.addEventListener('click',()=>openWorkspace(button.dataset.workspace!));
const scopedKey=()=>poseScopeKey(poseScope.value as PoseScope,edited.preset);
let motionPaused=false;
let motionFilm:LabDistanceMotionCache|null=null,motionTime=0,motionPeak=0,motionPrior:THREE.Vector3[]|null=null,motionBefore:THREE.Vector3[]|null=null;
const editedSlots=new Map<string,WorkbenchPose>();
const editSettings=new Map<string,Pick<SessionEdit,'follow'|'palms'>>();
const recoveryStatus=get<HTMLOutputElement>('wbSessionStatus');
let recoveryTimer:number|undefined,recoveryReady=false;
function collectSession():WorkbenchSession{
 return {version:1,kind:'fieldwork-workbench-session',preset:edited.preset,slot:currentSlot(),selection,fine:fine.checked,reachAssist:reachAssist.checked,edits:Array.from(editedSlots,([key,pose])=>({pose:cloneWorkbenchPose(pose),slot:key.slice(key.lastIndexOf(':')+1) as Handling,...(editSettings.get(key)??{follow:false})}))};
}
function persistSession(){
 if(!recoveryReady)return;
 if(recoveryTimer!==undefined){window.clearTimeout(recoveryTimer);recoveryTimer=undefined;}
 try{localStorage.setItem(WORKBENCH_SESSION_STORAGE,JSON.stringify(collectSession()));recoveryStatus.dataset.warning='false';recoveryStatus.textContent=editedSlots.size?editedSlots.size+' unsaved stance edit(s) recovered locally · not published':'Local recovery up to date';}
 catch{recoveryStatus.dataset.warning='true';recoveryStatus.textContent='Local recovery unavailable · export a workspace backup';}
}
function scheduleRecovery(){if(!recoveryReady)return;if(recoveryTimer!==undefined)window.clearTimeout(recoveryTimer);recoveryTimer=window.setTimeout(persistSession,200);}
function rememberCurrentEdit(){const key=edited.preset+':'+currentSlot();editedSlots.set(key,cloneWorkbenchPose(edited));let palms:SessionEdit['palms'];try{const p=readPalmAngles();palms=[[...p[0]],[...p[1]]];}catch{}editSettings.set(key,{follow:follow.checked,...(palms?{palms}:{})});scheduleRecovery();}
function clearRecoveredEdit(key:string){editedSlots.delete(key);editSettings.delete(key);scheduleRecovery();}
function loadSession(s:WorkbenchSession){editedSlots.clear();editSettings.clear();for(const row of s.edits){const key=row.pose.preset+':'+row.slot;editedSlots.set(key,cloneWorkbenchPose(row.pose));editSettings.set(key,{follow:row.follow,palms:row.palms});}poseSlot.value=s.slot;fine.checked=s.fine;reachAssist.checked=s.reachAssist;restorePreset(s.preset);setSelection(s.selection);scheduleRecovery();}
window.addEventListener('pagehide',persistSession);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistSession();});
function saveRuntimeDraft(){localStorage.setItem(DRAFT_POSE_STORAGE,JSON.stringify(runtimeDraft));scheduleRecovery();}
const libraryKey='fieldwork.operator-pose-library.v2';
let library:PoseLibrary=newPoseLibrary();
try{
 const previous=localStorage.getItem(libraryKey);
 if(previous)library=parsePoseLibrary(previous);
}catch{library=newPoseLibrary();}
let pinnedSource:WorkbenchPose|null=null;
let pinnedStance:{pose:WorkbenchPose;slot:Handling}|null=null;
let reviewedTransfer:StanceTransferPlan|null=null;
const catalogSearch=get<HTMLInputElement>('wbCatalogSearch'),catalogFamily=get<HTMLSelectElement>('wbCatalogFamily'),catalogStatus=get<HTMLSelectElement>('wbCatalogStatus');
const slotLabels:Record<Handling,string>={low:'Low',high:'High',ready:'Ready',point:'Point',ads:'ADS',short:'Short'};
const catalogSlots:Handling[]=['low','high','ready','point','ads','short'];
function stanceQuality(id:string,slot:Handling):'edited'|'tuned'|'generated'|'missing'{
 if(editedSlots.has(id+':'+slot))return 'edited';
 const row=runtimeDraft.poses['weapon:'+id]?.[slot];
 if(row)return row.quality;
 const legacy=slot==='short'?library.entries[id]:undefined;
 if(legacy)return legacy.quality==='generated'?'generated':'tuned';
 return 'missing';
}
function openCatalogPose(id:string,slot:Handling){endPreview();storeEdited();poseSlot.value=slot;restorePreset(id);openWorkspace('pose');notify('Editing '+slot+' · '+id);}
let catalogSignature='';
let thumbnailObserver:IntersectionObserver|null=null,thumbQueue:HTMLImageElement[]=[],thumbBusy=false,thumbGeneration=0;
function retireCatalogThumbnails(){thumbGeneration++;thumbnailObserver?.disconnect();thumbQueue=[];catalogSignature='';}
function paintThumb(img:HTMLImageElement,url:string){img.src=url;img.hidden=false;img.dataset.rendered='true';}
function scheduleCatalogThumbnails(){
 retireCatalogThumbnails();
 const grid=get<HTMLElement>('wbCatalogGrid');
 thumbnailObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const img=entry.target.querySelector<HTMLImageElement>('img[data-thumb]');if(img&&!img.dataset.rendered&&!thumbQueue.includes(img))thumbQueue.push(img);}pumpCatalogThumbnails();},{root:grid,rootMargin:'40px'});
 for(const img of grid.querySelectorAll<HTMLImageElement>('img[data-thumb]')){const cached=thumbnails.read(img.dataset.thumb!);if(cached)paintThumb(img,cached);else thumbnailObserver.observe(img.parentElement!);}
}
function pumpCatalogThumbnails(){if(thumbBusy||workspace!=='library'||!thumbQueue.length)return;const img=thumbQueue.shift()!;if(!img.isConnected){pumpCatalogThumbnails();return;}const generation=thumbGeneration;thumbBusy=true;requestAnimationFrame(()=>{if(generation!==thumbGeneration||workspace!=='library'||!img.isConnected){thumbBusy=false;pumpCatalogThumbnails();return;}void thumbnails.capture(img.dataset.thumb!,workbenchInput).then(url=>{if(url&&generation===thumbGeneration&&img.isConnected)paintThumb(img,url);}).finally(()=>{thumbBusy=false;pumpCatalogThumbnails();});});}
function renderCatalogBrowser(){
 if(workspace!=='library'||!edited)return;
 const q=catalogSearch.value.trim().toLowerCase(),family=catalogFamily.value,quality=catalogStatus.value;
 const rows=PRESET_CATALOG.filter(p=>(!family||p.family===family)&&(!q||(p.name+' '+p.id+' '+p.family).toLowerCase().includes(q))&&(!quality||stanceQuality(p.id,currentSlot())===quality));
 const signature=JSON.stringify([edited.preset,currentSlot(),rows.map(p=>[p.id,...catalogSlots.map(s=>stanceQuality(p.id,s))])]);
 if(signature===catalogSignature)return;catalogSignature=signature;
 const grid=get<HTMLElement>('wbCatalogGrid'),scroll=grid.scrollTop;
 const frag=document.createDocumentFragment();
 for(const p of rows){
  const card=document.createElement('div');card.className='wbCatalogCard'+(p.id===edited.preset?' selected':'');card.dataset.preset=p.id;
  const head=document.createElement('div');head.className='wbCatalogHead';
  const name=document.createElement('button');name.type='button';name.textContent=p.name;name.addEventListener('click',()=>openCatalogPose(p.id,currentSlot()));
  const familyLabel=document.createElement('small');familyLabel.textContent=p.family.toUpperCase()+' · '+p.weapon;head.append(name,familyLabel);
  const slots=document.createElement('div');slots.className='wbCatalogSlots';
  for(const slot of catalogSlots){const state=stanceQuality(p.id,slot);const b=document.createElement('button');b.type='button';b.dataset.quality=state;b.dataset.slot=slot;b.textContent=slotLabels[slot]+' '+({tuned:'✓',generated:'~',edited:'•',missing:'○'}[state]);b.setAttribute('aria-label',p.name+' '+slotLabels[slot]+': '+state);b.setAttribute('aria-pressed',String(p.id===edited.preset&&slot===currentSlot()));b.addEventListener('click',()=>openCatalogPose(p.id,slot));slots.append(b);}
  const thumb=document.createElement('div');thumb.className='wbCatalogThumb';const img=document.createElement('img');img.alt='';img.hidden=true;img.dataset.thumb=p.id;thumb.append(img);head.prepend(thumb);
  card.append(head,slots);frag.append(card);
 }
 grid.replaceChildren(frag);grid.scrollTop=scroll;get<HTMLOutputElement>('wbCatalogCount').textContent=rows.length+' / '+PRESET_CATALOG.length+' weapons · filter status for '+slotLabels[currentSlot()];scheduleCatalogThumbnails();catalogSignature=signature;
}
for(const family of [...new Set(PRESET_CATALOG.map(p=>p.family))].sort()){const o=document.createElement('option');o.value=family;o.textContent=family.toUpperCase();catalogFamily.append(o);}
catalogSearch.addEventListener('input',renderCatalogBrowser);catalogFamily.addEventListener('change',renderCatalogBrowser);catalogStatus.addEventListener('change',renderCatalogBrowser);
function invalidateTransfer(){clearTransferPreview();reviewedTransfer=null;get<HTMLButtonElement>('wbApplyTransfer').disabled=true;get<HTMLOutputElement>('wbTransferReview').textContent='Review the current destinations first.';get<HTMLElement>('wbTransferCandidates').textContent='';}
function makeTransferPlan(){
 if(!pinnedStance)throw Error('Pin a source pose first.');
 const mode=get<HTMLSelectElement>('wbTransferTarget').value;
 const family=PRESET_CATALOG.find(p=>p.id===edited.preset)?.family;
 const targets=mode==='all'?PRESET_CATALOG.map(p=>p.id):mode==='family'?PRESET_CATALOG.filter(p=>p.family===family).map(p=>p.id):[edited.preset];
 return planStanceTransfer(pinnedStance.pose,pinnedStance.slot,runtimeDraft,bundledRuntimePoseLibrary(),targets,get<HTMLInputElement>('wbReplaceStanceGenerated').checked,new Set(editedSlots.keys()),library);
}
get<HTMLButtonElement>('wbPinStance').addEventListener('click',()=>{pinnedStance={pose:cloneWorkbenchPose(edited),slot:currentSlot()};get<HTMLOutputElement>('wbPinnedStance').textContent=edited.preset+' · '+slotLabels[currentSlot()];invalidateTransfer();});
for(const id of ['wbTransferTarget','wbReplaceStanceGenerated'])get<HTMLElement>(id).addEventListener('change',invalidateTransfer);
get<HTMLButtonElement>('wbPlanTransfer').addEventListener('click',()=>guarded(()=>{reviewedTransfer=makeTransferPlan();const ids=Object.keys(reviewedTransfer.entries);get<HTMLOutputElement>('wbTransferReview').textContent=ids.length+' candidates · '+reviewedTransfer.protected.length+' protected · '+reviewedTransfer.skipped.length+' skipped';const host=get<HTMLElement>('wbTransferCandidates');host.replaceChildren();for(const id of ids){const b=document.createElement('button');b.type='button';b.textContent=(PRESET_CATALOG.find(p=>p.id===id)?.name??id)+' · Preview';b.addEventListener('click',()=>guarded(()=>previewTransferCandidate(id)));host.append(b);}get<HTMLButtonElement>('wbApplyTransfer').disabled=ids.length===0;}));
get<HTMLButtonElement>('wbApplyTransfer').addEventListener('click',()=>guarded(()=>{if(!reviewedTransfer)return;const fresh=makeTransferPlan();if(JSON.stringify(fresh)!==JSON.stringify(reviewedTransfer)){invalidateTransfer();throw Error('Destinations changed. Review transfer again.');}const copy=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));const n=applyStanceTransfer(copy,fresh);runtimeDraft=parseRuntimePoseLibrary(JSON.stringify(copy));saveRuntimeDraft();invalidateTransfer();restorePreset(edited.preset);notify('Saved '+n+' generated '+slotLabels[fresh.slot]+' drafts; gameplay unchanged.');}));
function syncCatalog(){
 weaponPicker.replaceChildren();
 const groups=new Map<string,HTMLOptGroupElement>();
 for(const preset of PRESET_CATALOG){
  const groupName=preset.family.toUpperCase();
  let group=groups.get(groupName);
  if(!group){
   group=document.createElement('optgroup');
   group.label=groupName;
   groups.set(groupName,group);weaponPicker.append(group);
  }
  const option=document.createElement('option');
  option.value=preset.id;option.textContent=preset.name;
  group.append(option);
 }
}
function renderLibraryStatus(){
 const entries=Object.values(library.entries);
 const references=entries.filter(e=>e.quality==='reference').length;
 const tuned=entries.filter(e=>e.quality==='tuned').length;
 const generatedCount=entries.filter(e=>e.quality==='generated').length;
 libraryStats.textContent=PRESET_CATALOG.length+
  ' weapons · '+references+' references · '+tuned+
  ' hand-tuned · '+generatedCount+' transferred drafts';
 get<HTMLElement>('wbLibraryDetails').hidden=currentSlot()!=='short';
 const entry=currentSlot()==='short'?library.entries[edited?.preset??'']:undefined;
 const saved=edited?resolveRuntimePose(edited.weapon,activeConfiguration,currentSlot(),runtimeDraft):null;
 const generated=edited&&runtimeDraft.poses['weapon:'+edited.preset]?.[currentSlot()]?.quality==='generated';
 const local=edited&&editedSlots.has(edited.preset+':'+currentSlot());
 const coverage=get<HTMLOutputElement>('wbStanceCoverage');
 const slots=Array.from(poseSlot.options).map(o=>o.value as Handling);
 coverage.textContent=slots.map(slot=>{const saved=edited&&runtimeDraft.poses['weapon:'+edited.preset]?.[slot];const local=edited&&editedSlots.has(edited.preset+':'+slot);return (local?'• ':saved?.quality==='generated'?'~ ':saved?'✓ ':'○ ')+slot.replace('ads','ADS');}).join('  ·  ');
 const statusName=currentSlot()!=='short'?(local?'YOUR EDIT':generated?'TRANSFER DRAFT':saved?(saved.key.startsWith('weapon:')?'SAVED POSE':'INHERITED POSE'):'GAMEPLAY DEFAULT'):
   generated?'TRANSFER DRAFT':entry?.quality==='reference'?'HUMAN REFERENCE':
   entry?.quality==='tuned'?'YOUR TUNED POSE':
   entry?.quality==='generated'?'TRANSFER DRAFT':'GAMEPLAY DEFAULT';
 presetStatus.textContent=statusName;
 const saveButton=get<HTMLButtonElement>('wbSaveSlot');
 saveButton.textContent='Save '+(poseScope.value==='weapon'?'weapon':poseScope.value)+' draft';
 get<HTMLButtonElement>('wbLoadReference').disabled=
  currentSlot()!=='short'||!AUTHORED_SHORT_REFERENCES[edited?.preset??''];
 get<HTMLButtonElement>('wbLoadReference').hidden=currentSlot()!=='short';
 for(const option of Array.from(weaponPicker.options)){
  const row=currentSlot()==='short'?library.entries[option.value]:undefined;
  const preset=PRESET_CATALOG.find(x=>x.id===option.value);
  const saved=runtimeDraft.poses['weapon:'+option.value]?.[currentSlot()];
  const changed=editedSlots.has(option.value+':'+currentSlot());
  const marker=changed?'• ':saved?.quality==='generated'?'~ ':saved?'✓ ':row?.quality==='reference'?'★ ':
   row?.quality==='tuned'?'✓ ':row?'~ ':'';
  const label=marker+(preset?.name??option.value);
  if(option.textContent!==label)option.textContent=label;
 }
 if(edited)weaponPicker.value=edited.preset;
 renderCatalogBrowser();
}
function storeEdited(tuned=false){
 if(!edited)return;
 if(tuned)rememberCurrentEdit();
 if(currentSlot()!=='short'){if(tuned)renderLibraryStatus();return;}
 // Browsing a v3 generated short-stock candidate is not a human edit.
 if(!tuned&&runtimeDraft.poses['weapon:'+edited.preset]?.short?.quality==='generated')return;
 const previous=library.entries[edited.preset];
 library.entries[edited.preset]={pose:cloneWorkbenchPose(edited),
  quality:tuned?'tuned':previous?.quality??'tuned',
  ...(previous?.from?{from:previous.from}:{})};
 renderLibraryStatus();
}
function restorePreset(id:string){
 invalidateTransfer();clearHistory();
 const entry=currentSlot()==='short'?library.entries[id]:undefined;
 const spec=specForPreset(id);
 const saved=resolveRuntimePose(spec.weapon,spec.configuration,currentSlot(),runtimeDraft);
 let inherited:WorkbenchPose|undefined;
 if(saved){const old=getRuntimePoseLibrary();installRuntimePoseLibrary(runtimeDraft);try{const p=authoredRuntimePose(currentSlot(),spec.weapon,spec.configuration);if(p)inherited={...cloneWorkbenchPose(p),preset:id,weapon:spec.weapon};}finally{installRuntimePoseLibrary(old);}}
 const generated=runtimeDraft.poses['weapon:'+id]?.[currentSlot()];
 const recovered=editedSlots.get(id+':'+currentSlot());
 const settings=editSettings.get(id+':'+currentSlot());
 const retained=recovered??(generated?.quality==='generated'?generated.pose:undefined)??inherited??entry?.pose;
 rebaseFromReady(id,retained);
 const contact=resolveRuntimeContacts(spec.weapon,spec.configuration,runtimeDraft);
 if(contact&&!recovered){const c=weaponWorkbenchContacts(edited,activeConfiguration),p=contact.contacts;const add=(v:THREE.Vector3,a:Vec3)=>v.clone().add(new THREE.Vector3(a[0]*c.lengthScale,a[1],a[2]).applyEuler(c.rotation)).toArray() as Vec3;edited.targets.supportHand=add(c.support,p.support);edited.targets.firingHand=add(c.firing,p.firing);}
 get<HTMLInputElement>('wbSupportRotation').value=(settings?.palms?.[0]??contact?.contacts.supportRotation??[0,0,0]).join(',');get<HTMLInputElement>('wbFiringRotation').value=(settings?.palms?.[1]??contact?.contacts.firingRotation??[0,0,0]).join(',');
 follow.checked=settings?.follow??(!!contact||!retained);
 runtimeStatus.textContent=(generated?.quality==='generated'?'Generated draft':saved?.key??'Gameplay default')+' · '+currentSlot()+' · '+(contact?.key??'default contacts');
 applyAndRenderTargets();
 renderLibraryStatus();scheduleRecovery();
}
function sourcePose():WorkbenchPose|'references'{
 if(sourceControl.value==='references')return 'references';
 if(!pinnedSource)throw Error('Capture a source pose first');
 return pinnedSource;
}

const targetNames:Record<Selection,string>={
 stock:'STOCK / BUTTPLATE',
 supportShoulder:'LEFT SHOULDER',
 firingShoulder:'RIGHT SHOULDER',
 supportHand:'LEFT / SUPPORT HAND',
 firingHand:'RIGHT / FIRING HAND',
 supportElbow:'LEFT ELBOW GUIDE',
 firingElbow:'RIGHT ELBOW GUIDE',
 torso:'UPPER BODY ROTATION',
 weaponRotation:'GUN ROTATION'
};
const targetHints:Record<Selection,string>={
 stock:'Separate buttplate handle · drag backward and down to tuck',
 supportShoulder:'Move the anatomical shoulder joint',
 firingShoulder:'Move the anatomical shoulder joint',
 supportHand:'Target wrist · 10 + 10 length-constrained IK',
 firingHand:'Target wrist · 10 + 10 length-constrained IK',
 supportElbow:'Bend guide · solved elbow marker shows actual attainable position',
 firingElbow:'Bend guide · solved elbow marker shows actual attainable position',
 torso:'X side tilt · Y left/right twist · Z forward/back lean (degrees)',
 weaponRotation:'X barrel roll · Y sideways swing · Z muzzle up/down (degrees)'
};
const hintAxes=['X / FWD','Y / UP','Z / RIGHT'];
const colors:Record<WorkbenchTarget,number>={
 stock:0xf7c682,
 supportShoulder:0x75c5d0,firingShoulder:0xdf947b,
 supportHand:0x54babe,firingHand:0xdc8668,
 supportElbow:0xa7dcdd,firingElbow:0xffbd8c
};
const compact=window.innerWidth<640||
 window.matchMedia('(pointer:coarse)').matches;
const renderer=new THREE.WebGLRenderer({
 canvas,antialias:!compact,powerPreference:'low-power',alpha:false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,compact?1.35:2));
renderer.shadowMap.enabled=true;
renderer.setClearColor(0xc4c5bd);
const thumbnails=createWorkbenchThumbnails(renderer);
let renderDirty=true,renderCount=0;
function requestRender(){renderDirty=true;}
const scene=new THREE.Scene();
const camera=new THREE.OrthographicCamera(-36,36,36,-36,.1,700);
camera.position.set(72,54,72);
const orbit=new OrbitControls(camera,canvas);
orbit.target.set(0,27,0);
orbit.enableDamping=true;orbit.dampingFactor=.1;
orbit.minZoom=.45;orbit.maxZoom=4.0;
orbit.addEventListener('change',requestRender);
const hemi=new THREE.HemisphereLight(0xffffff,0x8a968b,2);
scene.add(hemi);
const key=new THREE.DirectionalLight(0xffffff,2.2);
key.position.set(-40,90,50);key.castShadow=true;
key.shadow.mapSize.set(DEFAULT_SHADOW_MAP_SIZE,DEFAULT_SHADOW_MAP_SIZE);
key.shadow.camera.left=-70;key.shadow.camera.right=70;
key.shadow.camera.top=80;key.shadow.camera.bottom=-80;
scene.add(key);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),
 new THREE.MeshStandardMaterial({color:0xadb1ab,roughness:1}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
scene.add(ground);
const grid=new THREE.GridHelper(200,20,0x8b9791,0xb4bbb5);
scene.add(grid);
const rig:OperatorRig=createOperatorRig('rook','blue');
scene.add(rig.root);
let activeConfiguration:WeaponConfiguration|undefined;
let workbenchInput:OperatorPose;
let referenceRig:OperatorRig|null=null;
let transferPreview=false;
function clearTransferPreview(){if(!transferPreview)return;transferPreview=false;get<HTMLButtonElement>('wbEndTransferPreview').hidden=true;get<HTMLOutputElement>('wbTransferPreviewStatus').textContent='';poseOperator(rig,workbenchInput,0);refreshReference();resize();applyAndRenderTargets();}
function previewTransferCandidate(id:string){const candidate=reviewedTransfer?.entries[id];if(!candidate)return;const spec=specForPreset(id);const slot=reviewedTransfer!.slot;const input:OperatorPose={...workbenchInput,weapon:spec.weapon,weaponConfiguration:spec.configuration,equipment:initialEquipmentLoadout(spec.weapon),handlingOverride:slot==='short'?'ready':slot,aiming:slot==='ads',aimBlend:slot==='ads'?1:slot==='point'?.5:0};endPreview();transferPreview=true;poseOperator(rig,input,0);const report=applyWorkbenchPose(rig,candidate,spec.configuration);if(!referenceRig){referenceRig=createOperatorRig('rook','blue');scene.add(referenceRig.root);}withRuntimePosePreview(published,()=>poseOperator(referenceRig!,input,0));referenceRig.root.visible=true;for(const marker of targetMarkers.values())marker.visible=false;for(const marker of solvedMarkers)marker.visible=false;for(const line of armLines)line.visible=false;get<HTMLButtonElement>('wbEndTransferPreview').hidden=false;get<HTMLOutputElement>('wbTransferPreviewStatus').textContent=id+' · candidate / published reference · hand gap '+report.maxContactGap.toFixed(2)+' · reach '+report.maxReachError.toFixed(2);resize();requestRender();}
get<HTMLButtonElement>('wbEndTransferPreview').addEventListener('click',clearTransferPreview);
const compareToggle=get<HTMLInputElement>('wbTimelineCompare');
const testCompare=get<HTMLInputElement>('wbTestCompare');
const transitionFrom=get<HTMLSelectElement>('wbTransitionFrom'),transitionSpeed=get<HTMLSelectElement>('wbTransitionSpeed'),transitionLock=get<HTMLInputElement>('wbTransitionLock');
let transitionSource:WorkbenchPose|null=null;
const motionTimeSlider=get<HTMLInputElement>('wbMotionTime'),motionPauseButton=get<HTMLButtonElement>('wbMotionPause'),motionStepButton=get<HTMLButtonElement>('wbMotionStep');
const comparisonEnabled=()=>transferPreview||compareToggle.checked||testCompare.checked;
const comparisonOffset=new THREE.Vector3();
const bodyPreviewToggle=get<HTMLInputElement>('wbBodyPreview');
let showingBody=false;
let bodyClip:BodyChoreography;
const bodyTime=get<HTMLInputElement>('wbBodyTime');
const bodyChannel=get<HTMLSelectElement>('wbBodyChannel');
const bodyValue=get<HTMLInputElement>('wbBodyValue');
const bodyStatus=get<HTMLOutputElement>('wbBodyStatus');
const bodyAt=()=>Number(bodyTime.value)/1000*bodyClip.duration;
function newBodyClip():BodyChoreography{
 const neutral=Object.fromEntries(BODY_CHANNELS.map(c=>[c,0])) as BodyPose;
 return compileBodyChoreography({version:1,format:'fieldwork-body-choreography',id:'workbench-body',duration:1,mode:'additive',timing:{kind:'event'},mask:BODY_CHANNELS,keys:[{at:0,value:neutral},{at:1,value:neutral}],markers:[]});
}
bodyClip=newBodyClip();
function refreshBodyChannels(){
 const previous=bodyChannel.value;
 bodyChannel.replaceChildren();
 for(const channel of bodyClip.mask){
  const option=document.createElement('option');option.value=channel;option.textContent=channel;bodyChannel.append(option);
 }
 if(bodyClip.mask.includes(previous as BodyChannel))bodyChannel.value=previous;
}
function refreshBodyPreview(){
 requestRender();
 const channel=bodyChannel.value as BodyChannel;
 const sample=sampleBodyPose(bodyClip,bodyAt());
 bodyValue.min=String(-BODY_CHANNEL_LIMITS[channel]);bodyValue.max=String(BODY_CHANNEL_LIMITS[channel]);
 bodyValue.value=String(sample[channel]??0);
 get<HTMLOutputElement>('wbBodyTimeValue').textContent=bodyAt().toFixed(3);
 bodyStatus.textContent=bodyClip.mode+' · '+bodyClip.timing.kind+' · '+bodyClip.keys.length+' keys · '+(bodyClip.markers?.map(m=>m.at.toFixed(3)+' '+m.kind+': '+m.name).join(' · ')||'no notes');
 if(bodyPreviewToggle.checked&&workbenchInput){
  timelinePlaying=false;animate=false;showingBody=true;
  poseOperator(rig,{...workbenchInput,poseDiagnostics:true,workbenchBodyPreview:{pose:sample,mask:bodyClip.mask,mode:bodyClip.mode,weight:1}},0);
  if(sample.elbowLeftOutward||sample.elbowRightOutward){
   const manual=captureWorkbenchPose(rig,edited.weapon,edited.preset,activeConfiguration);
   manual.targets.supportElbow[2]-=sample.elbowLeftOutward??0;
   manual.targets.firingElbow[2]+=sample.elbowRightOutward??0;
   const report=applyWorkbenchPose(rig,manual,activeConfiguration);
   setReport(report);
  }
  for(const marker of targetMarkers.values())marker.visible=false;
  for(const marker of solvedMarkers)marker.visible=false;
  for(const line of armLines)line.visible=false;
  readout.textContent='BODY AUDITION · existing rig and IK; pelvis offsets are limited by reach.';
 }
}
function refreshReference(){
 requestRender();
 if(!comparisonEnabled()||!workbenchInput){if(referenceRig)referenceRig.root.visible=false;return;}
 if(!referenceRig){referenceRig=createOperatorRig('rook','blue');scene.add(referenceRig.root);}
 withRuntimePosePreview(published,()=>poseOperator(referenceRig!,workbenchInput,0));
 if(testCompare.checked&&baseline&&!motionFilm)applyWorkbenchPose(referenceRig,baseline,activeConfiguration);
 referenceRig.root.visible=true;
}

let baseline!:WorkbenchPose;
let edited!:WorkbenchPose;
let selection:Selection='stock';
type EditSnapshot={pose:WorkbenchPose;follow:boolean};
let undoStack:EditSnapshot[]=[],redoStack:EditSnapshot[]=[];
let lastEditGroup='',lastEditTime=0;
const undoButton=get<HTMLButtonElement>('wbUndo'),redoButton=get<HTMLButtonElement>('wbRedo');
function updateHistoryButtons(){undoButton.disabled=undoStack.length===0;redoButton.disabled=redoStack.length===0;}
const snapshot=():EditSnapshot=>({pose:cloneWorkbenchPose(edited),follow:follow.checked});
function checkpoint(group='',force=false){
 const now=performance.now();
 if(force||!group||lastEditGroup!==group||now-lastEditTime>400){
  undoStack.push(snapshot());if(undoStack.length>80)undoStack.shift();redoStack=[];
 }
 lastEditGroup=group;lastEditTime=now;updateHistoryButtons();
}
function clearHistory(){undoStack=[];redoStack=[];lastEditGroup='';updateHistoryButtons();}
function moveHistory(from:EditSnapshot[],to:EditSnapshot[]){
 const next=from.pop();if(!next)return;
 to.push(snapshot());endPreview();edited=cloneWorkbenchPose(next.pose);follow.checked=next.follow;
 lastEditGroup='';refreshSelection();applyAndRenderTargets();storeEdited(true);updateHistoryButtons();
}
undoButton.addEventListener('click',()=>moveHistory(undoStack,redoStack));
redoButton.addEventListener('click',()=>moveHistory(redoStack,undoStack));
window.addEventListener('keydown',event=>{
 if(workspace!=='pose'||!(event.ctrlKey||event.metaKey)||event.altKey||event.key.toLowerCase()!=='z'||(event.target instanceof HTMLElement&&event.target.matches('input,textarea,select,[contenteditable=true]')))return;
 event.preventDefault();event.shiftKey?moveHistory(redoStack,undoStack):moveHistory(undoStack,redoStack);
});
let progress=1;
let animate=false;
let animationTime=0;
let lastTick=0;
const timelineSlider=get<HTMLInputElement>('wbTimelineTime');
const timelineValue=get<HTMLOutputElement>('wbTimelineValue');
const timelineKeys=get<HTMLOutputElement>('wbTimelineKeys');
const timelineStoreKey='fieldwork.operator-choreography-library.v1';
let timeline:WorkbenchChoreography|null=null;
let timelineClock=0,timelinePreview=false,timelinePlaying=false;
const timelineSpeed=get<HTMLSelectElement>('wbTimelineSpeed');
const timelineLoop=get<HTMLInputElement>('wbTimelineLoop');
const timelineIsolation=get<HTMLSelectElement>('wbTimelineIsolation');
const timelineBaseline=get<HTMLInputElement>('wbTimelineBaseline');
const timelineIK=get<HTMLInputElement>('wbTimelineIK');
const savedTimelines:Record<string,WorkbenchChoreography>={};
try{
 const raw=localStorage.getItem(timelineStoreKey);
 if(raw){
  const stored=JSON.parse(raw) as Record<string,unknown>;
  for(const [key,value] of Object.entries(stored)){
   try{
    const clip=readWorkbenchChoreography(JSON.stringify(value));
    if(clip.preset===key)savedTimelines[key]=clip;
   }catch{/* Ignore one invalid previous preview without losing others. */}
  }
 }
}catch{/* Local storage is optional. */}
function refreshTimeline(){
 if(!timeline)return;
 timelineSlider.max=String(Math.round(timeline.duration*1000));
 timelineSlider.value=String(Math.round(timelineClock*1000));
 timelineValue.textContent=timelineClock.toFixed(2)+'s / '+
  timeline.duration.toFixed(2)+'s';
 timelineKeys.textContent='KEYS  '+timeline.keys.map(k=>k.at.toFixed(2)+'s')
  .join(' · ')+'\nMARKERS  '+(timeline.markers?.map(m=>
   m.at.toFixed(2)+'s '+m.kind+': '+m.name).join(' · ')||'none');
 get<HTMLButtonElement>('wbTimelinePlay').textContent=timelinePlaying?
  'PAUSE TIMELINE':'PLAY TIMELINE';
}
function stopTimeline(){
 timelinePlaying=false;timelinePreview=false;
 refreshTimeline();
}
function saveTimeline(){
 if(!timeline)return;
 savedTimelines[timeline.preset]=timeline;
 try{localStorage.setItem(timelineStoreKey,
  JSON.stringify(savedTimelines));}
 catch{notify('Local storage unavailable. Export sequence JSON instead.');}
}
function showTimeline(time:number){
 if(!timeline)return;
 animate=false;
 timelineClock=Math.max(0,Math.min(timeline.duration,time));
 timelinePreview=true;
 refreshTimeline();
 applyAndRenderTargets();
}


const clamps:{position:[number,number];angle:[number,number]}={
 position:[-30,35],angle:[-90,90]
};
const targetMarkers=new Map<WorkbenchTarget,THREE.Mesh>();
const markers=[...WORKBENCH_TARGETS];
for(const name of markers){
 const material=new THREE.MeshBasicMaterial({color:colors[name],
  depthTest:false,transparent:true,opacity:.92});
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1.18,12,10),material);
 mesh.renderOrder=250;mesh.userData.workbenchTarget=name;
 scene.add(mesh);targetMarkers.set(name,mesh);
}
const solvedMarkers=[
 new THREE.Mesh(new THREE.SphereGeometry(.72,10,8),
  new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
   opacity:.83,depthTest:false})),
 new THREE.Mesh(new THREE.SphereGeometry(.72,10,8),
  new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,
   opacity:.83,depthTest:false}))
];
for(const marker of solvedMarkers){
 marker.renderOrder=251;scene.add(marker);
}
const armLines=[0x68b5c2,0xdc997b].map(color=>{
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(
   new Float32Array(12),3));
 const line=new THREE.LineSegments(geometry,
  new THREE.LineBasicMaterial({color,transparent:true,opacity:.8,
   depthTest:false}));
 line.renderOrder=240;scene.add(line);return line;
});
const v=(arr:readonly number[])=>new THREE.Vector3(arr[0],arr[1],arr[2]);
const toLocal=(point:THREE.Vector3)=>rig.chest.worldToLocal(point.clone());
const toWorld=(point:readonly number[])=>rig.chest.localToWorld(v(point));
const round=(value:number)=>Math.round(value*100)/100;
function notify(message:string){status.textContent=message;}
function rebaseFromReady(preset:string,retain?:WorkbenchPose){
 const spec=specForPreset(preset);
 activeConfiguration=spec.configuration;
 const input:OperatorPose={
  x:0,z:0,heading:0,travelYaw:0,seconds:1,stride:0,velocity:0,
  posture:'stand',injury:0,weapon:spec.weapon,
  weaponConfiguration:spec.configuration,equipment:setEquipmentChoice(initialEquipmentLoadout(spec.weapon),'armor',get<HTMLSelectElement>('wbPreviewArmor').value),reload:0,reloadDuration:1.8,
  lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
  aiming:currentSlot()==='ads',firing:false,turning:0,aimBlend:currentSlot()==='ads'?1:currentSlot()==='point'?.5:0,handlingOverride:currentSlot()==='short'?'ready':currentSlot(),
  deterministic:true,poseV3Preview:false,poseV4ReloadPreview:false
 };
 workbenchInput=input;bodyPreviewToggle.checked=false;showingBody=false;
 poseOperator(rig,input,0);
 baseline=captureWorkbenchPose(rig,spec.weapon,preset,spec.configuration);
 transitionSource=null;transitionFrom.value='baseline';
 edited=retain?cloneWorkbenchPose(retain):cloneWorkbenchPose(baseline);
 weaponPicker.value=preset;
 previewSlider.value='100';previewValue.textContent='100%';
 progress=1;animate=false;
 timeline=(currentSlot()==='short'?savedTimelines[preset]:undefined)??
  createWorkbenchChoreography(baseline,edited);
 timelineClock=timeline.duration;
 timelinePlaying=false;timelinePreview=false;
 refreshTimeline();
 get<HTMLButtonElement>('wbAnimate').textContent='PLAY TRANSITION';
 refreshReference();refreshSelection();
 applyAndRenderTargets();
}
function getArray(pose:WorkbenchPose,key:Selection):Vec3{
 return key==='torso'?pose.torso:key==='weaponRotation'?
  pose.weaponRotation:pose.targets[key];
}
function endPreview(keepMotion=false){
 clearCarrySweep();
 if(motionFilm&&!keepMotion){motionFilm=null;motionPaused=false;installRuntimePoseLibrary(published);rig.root.position.set(0,0,0);poseOperator(rig,workbenchInput,0);get<HTMLButtonElement>('wbMotionPlay').textContent='PLAY';syncMotionControls();}
 stopTimeline();
 animate=false;progress=1;previewSlider.value='100';
 previewValue.textContent='100%';
 get<HTMLButtonElement>('wbAnimate').textContent='PLAY TRANSITION';
}
function maybeAssist(key:Selection){if(reachAssist.checked&&(key==='stock'||key==='weaponRotation'||key==='supportHand'||key==='firingHand'))assistWorkbenchReach(edited);}
function updateValue(key:Selection,index:number,numberValue:number){
 if(!Number.isFinite(numberValue))return;
 checkpoint(key+':'+index);
 const offsets=(key==='stock'||key==='weaponRotation')&&follow.checked?currentGripOffsets():null;
 const arr=getArray(edited,key);
 const [min,max]=key==='torso'||key==='weaponRotation'?
  clamps.angle:clamps.position;
 arr[index]=round(Math.max(min,Math.min(max,numberValue)));
 if(offsets)applyGripOffsets(offsets);
 if(key==='supportHand'||key==='firingHand')follow.checked=false;
 maybeAssist(key);
 endPreview(true);syncAxisValues();applyAndRenderTargets();
 storeEdited(true);
}
function syncAxisValues(){
 const array=getArray(edited,selection);
 for(let i=0;i<3;i++){
  const group=xyzControls.children[i];
  if(!group)continue;
  const fields=group.querySelectorAll<HTMLInputElement>('input');
  if(fields.length===2){
   fields[0].value=String(array[i]);
   fields[1].value=String(round(array[i]));
  }
 }
}
function refreshSelection(){
 targetTitle.textContent=targetNames[selection];
 axisHint.textContent=targetHints[selection];
 document.querySelectorAll<HTMLButtonElement>('[data-target]').forEach(b=>{
  b.setAttribute('aria-pressed',String(b.dataset.target===selection));
 });
 const isAngle=selection==='torso'||selection==='weaponRotation';
 const captions=isAngle?(selection==='torso'?
  ['X / SIDE TILT','Y / TWIST','Z / LEAN']:
  ['X / BARREL ROLL','Y / SWIVEL','Z / MUZZLE']):hintAxes;
 const data=getArray(edited,selection);
 xyzControls.replaceChildren();
 for(let i=0;i<3;i++){
  const container=document.createElement('div');
  container.className='xyz';
  const label=document.createElement('label');
  const id='wbAxis'+i;label.htmlFor=id;label.textContent=captions[i];
  const slider=document.createElement('input');
  slider.type='range';slider.id=id;slider.step=fine.checked?(isAngle?'.1':'.01'):(isAngle?'1':'.1');
  slider.min=isAngle?'-90':'-30';slider.max=isAngle?'90':'35';
  slider.value=String(data[i]);
  slider.setAttribute('aria-label',targetNames[selection]+' '+captions[i]);
  const numeric=document.createElement('input');
  numeric.type='number';numeric.step=slider.step;numeric.min=slider.min;
  numeric.max=slider.max;numeric.value=String(round(data[i]));
  numeric.setAttribute('aria-label',captions[i]+' numeric value');
  slider.addEventListener('input',()=>{
   updateValue(selection,i,Number(slider.value));
  });
  numeric.addEventListener('change',()=>{
   updateValue(selection,i,Number(numeric.value));
  });
  const nudge=(direction:number)=>{const button=document.createElement('button');button.type='button';button.className='nudge';button.textContent=direction<0?'−':'+';button.setAttribute('aria-label',(direction<0?'Decrease ':'Increase ')+captions[i]);button.addEventListener('click',()=>updateValue(selection,i,getArray(edited,selection)[i]+direction*Number(slider.step)));return button;};
  container.append(label,slider,nudge(-1),numeric,nudge(1));
  xyzControls.append(container);
 }
}
fine.addEventListener('change',()=>{refreshSelection();scheduleRecovery();});
reachAssist.addEventListener('change',scheduleRecovery);
follow.addEventListener('change',()=>{if(editedSlots.has(edited.preset+':'+currentSlot()))rememberCurrentEdit();});
get<HTMLButtonElement>('wbResetTarget').addEventListener('click',()=>{checkpoint('reset target',true);const offsets=(selection==='stock'||selection==='weaponRotation')&&follow.checked?currentGripOffsets():null;getArray(edited,selection).splice(0,3,...getArray(baseline,selection));if(offsets)applyGripOffsets(offsets);maybeAssist(selection);endPreview();refreshSelection();applyAndRenderTargets();storeEdited(true);notify('Selected target reset.');});
get<HTMLButtonElement>('wbFitReach').addEventListener('click',()=>{checkpoint('fit reach',true);endPreview();const result=assistWorkbenchReach(edited);syncAxisValues();applyAndRenderTargets();storeEdited(true);notify(result.remaining>.001?'Reach still limited; move stock or grip closer.':result.moved>.001?'Shoulder reach adjusted; wrist targets preserved.':'Reach is already within range.');});
function setSelection(key:Selection){
 selection=key;refreshSelection();applyAndRenderTargets();scheduleRecovery();
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-target]')){
 button.addEventListener('click',()=>setSelection(button.dataset.target as Selection));
}
const setReport=(report:WorkbenchReport)=>{
 const fmt=(value:number)=>value.toFixed(2);
 const warning=report.maxReachError>.3||report.maxContactGap>.5;
 readout.dataset.warning=String(warning);
 readout.textContent=(warning?'Check hand contact / reach':'Pose within contact tolerance')+
   '\nSupport hand gap '+fmt(report.support.gripGap)+' · Firing hand gap '+fmt(report.firing.gripGap)+
   (report.maxReachError>.3?'\nMove shoulder or grip closer; arms cannot stretch.':'');
};
function clearCarrySweep(){
 carryKeys=null;
 carryExit.hidden=true;
 carryValue.textContent='';carryFit.textContent='';
 carrySlider.removeAttribute('aria-valuetext');
}
function captureCarrySweep():WorkbenchPose[]{
 const temp=createOperatorRig('rook','blue');
 try{
  if(shortSweep)return withRuntimePosePreview(published,()=>shortSweepStops.map(stop=>{
   poseOperator(temp,{...workbenchInput,handlingOverride:'short',clearanceShortFrom:'ready',
    shortCompression:stop.compression,aiming:false,aimBlend:0},0);
   return captureWorkbenchPose(temp,edited.weapon,edited.preset,activeConfiguration);
  }));
  return withRuntimePosePreview(published,()=>{
   // Sample the actual outboard arc. A single interpolation from fully
   // down to low ready would cut straight across the carrier.
   const deep=Array.from({length:deepLowSegments},(_,i)=>{
    poseOperator(temp,{...workbenchInput,handlingOverride:'low',aiming:false,aimBlend:0,
     progressiveReady:true,clearanceFrom:'ready',clearanceBlend:1-(1-READY_ENDPOINT)*i/deepLowSegments},0);
    return captureWorkbenchPose(temp,edited.weapon,edited.preset,activeConfiguration);
   });
   return deep.concat(carryStops.slice(1).map(stop=>{
   // The extreme stops sample the existing progressive carry path, not a
   // separate pitch-only animation. The ordinary stops are exact lab poses.
   const steep='steep' in stop;
   poseOperator(temp,{...workbenchInput,handlingOverride:stop.slot,
    aiming:stop.slot==='ads',aimBlend:stop.slot==='ads'?1:stop.slot==='point'?.5:0,
    progressiveReady:steep,clearanceFrom:steep?'ready':undefined,
    clearanceBlend:steep?1:undefined},0);
   return captureWorkbenchPose(temp,edited.weapon,edited.preset,activeConfiguration);
   }));
  });
 }finally{temp.dispose();}
}
function sampleCarrySweep():WorkbenchPose|null{
 if(!carryKeys)return null;
 const slider=Number(carrySlider.value);
 const position=shortSweep?slider:slider+(deepLowSegments-1)*Math.min(1,slider);
 const index=Math.min(carryKeys.length-2,Math.floor(position));
 return interpolateWorkbenchContactPose(carryKeys[index],carryKeys[index+1],position-index,activeConfiguration);
}
function showCarrySweep(){
 if(!carryKeys){
  endPreview();
  carryKeys=captureCarrySweep();
  carryExit.hidden=false;
  refreshReference();
  resize();
 }
 const position=Number(carrySlider.value);
 const index=Math.floor(position);
 const phase=position-index;
 const stops=shortSweep?shortSweepStops:carryStops;
 const label=phase===0?stops[index].label:
  stops[index].label+' → '+stops[index+1].label+' · '+Math.round(phase*100)+'%';
 carryValue.textContent=label;
 carrySlider.setAttribute('aria-valuetext',label);
 carryHint.textContent=shortSweep?
  'Ready to published authored short-stock. Live obstacle fitting may differ; your draft is unchanged.':
  'Drag or tap a pose. Uses the selected weapon and published poses; never changes your draft.';
 applyAndRenderTargets();
}
carrySlider.addEventListener('input',()=>guarded(showCarrySweep));
carryStops.forEach((stop,index)=>{
 const button=document.createElement('button');
 button.type='button';button.textContent=stop.label;
 button.addEventListener('click',()=>guarded(()=>{
  if(shortSweep){shortSweep=false;carryKeys=null;carrySlider.max='6';}
  carrySlider.value=String(index);showCarrySweep();
 }));
 get<HTMLElement>('wbCarryMarks').append(button);
});
const shortSweepButton=document.createElement('button');
shortSweepButton.type='button';shortSweepButton.textContent='Short-stock sweep';
shortSweepButton.addEventListener('click',()=>guarded(()=>{
 shortSweep=true;carryKeys=null;carrySlider.max='4';carrySlider.value='0';
 showCarrySweep();
}));
get<HTMLElement>('wbCarryMarks').append(shortSweepButton);
carryExit.addEventListener('click',()=>{endPreview();applyAndRenderTargets();});
function applyAndRenderTargets(){
 requestRender();
 syncGripOffsets();
 if(motionFilm){try{refreshRuntimeAudition();motionPeak=0;motionPrior=null;motionBefore=null;auditionMotion(0);}catch(error){notify(error instanceof Error?error.message:String(error));}return;}
 if(showingBody){bodyPreviewToggle.checked=false;showingBody=false;poseOperator(rig,workbenchInput,0);}
 const shown=sampleCarrySweep()??(timelinePreview&&timeline?
  timelineBaseline.checked?baseline:isolateWorkbenchPose(baseline,sampleWorkbenchChoreography(timeline,timelineClock),timelineIsolation.value as WorkbenchIsolation):
  progress>=.999?edited:
  transitionLock.checked?interpolateWorkbenchContactPose(transitionSource??baseline,edited,progress,activeConfiguration):interpolateWorkbenchPose(transitionSource??baseline,edited,progress));
 let palms:readonly [Vec3,Vec3]|undefined;try{if(!carryKeys)palms=readPalmAngles();}catch{/* retain valid default while user types */}
 const report=applyWorkbenchPose(rig,shown,activeConfiguration,palms);
 rig.root.updateMatrixWorld(true);
 for(const name of markers){
  const mesh=targetMarkers.get(name)!;
  mesh.visible=timelineIK.checked;
  mesh.position.copy(toWorld(shown.targets[name]));
  mesh.scale.setScalar(name===selection?1.35:1);
 }
 for(let index=0;index<2;index++){
  const data=index===0?report.support:report.firing;
  solvedMarkers[index].visible=timelineIK.checked;armLines[index].visible=timelineIK.checked;
  solvedMarkers[index].position.copy(toWorld(data.elbow));
  const shoulder=toWorld(data.shoulder),elbow=toWorld(data.elbow),
    hand=toWorld(data.hand);
  const attr=armLines[index].geometry.getAttribute('position') as
    THREE.BufferAttribute;
  const a=attr.array as Float32Array;
  a.set([...shoulder.toArray(),...elbow.toArray(),
    ...elbow.toArray(),...hand.toArray()]);
  attr.needsUpdate=true;
 }
 setReport(report);
 if(carryKeys)carryFit.textContent='Hand gap '+report.maxContactGap.toFixed(2)+' · reach '+report.maxReachError.toFixed(2);
 get<HTMLOutputElement>('wbTransitionReport').textContent='Hand gap '+report.maxContactGap.toFixed(2)+' · reach error '+report.maxReachError.toFixed(2);
}
const raycaster=new THREE.Raycaster();
const cursor=new THREE.Vector2();
const dragPlane=new THREE.Plane();
const camNormal=new THREE.Vector3();
let dragging:WorkbenchTarget|null=null;
let dragPointer:number|null=null;
const dragStart=new THREE.Vector3(),dragOffset=new THREE.Vector3();
function rayFromPointer(event:PointerEvent){
 const bounds=canvas.getBoundingClientRect();
 cursor.set((event.clientX-bounds.left)/bounds.width*2-1,
   -((event.clientY-bounds.top)/bounds.height*2-1));
 raycaster.setFromCamera(cursor,camera);
}
canvas.addEventListener('pointerdown',event=>{
 if(motionFilm||workspace!=='pose'||dragPointer!==null)return;
 if(event.button!==0&&event.pointerType!=='touch')return;
 rayFromPointer(event);
 const hit=raycaster.intersectObjects([...targetMarkers.values()].filter(m=>m.visible))[0];
 if(!hit)return;
 dragging=hit.object.userData.workbenchTarget as WorkbenchTarget;
 checkpoint('drag',true);
 setSelection(dragging);
 camera.getWorldDirection(camNormal).negate();
 dragPlane.setFromNormalAndCoplanarPoint(camNormal,hit.object.position);
 dragStart.copy(v(edited.targets[dragging]));
 const hitOnPlane=new THREE.Vector3();
 if(raycaster.ray.intersectPlane(dragPlane,hitOnPlane))dragOffset.copy(dragStart).sub(toLocal(hitOnPlane));else dragOffset.set(0,0,0);
 dragPointer=event.pointerId;
 orbit.enabled=false;
 canvas.setPointerCapture(event.pointerId);
 event.preventDefault();event.stopPropagation();
},true);
canvas.addEventListener('pointermove',event=>{
 if(!dragging||event.pointerId!==dragPointer)return;
 rayFromPointer(event);
 const hit=new THREE.Vector3();
 if(raycaster.ray.intersectPlane(dragPlane,hit)){
  const local=toLocal(hit).add(dragOffset);
  if(dragAxis.value!=='free'){const axis=Number(dragAxis.value);for(let i=0;i<3;i++)if(i!==axis)local.setComponent(i,dragStart.getComponent(i));}
  const offsets=dragging==='stock'&&follow.checked?currentGripOffsets():null;
  const values=edited.targets[dragging];
  values[0]=round(Math.max(-30,Math.min(35,local.x)));
  values[1]=round(Math.max(-30,Math.min(35,local.y)));
  values[2]=round(Math.max(-30,Math.min(35,local.z)));
  if(offsets)applyGripOffsets(offsets);
  if(dragging==='firingHand'||dragging==='supportHand')
   follow.checked=false;
  maybeAssist(dragging);
  endPreview();syncAxisValues();applyAndRenderTargets();
  storeEdited(true);
 }
 event.preventDefault();
},true);
function finishDrag(event:PointerEvent){if(event.pointerId!==dragPointer)return;dragging=null;dragPointer=null;orbit.enabled=true;lastEditGroup='';}
canvas.addEventListener('pointerup',finishDrag,true);
canvas.addEventListener('pointercancel',finishDrag,true);
canvas.addEventListener('lostpointercapture',finishDrag,true);
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-view]')){
 button.addEventListener('click',()=>{
  const name=button.dataset.view;
  const distance=105;
  if(name==='front')camera.position.set(0,38,-distance);
  else if(name==='side')camera.position.set(distance,38,0);
  else camera.position.set(70,50,78);
  orbit.target.set(0,25,0);orbit.update();
 });
}
weaponPicker.addEventListener('change',()=>{
 const next=weaponPicker.value;endPreview();storeEdited();
 restorePreset(next);
 notify('Switched weapon. Individual poses retained; no battle changes.');
});
const walk=(delta:number)=>{
 endPreview();const index=PRESET_CATALOG.findIndex(p=>p.id===edited.preset);
 const selected=PRESET_CATALOG[
  (index+delta+PRESET_CATALOG.length)%PRESET_CATALOG.length];
 storeEdited();restorePreset(selected.id);
};
get<HTMLButtonElement>('wbPrev').addEventListener('click',()=>walk(-1));
get<HTMLButtonElement>('wbNext').addEventListener('click',()=>walk(1));
get<HTMLButtonElement>('wbReset').addEventListener('click',()=>{
 checkpoint('reset',true);endPreview();const id=edited.preset;rebaseFromReady(id);
 follow.checked=true;storeEdited(true);
 notify('Reset to the gameplay stance. Saved drafts remain available.');
});
get<HTMLButtonElement>('wbLoadReference').addEventListener('click',()=>{
 const id=edited.preset,original=AUTHORED_SHORT_REFERENCES[id];
 if(!original)return;
 clearRecoveredEdit(id+':short');rebaseFromReady(id,original);
 library.entries[id]={pose:cloneWorkbenchPose(original),
  quality:'reference'};
 follow.checked=false;renderLibraryStatus();
 notify('Exact original '+id+' human reference restored.');
});
get<HTMLButtonElement>('wbCaptureSource').addEventListener('click',()=>{
 storeEdited();pinnedSource=cloneWorkbenchPose(edited);
 sourceControl.value='current';
 sourceStatus.textContent='Captured '+edited.preset+
  ' · stays pinned while you browse';
 notify('Transfer source captured. Pick another weapon to retarget.');
});
sourceControl.addEventListener('change',()=>{
 sourceStatus.textContent=sourceControl.value==='references'?
  'Source: original M4A1 and AKM, selected by family':
  pinnedSource?'Source: pinned '+pinnedSource.preset:
   'Capture a source pose first';
});
get<HTMLButtonElement>('wbApplyAll').addEventListener('click',()=>{
 try{
  storeEdited();
  const seed=sourcePose();
  const {created,skipped}=applyToAllWeapons(
   library,seed,replaceGenerated.checked);
  const current=edited.preset;restorePreset(current);
  const info=created+' weapons seeded / updated; '+skipped+
   ' preserved. Original references and tuned exceptions are protected.';
  bulkStatus.textContent=info;notify(info);
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbTransferSelected').addEventListener('click',()=>{
 try{
  const id=edited.preset,previous=library.entries[id];
  if(previous?.quality==='reference'||previous?.quality==='tuned'){
   notify('Protected pose: select a weapon without hand-tuned edits.');
   return;
  }
  const input=sourcePose(),source=input==='references'?
   referenceForPreset(id):input;
  const transferred=transferPoseToWeapon(source,id);
  library.entries[id]={pose:transferred,quality:'generated',
   from:source.preset};
  restorePreset(id);follow.checked=false;
  notify('Transferred '+source.preset+' → '+id+
   '. Tune its independent grips and elbows as needed.');
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbSnap').addEventListener('click',()=>{
 checkpoint('snap',true);snapWorkbenchHandsToGun(edited,activeConfiguration);if(reachAssist.checked)assistWorkbenchReach(edited);
 follow.checked=true;endPreview();applyAndRenderTargets();
 storeEdited(true);
 if(selection==='firingHand'||selection==='supportHand')refreshSelection();
 notify('Hand targets snapped to the actual rigid weapon grip sockets.');
});

compareToggle.addEventListener('change',()=>{
 refreshReference();camera.zoom=comparisonEnabled()?.45:compact?.93:1.1;camera.updateProjectionMatrix();
});
bodyPreviewToggle.addEventListener('change',()=>{
 if(bodyPreviewToggle.checked)refreshBodyPreview();else applyAndRenderTargets();
});
refreshBodyChannels();refreshBodyPreview();
for(const control of [bodyTime,bodyChannel])control.addEventListener('input',refreshBodyPreview);
get<HTMLButtonElement>('wbBodyNew').addEventListener('click',()=>{bodyClip=newBodyClip();refreshBodyChannels();refreshBodyPreview();});
get<HTMLButtonElement>('wbBodyKey').addEventListener('click',()=>{
 try{
  const channel=bodyChannel.value as BodyChannel;
  if(bodyValue.value.trim()==='')throw Error('Enter a body value');
  bodyClip=upsertWorkbenchBodyKey(bodyClip,bodyAt(),{...sampleBodyPose(bodyClip,bodyAt()),[channel]:Number(bodyValue.value)});
  refreshBodyPreview();
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbBodyRemove').addEventListener('click',()=>{bodyClip=removeWorkbenchBodyKey(bodyClip,bodyAt());refreshBodyPreview();});
get<HTMLButtonElement>('wbBodyMirror').addEventListener('click',()=>{bodyClip=mirrorWorkbenchBodyClip(bodyClip);refreshBodyChannels();refreshBodyPreview();});
get<HTMLButtonElement>('wbBodyImport').addEventListener('click',()=>{
 try{bodyClip=readBodyChoreography(jsonField.value);refreshBodyChannels();refreshBodyPreview();}
 catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbBodyExport').addEventListener('click',()=>{jsonField.value=JSON.stringify(bodyClip,null,2);notify('Body clip JSON exported; no combat change.');});
get<HTMLButtonElement>('wbBodyMarkerAdd').addEventListener('click',()=>{
 try{
  bodyClip=addWorkbenchBodyMarker(bodyClip,bodyAt(),get<HTMLInputElement>('wbBodyMarkerName').value,get<HTMLSelectElement>('wbBodyMarkerKind').value as 'contact'|'cue');
  refreshBodyPreview();
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbBodyCapture').addEventListener('click',()=>{
 if(!showingBody){notify('Enable body audition first.');return;}
 edited=captureWorkbenchPose(rig,edited.weapon,edited.preset,activeConfiguration);
 endPreview();refreshSelection();applyAndRenderTargets();
 notify('Captured displayed upper pose for manual editing. Lower-body channels remain in the body clip.');
});
const bodyStoreKey='fieldwork.workbench-body-clip.v1';
get<HTMLButtonElement>('wbBodySave').addEventListener('click',()=>{
 try{localStorage.setItem(bodyStoreKey,JSON.stringify(bodyClip));notify('Body clip saved locally.');}
 catch{notify('Local storage unavailable; export body JSON instead.');}
});
get<HTMLButtonElement>('wbBodyLoad').addEventListener('click',()=>{
 try{const source=localStorage.getItem(bodyStoreKey);if(!source)throw Error('No saved body clip');bodyClip=readBodyChoreography(source);refreshBodyChannels();refreshBodyPreview();}
 catch(error){notify(error instanceof Error?error.message:String(error));}
});
for(const [id,delta] of [['wbFrameBack',-1],['wbFrameNext',1]] as const){
 get<HTMLButtonElement>(id).addEventListener('click',()=>{
  timelinePlaying=false;
  showTimeline(timelineClock+delta/60);
 });
}
const guides=get<HTMLInputElement>('wbGuides');
guides.addEventListener('change',()=>{timelineIK.checked=guides.checked;applyAndRenderTargets();});
timelineIK.addEventListener('change',()=>{guides.checked=timelineIK.checked;});
for(const control of [timelineIsolation,timelineBaseline,timelineIK]){
 control.addEventListener('change',()=>applyAndRenderTargets());
}
timelineSlider.addEventListener('input',()=>{
 timelinePlaying=false;
 showTimeline(Number(timelineSlider.value)/1000);
});
get<HTMLButtonElement>('wbTimelinePlay').addEventListener('click',()=>{
 if(!timeline)return;
 timelinePlaying=!timelinePlaying;
 if(timelinePlaying){
  if(timelineClock>=timeline.duration-.001)timelineClock=0;
  showTimeline(timelineClock);
  timelinePlaying=true;
 }
 refreshTimeline();
});
get<HTMLButtonElement>('wbTimelineEdit').addEventListener('click',()=>{
 if(!timeline)return;
 edited=cloneWorkbenchPose(sampleWorkbenchChoreography(timeline,timelineClock));
 endPreview();refreshSelection();applyAndRenderTargets();
 notify('Loaded sampled keyframe into the manual editor. Edit, then CAPTURE it.');
});
get<HTMLButtonElement>('wbTimelineCapture').addEventListener('click',()=>{
 if(!timeline)return;
 try{
  timeline=upsertWorkbenchKey(timeline,
   Number(timelineSlider.value)/1000,edited);
  saveTimeline();showTimeline(Number(timelineSlider.value)/1000);
  notify('Captured current edited pose at '+timelineClock.toFixed(2)+'s.');
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbTimelineRemove').addEventListener('click',()=>{
 if(!timeline)return;
 const time=Number(timelineSlider.value)/1000;
 timeline=removeWorkbenchKey(timeline,time);
 saveTimeline();showTimeline(time);
 notify('Removed matching interior key if present. Endpoints stay protected.');
});
get<HTMLButtonElement>('wbCueAdd').addEventListener('click',()=>{
 if(!timeline)return;
 try{
  const name=get<HTMLInputElement>('wbCueName').value.trim();
  const kind=get<HTMLSelectElement>('wbCueKind').value as 'cue'|'contact';
  timeline=addWorkbenchMarker(timeline,
   Number(timelineSlider.value)/1000,kind,name);
  saveTimeline();refreshTimeline();
  notify('Added '+kind+' note: '+name+' (presentation metadata only).');
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbTimelineSave').addEventListener('click',()=>{
 saveTimeline();notify('Saved '+edited.preset+' choreography locally.');
});
get<HTMLButtonElement>('wbTimelineExport').addEventListener('click',()=>{
 if(!timeline)return;
 jsonField.value=JSON.stringify(timeline,null,2);
 notify('Sequence JSON exported below. It is not deployed to combat.');
});
get<HTMLButtonElement>('wbTimelineImport').addEventListener('click',()=>{
 try{
  const loaded=readWorkbenchChoreography(jsonField.value);
  if(loaded.preset!==edited.preset||loaded.keys[0].value.weapon!==edited.weapon)
   throw Error('Sequence weapon/preset must match selected editor model');
  timeline=loaded;saveTimeline();showTimeline(0);
  notify('Imported '+timeline.keys.length+' keyframes for '+edited.preset);
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbTimelineReset').addEventListener('click',()=>{
 timeline=createWorkbenchChoreography(baseline,edited);
 timelineClock=timeline.duration;stopTimeline();refreshTimeline();
 saveTimeline();applyAndRenderTargets();
 notify('Recreated a two-key baseline to edited pose sequence.');
});
function captureTransitionSource(slot:Handling):WorkbenchPose{
 const id=edited.preset,saved=editedSlots.get(id+':'+slot)??runtimeDraft.poses['weapon:'+id]?.[slot]?.pose;
 if(slot===currentSlot())return cloneWorkbenchPose(edited);
 if(saved)return cloneWorkbenchPose(saved);
 const temp=createOperatorRig('workbench-transition','blue');
 try{poseOperator(temp,{...workbenchInput,handlingOverride:slot,aiming:slot==='ads',aimBlend:slot==='ads'?1:slot==='point'?.5:0},0);return captureWorkbenchPose(temp,edited.weapon,id,activeConfiguration);}finally{temp.dispose();}
}
transitionFrom.addEventListener('change',()=>{endPreview();transitionSource=transitionFrom.value==='baseline'?null:captureTransitionSource(transitionFrom.value as Handling);progress=0;previewSlider.value='0';previewValue.textContent='0%';applyAndRenderTargets();});
transitionLock.addEventListener('change',applyAndRenderTargets);
testCompare.addEventListener('change',()=>{refreshReference();resize();if(motionFilm)auditionMotion(0);});
previewSlider.addEventListener('input',()=>{
 if(carryKeys)endPreview();
 stopTimeline();
 animate=false;progress=Number(previewSlider.value)/100;
 previewValue.textContent=previewSlider.value+'%';
 get<HTMLButtonElement>('wbAnimate').textContent='PLAY TRANSITION';
 applyAndRenderTargets();
});
get<HTMLButtonElement>('wbAnimate').addEventListener('click',()=>{
 if(carryKeys)endPreview();
 animate=!animate;
 if(animate)animationTime=Math.acos(1-2*progress)/1.75;
 get<HTMLButtonElement>('wbAnimate').textContent=animate?
  'PAUSE TRANSITION':'PLAY TRANSITION';
});
get<HTMLButtonElement>('wbEnd').addEventListener('click',()=>{
 endPreview();applyAndRenderTargets();
});
function readPalmAngles():readonly [Vec3,Vec3]{
 const rotation=(id:string):Vec3=>{const a=get<HTMLInputElement>(id).value.split(',').map(Number);if(a.length!==3||a.some(x=>!Number.isFinite(x)||Math.abs(x)>180))throw Error('Enter three palm angles between -180 and 180');return a as Vec3;};
 return [rotation('wbSupportRotation'),rotation('wbFiringRotation')];
}
type GripOffsets={support:Vec3;firing:Vec3};
function currentGripOffsets():GripOffsets{
 const c=weaponWorkbenchContacts(edited,activeConfiguration),inverse=new THREE.Quaternion().setFromEuler(c.rotation).invert();
 const offset=(key:'supportHand'|'firingHand',base:THREE.Vector3):Vec3=>{const v=new THREE.Vector3(...edited.targets[key]).sub(base).applyQuaternion(inverse);v.x/=c.lengthScale;return v.toArray() as Vec3;};
 return {support:offset('supportHand',c.support),firing:offset('firingHand',c.firing)};
}
function applyGripOffsets(offsets:GripOffsets){
 const c=weaponWorkbenchContacts(edited,activeConfiguration);
 const point=(base:THREE.Vector3,a:Vec3)=>base.clone().add(new THREE.Vector3(a[0]*c.lengthScale,a[1],a[2]).applyEuler(c.rotation)).toArray() as Vec3;
 edited.targets.supportHand=point(c.support,offsets.support);edited.targets.firingHand=point(c.firing,offsets.firing);
}
function syncGripOffsets(){if(!edited)return;const offsets=currentGripOffsets();get<HTMLInputElement>('wbSupportOffset').value=offsets.support.map(x=>x.toFixed(3)).join(',');get<HTMLInputElement>('wbFiringOffset').value=offsets.firing.map(x=>x.toFixed(3)).join(',');}
function contactRecipe():WeaponContactRecipe{
 const [supportRotation,firingRotation]=readPalmAngles();return {...currentGripOffsets(),supportRotation,firingRotation};
}
for(const [id,side] of [['wbSupportOffset','support'],['wbFiringOffset','firing']] as const)get<HTMLInputElement>(id).addEventListener('change',()=>guarded(()=>{
 const a=get<HTMLInputElement>(id).value.split(',').map(Number);if(a.length!==3||a.some(x=>!Number.isFinite(x)||Math.abs(x)>12))throw Error('Enter three grip offsets between -12 and 12');
 checkpoint('grip offset',true);const offsets=currentGripOffsets();offsets[side]=a as Vec3;applyGripOffsets(offsets);follow.checked=true;endPreview(true);syncAxisValues();applyAndRenderTargets();storeEdited(true);
}));
function storeSlot(library:RuntimePoseLibrary,key:string){library.poses[key]??={};library.poses[key]![currentSlot()]={quality:'tuned',pose:cloneWorkbenchPose(edited)};}
function guarded(fn:()=>void){try{fn();}catch(error){notify(error instanceof Error?error.message:String(error));}}
poseSlot.addEventListener('change',()=>{endPreview();restorePreset(edited.preset);notify('Editing '+currentSlot()+' stance.');});
poseScope.addEventListener('change',()=>renderLibraryStatus());
get<HTMLButtonElement>('wbSaveSlot').addEventListener('click',()=>guarded(()=>{endPreview();storeSlot(runtimeDraft,scopedKey());runtimeDraft=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));saveRuntimeDraft();clearRecoveredEdit(edited.preset+':'+currentSlot());runtimeStatus.textContent='Saved '+scopedKey()+' / '+currentSlot()+' as draft';renderLibraryStatus();notify('Saved '+currentSlot()+' draft · '+poseScope.value+' scope.');}));
get<HTMLButtonElement>('wbSaveContacts').addEventListener('click',()=>guarded(()=>{endPreview();const copy=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));copy.contacts[scopedKey()]=contactRecipe();runtimeDraft=parseRuntimePoseLibrary(JSON.stringify(copy));saveRuntimeDraft();runtimeStatus.textContent='Saved weapon-local contacts · '+scopedKey();}));
get<HTMLButtonElement>('wbRemoveSlot').addEventListener('click',()=>guarded(()=>{endPreview();delete runtimeDraft.poses[scopedKey()]?.[currentSlot()];clearRecoveredEdit(edited.preset+':'+currentSlot());saveRuntimeDraft();restorePreset(edited.preset);}));
get<HTMLButtonElement>('wbPublishRuntime').addEventListener('click',()=>guarded(()=>{endPreview();const validated=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));localStorage.setItem(RUNTIME_POSE_STORAGE,JSON.stringify(validated));published=validated;installRuntimePoseLibrary(published);runtimeStatus.textContent='Published locally. Reload gameplay / Lab to use it.';notify('Runtime library published to this browser; export for a shared release.');}));
get<HTMLButtonElement>('wbRevertRuntime').addEventListener('click',()=>guarded(()=>{endPreview();localStorage.removeItem(RUNTIME_POSE_STORAGE);published=bundledRuntimePoseLibrary();installRuntimePoseLibrary(published);runtimeStatus.textContent='Local publication removed; drafts kept.';}));
get<HTMLButtonElement>('wbExportRuntime').addEventListener('click',()=>guarded(()=>{jsonField.value=JSON.stringify(runtimeDraft,null,2);downloadText(jsonField.value,'fieldwork-runtime-poses-v3.json');notify('Draft runtime library exported; publish or commit separately.');}));
get<HTMLButtonElement>('wbImportRuntime').addEventListener('click',()=>guarded(()=>{endPreview();runtimeDraft=parseRuntimePoseLibrary(jsonField.value);saveRuntimeDraft();editedSlots.clear();editSettings.clear();restorePreset(edited.preset);notify('V3 draft imported, not published.');}));
function refreshRuntimeAudition(){const preview=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));const key=poseScopeKey('weapon',edited.preset);for(const slot of ['ready','ads'] as const){const local=editedSlots.get(edited.preset+':'+slot);if(local){preview.poses[key]??={};preview.poses[key]![slot]={quality:'tuned',pose:cloneWorkbenchPose(local)};}}storeSlot(preview,key);preview.contacts[key]=contactRecipe();installRuntimePoseLibrary(preview);}
for(const id of ['wbSupportRotation','wbFiringRotation'])get<HTMLInputElement>(id).addEventListener('change',()=>guarded(()=>{readPalmAngles();applyAndRenderTargets();storeEdited(true);}));
get<HTMLSelectElement>('wbPreviewArmor').addEventListener('change',()=>{workbenchInput={...workbenchInput,equipment:setEquipmentChoice(initialEquipmentLoadout(edited.weapon),'armor',get<HTMLSelectElement>('wbPreviewArmor').value)};if(!motionFilm){poseOperator(rig,workbenchInput,0);if(carryKeys){carryKeys=null;guarded(showCarrySweep);}else applyAndRenderTargets();}});
get<HTMLSelectElement>('wbMotionTrack').addEventListener('change',()=>{if(motionFilm){motionFilm=new LabDistanceMotionCache(get<HTMLSelectElement>('wbMotionTrack').value as LabTrack);motionTime=0;motionPrior=null;motionBefore=null;}});
get<HTMLButtonElement>('wbMotionPlay').addEventListener('click',()=>guarded(()=>{
 if(motionFilm){endPreview();applyAndRenderTargets();return;}
 endPreview();refreshRuntimeAudition();
 motionFilm=new LabDistanceMotionCache(get<HTMLSelectElement>('wbMotionTrack').value as LabTrack);motionTime=0;motionPaused=false;motionPeak=0;motionPrior=null;motionBefore=null;get<HTMLButtonElement>('wbMotionPlay').textContent='STOP';syncMotionControls();
}));
function syncMotionControls(){motionTimeSlider.disabled=!motionFilm;motionPauseButton.disabled=!motionFilm;motionStepButton.disabled=!motionFilm;motionPauseButton.textContent=motionPaused?'Resume':'Pause';motionTimeSlider.value=String(Math.round(motionTime*1000));get<HTMLOutputElement>('wbMotionTimeValue').textContent=motionTime.toFixed(2)+'s';}
motionPauseButton.addEventListener('click',()=>{if(motionFilm){motionPaused=!motionPaused;syncMotionControls();}});
motionStepButton.addEventListener('click',()=>{if(motionFilm){motionPaused=true;auditionMotion(1/60);syncMotionControls();}});
motionTimeSlider.addEventListener('input',()=>{if(motionFilm){motionPaused=true;motionTime=Number(motionTimeSlider.value)/1000;motionPrior=null;motionBefore=null;auditionMotion(0);syncMotionControls();}});
function auditionMotion(dt:number){
 requestRender();
 if(!motionFilm)return;
 const track=get<HTMLSelectElement>('wbMotionTrack').value as LabTrack;
 motionTime+=dt;if(motionTime>4){motionTime=0;motionPrior=null;motionBefore=null;}
 const {motion:m,feet,state}=motionFilm.sample(motionTime),slot=currentSlot();
 const transitionTrack=track==='ready-to-ads';
 const phase=Math.max(0,Math.min(1,(motionTime-.5)/1.2));
 const rise=phase*phase*(3-2*phase);
 const aim=transitionTrack?rise:slot==='ads'?1:slot==='point'?.5:m.aim;
 rig.root.position.set(m.x,0,m.z);
 const frameInput:OperatorPose={...workbenchInput,deterministic:false,handlingOverride:undefined,handlingIntent:transitionTrack?'engage':slot==='low'?'move':slot==='high'?'stack':slot==='short'?'squeeze':slot==='point'||slot==='ads'?'engage':'hold',friendlyNear:slot==='high'||slot==='low',x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,seconds:motionTime,stride:motionTime*40,velocity:m.speed,posture:m.posture,turning:m.turning,aiming:aim>.3,aimBlend:aim,reload:m.reload,lastDoorAt:m.doorAt,replayFeet:feet,hybridSupport:true,gait:track==='run'?'run':'walk',poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,authoredTransitionPreview:true,authoredHandlingPreview:true,authoredIdlePreview:true,authoredPosturePreview:true,motionImpulse:sampleLabMovementImpulse(track,motionTime),momentumChoreography:sampleLabMomentumChoreography(track,motionTime),poseDiagnostics:true};
 poseOperator(rig,frameInput,dt);
 if(testCompare.checked){
  if(!referenceRig){referenceRig=createOperatorRig('rook','blue');scene.add(referenceRig.root);}
  referenceRig.root.visible=true;referenceRig.root.position.set(m.x,0,m.z);
  withRuntimePosePreview(published,()=>poseOperator(referenceRig!,frameInput,dt));
  referenceRig.root.position.set(0,0,0);referenceRig.root.updateMatrixWorld(true);
 }
 rig.root.position.set(0,0,0);rig.root.updateMatrixWorld(true);
 const points=rig.arms.map(a=>a.lower.position.clone().multiplyScalar(2).sub(a.hand.position));
 if(motionBefore&&motionPrior)for(let i=0;i<2;i++)motionPeak=Math.max(motionPeak,points[i].clone().add(motionBefore[i]).multiplyScalar(.5).distanceTo(motionPrior[i]));
 motionBefore=motionPrior;motionPrior=points;syncMotionControls();
 for(const marker of targetMarkers.values())marker.visible=false;for(const marker of solvedMarkers)marker.visible=false;for(const line of armLines)line.visible=false;
 motionReport.textContent=(testCompare.checked&&referenceRig?.root.visible?'Published reference grip Δ '+referenceRig.gripError.toFixed(2)+' · reach warnings '+referenceRig.arms.filter(a=>a.outOfReach).length+'\n':'')+'Actual gameplay · '+(rig.lastHandling??slot)+' · '+(rig.root.userData.runtimePoseOwner??'fallback')+' · reach warnings '+rig.arms.filter(a=>a.outOfReach).length+' · grip Δ '+rig.gripError.toFixed(2)+' · peak elbow excursion '+motionPeak.toFixed(3)+' · '+((rig.root.userData.runtimePoseWarnings??[]) as string[]).join(', ');
}
const serialized=()=>JSON.stringify({...edited,stance:currentSlot()},null,2);
const exportLibrary=()=>{storeEdited();return JSON.stringify(library,null,2);};
function downloadText(content:string,name:string){
 const blob=new Blob([content],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;link.download=name;
 document.body.append(link);link.click();link.remove();
 URL.revokeObjectURL(url);
}
function importLibrary(content:string){
 const loaded=parsePoseLibrary(content);
 library=loaded;for(const key of editedSlots.keys())if(key.endsWith(':short'))clearRecoveredEdit(key);syncCatalog();
 restorePreset(library.entries[edited.preset]?edited.preset:'ar-m4a1');
 notify('Imported '+Object.keys(library.entries).length+
  ' independent weapon poses. No live gameplay changes.');
}
get<HTMLButtonElement>('wbExportLibrary').addEventListener('click',()=>{
 jsonField.value=exportLibrary();
 notify('Full v2 pose library JSON exported. Copy or download below.');
});
get<HTMLButtonElement>('wbSaveLibrary').addEventListener('click',()=>{
 try{
  localStorage.setItem(libraryKey,exportLibrary());
  notify('All independent weapon poses saved locally.');
 }catch{notify('Storage unavailable. Export library JSON instead.');}
});
get<HTMLButtonElement>('wbLoadLibrary').addEventListener('click',()=>{
 try{
  const saved=localStorage.getItem(libraryKey);
  if(!saved)throw Error('No saved pose library found');
  importLibrary(saved);
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbExport').addEventListener('click',()=>{
 jsonField.value=serialized();notify('Final authored pose JSON shown below.');
});
get<HTMLButtonElement>('wbCopy').addEventListener('click',async()=>{
 jsonField.value=serialized();
 try{
  await navigator.clipboard.writeText(jsonField.value);
  notify('Pose JSON copied. Paste it into ChatGPT for animation integration.');
 }catch{
  openWorkspace('files');jsonField.focus();jsonField.select();
  notify('Select and copy the highlighted JSON from the text field.');
 }
});
const saveKey='fieldwork.operator-pose-workbench.v1';
get<HTMLButtonElement>('wbSave').addEventListener('click',()=>{
 try{
  if(currentSlot()!=='short'){storeSlot(runtimeDraft,scopedKey());runtimeDraft=parseRuntimePoseLibrary(JSON.stringify(runtimeDraft));saveRuntimeDraft();notify('Saved scoped stance draft; not published.');return;}
  storeEdited();
  localStorage.setItem(libraryKey,exportLibrary());
  localStorage.setItem(saveKey,serialized());
  notify('Saved current pose and complete weapon library locally.');
 }catch{notify('Storage unavailable. Copy pose or library JSON instead.');}
});
get<HTMLButtonElement>('wbLoad').addEventListener('click',()=>{
 try{
  if(currentSlot()!=='short'){runtimeDraft=parseRuntimePoseLibrary(localStorage.getItem(DRAFT_POSE_STORAGE)??JSON.stringify(published));editedSlots.clear();editSettings.clear();restorePreset(edited.preset);return;}
  const saved=localStorage.getItem(libraryKey)||
   localStorage.getItem(saveKey);
  if(!saved)throw Error('No saved pose found');
  importPose(saved);
 }catch(error){notify(error instanceof Error?error.message:String(error));}
});
function backupWorkspace():WorkbenchBackup{return {version:1,kind:'fieldwork-workbench-backup',session:collectSession(),draft:runtimeDraft,legacy:library};}
function restoreWorkspace(source:string){
 const backup=readWorkbenchBackup(source);
 if(!window.confirm('Replace your current local pose workspace with this backup? Published gameplay poses will not change.'))return;
 endPreview();runtimeDraft=backup.draft;library=backup.legacy;
 saveRuntimeDraft();localStorage.setItem(libraryKey,JSON.stringify(library));
 loadSession(backup.session);persistSession();openWorkspace('pose');
 notify('Workspace restored · published gameplay unchanged.');
}
get<HTMLButtonElement>('wbExportBackup').addEventListener('click',()=>guarded(()=>{persistSession();jsonField.value=JSON.stringify(backupWorkspace(),null,2);downloadText(jsonField.value,'fieldwork-pose-workspace.json');notify('Workspace backup exported.');}));
get<HTMLButtonElement>('wbImportBackup').addEventListener('click',()=>guarded(()=>restoreWorkspace(jsonField.value)));
function importPose(source:string){
 const parsed:unknown=JSON.parse(source);
 if(parsed&&typeof parsed==='object'&&(parsed as {kind?:string}).kind==='fieldwork-workbench-backup'){restoreWorkspace(source);return;}
 if(parsed&&typeof parsed==='object'&&(parsed as {version?:number}).version===3){runtimeDraft=parseRuntimePoseLibrary(source);saveRuntimeDraft();editedSlots.clear();editSettings.clear();restorePreset(edited.preset);notify('V3 draft imported, not published.');return;}
 if(parsed&&typeof parsed==='object'&&
  (parsed as {version?:number}).version===2){
  importLibrary(source);return;
 }
 const pose=readWorkbenchPose(source);
 if(!PRESET_IDS.has(pose.preset)||
  specForPreset(pose.preset).weapon!==pose.weapon)
  throw Error('Weapon family / preset mismatch');
 storeEdited();
 const declared=(parsed as {stance?:unknown}).stance;
 if(declared!==undefined){
  if(typeof declared!=='string'||!Array.from(poseSlot.options).some(o=>o.value===declared))throw Error('Invalid exported stance');
  poseSlot.value=declared;
 }
 if(currentSlot()==='short')library.entries[pose.preset]={pose:cloneWorkbenchPose(pose),quality:'tuned'};
 clearHistory();rebaseFromReady(pose.preset,pose);
 follow.checked=false;rememberCurrentEdit();renderLibraryStatus();
 notify('Imported '+pose.preset+' / '+currentSlot()+'; other drafts retained.');
}
get<HTMLButtonElement>('wbImport').addEventListener('click',()=>{
 try{importPose(jsonField.value);}
 catch(error){notify(error instanceof Error?error.message:String(error));}
});
get<HTMLButtonElement>('wbDownload').addEventListener('click',()=>{
 const content=jsonField.value||serialized();
 const isBundle=(()=>{try{return JSON.parse(content).version===2;}
  catch{return false;}})();
 downloadText(content,isBundle?'fieldwork-pose-library.json':
  'fieldwork-'+edited.preset+'-pose.json');
 notify(isBundle?'Downloaded all poses.':'Downloaded current pose.');
});
function resize(){
 requestRender();
 const width=Math.max(1,stage.clientWidth),
   height=Math.max(1,stage.clientHeight);
 renderer.setSize(width,height,false);
 const aspect=width/height;
 camera.left=-36*aspect;camera.right=36*aspect;
 camera.top=36;camera.bottom=-36;
 camera.zoom=comparisonEnabled()?.45:compact?.93:1.1;
 camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);
const ro=new ResizeObserver(resize);ro.observe(stage);
function tick(now:number){
 const dt=Math.min(.05,Math.max(0,(now-lastTick)/1000));
 lastTick=now;
 if(timelinePlaying&&timeline){
  const next=advanceWorkbenchClock(timelineClock,dt*Number(timelineSpeed.value),timeline.duration,timelineLoop.checked);
  if(next>=timeline.duration&&!timelineLoop.checked)timelinePlaying=false;
  showTimeline(next);refreshTimeline();
 }
 if(motionFilm&&!motionPaused)auditionMotion(dt*Number(get<HTMLSelectElement>('wbMotionSpeed').value));
 if(animate){
  animationTime+=dt*Number(transitionSpeed.value);
  progress=(1-Math.cos(animationTime*1.75))/2;
  previewSlider.value=String(Math.round(progress*100));
  previewValue.textContent=previewSlider.value+'%';
  applyAndRenderTargets();
 }
 orbit.update();
 if(referenceRig?.root.visible){
  camera.updateMatrixWorld();
  comparisonOffset.setFromMatrixColumn(camera.matrixWorld,0);comparisonOffset.y=0;comparisonOffset.normalize().multiplyScalar(30);
  referenceRig.root.position.copy(comparisonOffset);
 }
 if(renderDirty){renderer.render(scene,camera);renderDirty=false;renderCount++;canvas.dataset.renderCount=String(renderCount);canvas.dataset.drawCalls=String(renderer.info.render.calls);}
 canvas.dataset.ready='true';
 canvas.dataset.workbenchWeapon=edited.weapon;
 canvas.dataset.workbenchTarget=selection;
 canvas.dataset.poseBlend=progress.toFixed(3);
 canvas.dataset.choreographyTime=timelineClock.toFixed(3);
 canvas.dataset.choreographyKeys=String(timeline?.keys.length??0);
 requestAnimationFrame(tick);
}
try{
 syncCatalog();
 let recovered:WorkbenchSession|null=null;
 try{const raw=localStorage.getItem(WORKBENCH_SESSION_STORAGE);if(raw)recovered=readWorkbenchSession(raw);}catch{recoveryStatus.dataset.warning='true';recoveryStatus.textContent='Previous recovery could not be read';}
 if(recovered){loadSession(recovered);}else{restorePreset('ar-m4a1');setSelection('stock');}
 recoveryReady=true;persistSession();
 resize();
 notify(recovered?'Editing session restored. Saved gameplay remains unchanged.':'Choose a weapon and stance. Edit, test, then save a draft.');
 requestAnimationFrame(tick);
}catch(error){
 notify('POSE WORKBENCH FAILED: '+(error instanceof Error?error.message:String(error)));
 readout.textContent='Unable to initialize operator model.';
}
