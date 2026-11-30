import {confirmStudioAction} from '../studio/confirmation.ts';
/** Secondary Arsenal gallery: standalone weapon inspection and saved references.
 * Real operator equipment is edited through the shared Quick Play loadout UI.
 */
import * as THREE from 'three';
import {openGlockWorkbench} from './glock-workbench.ts';
import {createArsenalPreviewQueue} from './preview-job-queue.ts';
import {createArsenalGalleryChrome} from './gallery-chrome.ts';
import {createArsenalSavedActionButtons,renderArsenalFilterButtons,
 createArsenalGalleryCard} from './gallery-browser-controls.ts';
import {type GlockCustomization} from '../weapons/geometry/glock-customization.ts';
import {factoryGlockRecipe,loadGlockLibrary,saveGlockLibrary,
 renameGlockSavedBuild,duplicateGlockSavedBuild,deleteGlockSavedBuild,
 type GlockSavedBuild} from './glock-saved-builds.ts';
import {configureGraphicRendererOutput} from '../rendering/graphic-lighting-profile.ts';
import {addArsenalInspectionLighting} from './inspection-lighting.ts';
import {GLOCK_APPEARANCE_REFERENCES,
 type GlockAppearanceId} from '../weapons/geometry/glock-family-silhouettes.ts';
import {isM9AppearanceId,type M9AppearanceId}
 from '../weapons/geometry/beretta-m9-silhouettes.ts';
import {SIDEARM_PREVIEW_REFERENCES,buildSidearmPreview,
 clearSidearmPreview,type SidearmPreviewId}
 from '../weapons/geometry/sidearm-preview.ts';
import {openM9Inspector} from './m9-inspector.ts';

/** Unlike the rifle workbench, never impose a 27-unit minimum distance on a
 * short pistol. Frame the *actual* mesh bounds at the requested aspect ratio.
 */
export function glockPreviewFitDistance(bounds:THREE.Box3,width:number,height:number,
 fit=.84):number{
 if(bounds.isEmpty()||width<=0||height<=0)return 27;
 const size=bounds.getSize(new THREE.Vector3());
 const halfTan=Math.tan(37*Math.PI/360);
 const fill=THREE.MathUtils.clamp(fit,.68,.88);
 const horizontal=size.x/(2*halfTan*(width/height)*fill);
 const vertical=size.y/(2*halfTan*fill);
 return Math.max(17.5,horizontal,vertical)+size.z*.30;
}
class GlockGallerySnapshots{
 private renderer:THREE.WebGLRenderer|null=null;
 private readonly scene=new THREE.Scene();
 private readonly camera=new THREE.PerspectiveCamera(37,2,.1,300);
 private readonly cached=new Map<string,string>();
 private unavailable=false;
 constructor(){addArsenalInspectionLighting(this.scene);}
 render(id:SidearmPreviewId,size:'card'|'hero',
 customization?:GlockCustomization):string|undefined{
  const key=[id,size,JSON.stringify(customization??null)].join('/');
  if(this.cached.has(key))return this.cached.get(key);
  if(this.unavailable)return undefined;
  let model:THREE.Group|null=null;
  try{
   if(!this.renderer){
    this.renderer=new THREE.WebGLRenderer({alpha:false,antialias:false,
     preserveDrawingBuffer:true,powerPreference:'low-power'});
    configureGraphicRendererOutput(this.renderer);
    this.renderer.setPixelRatio(1);
   }
   const width=size==='hero'?960:420,height=size==='hero'?480:210;
   this.renderer.setSize(width,height,false);
   this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
   model=buildSidearmPreview(id,{customization});this.scene.add(model);
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model);
   const center=bounds.getCenter(new THREE.Vector3());
   const distance=glockPreviewFitDistance(bounds,width,height,size==='hero'?.86:.80);
   // D6: card AND hero use the true right-facing side profile shared
   // with primary Arsenal cards. One unchanged renderer/cache path.
   this.camera.position.set(center.x,center.y,center.z+distance);
   this.camera.lookAt(center);this.camera.updateProjectionMatrix();
   this.renderer.render(this.scene,this.camera);
   const encoded=this.renderer.domElement.toDataURL('image/webp',.84);
   if(this.cached.size>32)this.cached.clear();
   this.cached.set(key,encoded);return encoded;
  }catch{
   this.unavailable=true;return undefined;
  }finally{
   if(model){this.scene.remove(model);clearSidearmPreview(id,model);}
  }
 }
 dispose(){
  this.renderer?.dispose();this.renderer?.forceContextLoss();
  this.renderer=null;this.cached.clear();
 }
}

export type SecondaryGalleryOpen=Readonly<{
 glock:(recipe:ReturnType<typeof factoryGlockRecipe>,onLibraryChange:()=>void)=>void;
 m9:(id:M9AppearanceId)=>void;
}>;
export function mountGlockArsenalGallery(open?:SecondaryGalleryOpen):{section:HTMLElement;activate:()=>void;setPaused:(value:boolean)=>void;dispose:()=>void;refreshSavedBuilds:()=>void;showSavedBuilds:()=>void}{
 const {layout:section,heroCopy,heroMedia:feature,heroTitle:modelLabel,heroHint:desc,
  grid:cards,search,filters,count,openWorkbench,
  savedControls:savedActions}=createArsenalGalleryChrome('secondary');
 const renameBox=document.createElement('form');renameBox.className='arsenal-rename-box';renameBox.hidden=true;
 const renameInput=document.createElement('input');renameInput.type='text';renameInput.maxLength=32;renameInput.setAttribute('aria-label','New saved secondary build name');
 const renameSave=document.createElement('button');renameSave.type='submit';renameSave.textContent='SAVE NAME';const renameCancel=document.createElement('button');renameCancel.type='button';renameCancel.textContent='CANCEL';renameBox.append(renameInput,renameSave,renameCancel);const savedFeedback=document.createElement('p');savedFeedback.className='arsenal-saved-feedback';savedFeedback.setAttribute('role','status');heroCopy.append(renameBox,savedFeedback);let renameId:string|null=null;
 renameCancel.addEventListener('click',()=>{renameId=null;renameBox.hidden=true;});
 renameBox.addEventListener('submit',event=>{event.preventDefault();if(disposed||!renameId||renameId!==selectedSavedId)return;const changed=renameGlockSavedBuild(loadGlockLibrary(),renameId,renameInput.value);if(!changed||!saveGlockLibrary(changed)){savedFeedback.textContent='Could not save name';return;}renameId=null;renameBox.hidden=true;renderFilters();renderCards();});
 const renderer=new GlockGallerySnapshots();
 const previewQueue=createArsenalPreviewQueue();
 let observer:IntersectionObserver|null=null;
 let activated=false,disposed=false;
 let selectedSavedId:string|null=null;
 let selectedM9:M9AppearanceId|null=null;
 type GlockFilter='all'|'compact'|'subcompact'|'crossover'|'beretta'|'saved';
 const filterState:{value:GlockFilter}={value:'all'};
 const recipeForSelection=()=>{
  const saved=loadGlockLibrary().builds.find(b=>b.id===selectedSavedId);
  return saved?.recipe??factoryGlockRecipe(selected);
 };
 openWorkbench.addEventListener('click',()=>{
  if(disposed)return;
  if(selectedM9){if(open)open.m9(selectedM9);else openM9Inspector(selectedM9);return;}
  const onLibraryChange=refreshSavedBuilds;
  if(open)open.glock(recipeForSelection(),onLibraryChange);
  else openGlockWorkbench(recipeForSelection(),{onLibraryChange});
 });
 const buttons=new Map<SidearmPreviewId,HTMLButtonElement>();
 let selected:GlockAppearanceId='glock-g19-gen3';
 const display=(host:HTMLElement,id:SidearmPreviewId,
 size:'card'|'hero',customization?:GlockCustomization)=>{
  const source=renderer.render(id,size,customization);
  if(!source){host.textContent='3D preview unavailable';return;}
  const image=document.createElement('img');
  image.src=source;image.alt='';image.decoding='async';
  host.replaceChildren(image);
 };
 const refresh=()=>{
  if(disposed)return;
  const previewId:SidearmPreviewId=selectedM9??selected;
  const reference=SIDEARM_PREVIEW_REFERENCES.find(r=>r.id===previewId)!;
  modelLabel.textContent=reference.name;
  desc.textContent=reference.description+
   (selectedM9?' · ART PREVIEW ONLY — NOT EQUIPPABLE':'');
  openWorkbench.textContent=selectedM9?'INSPECT 3D MODEL':'OPEN WORKBENCH';
  const platform=section.querySelector('.arsenal-glock-platform');
  if(platform)platform.textContent=selectedM9?'BERETTA 92 / CONCEPT':'GLOCK';
  const saved=loadGlockLibrary().builds.find(b=>b.id===selectedSavedId);
  // Give a just-opened tab one paint before its costly hero readback.
  // Priority replaces a prior hero request when selection changes rapidly.
  previewQueue.enqueue(feature,()=>
   display(feature,previewId,'hero',saved?.recipe.customization),true);
  for(const [id,button] of buttons)
   button.setAttribute('aria-pressed',String(id===previewId&&!selectedSavedId));
  for(const button of cards.querySelectorAll<HTMLButtonElement>('[data-glock-saved]'))
   button.setAttribute('aria-pressed',String(button.dataset.glockSaved===selectedSavedId));
  savedActions.hidden=!selectedSavedId;
  savedActions.replaceChildren();if(renameId!==selectedSavedId){renameId=null;renameBox.hidden=true;}
  if(selectedSavedId){
   const saved=loadGlockLibrary().builds.find(b=>b.id===selectedSavedId);
   if(saved){
    const {rename,duplicate,remove}=createArsenalSavedActionButtons();
    rename.addEventListener('click',()=>{
     if(disposed)return;
     renameId=saved.id;renameInput.value=saved.name;renameBox.hidden=false;renameInput.focus();renameInput.select();
    });
    duplicate.addEventListener('click',()=>{
     if(disposed)return;
     const copy=duplicateGlockSavedBuild(loadGlockLibrary(),saved.id);
     if(copy&&saveGlockLibrary(copy.library)){
      selectedSavedId=copy.build.id;renderFilters();renderCards();refresh();
     }
    });
    remove.addEventListener('click',()=>{
     if(disposed)return;
     const erase=()=>{if(saveGlockLibrary(deleteGlockSavedBuild(loadGlockLibrary(),saved.id))){selectedSavedId=null;renderFilters();renderCards();refresh();}else savedFeedback.textContent='Could not delete build';};
     if(open)confirmStudioAction(section,{title:'Delete saved build',message:'Delete '+saved.name+' from the library? Equipped weapons are unchanged.',apply:erase,valid:()=>!disposed&&!section.hidden&&selectedSavedId===saved.id});else if(window.confirm('Delete '+saved.name+'?'))erase();
    });
    savedActions.append(rename,duplicate,remove);
   }
  }
 };
 const filterOptions:readonly (readonly [GlockFilter,string])[]=[
  ['all','ALL'],['compact','G19'],['subcompact','G26'],
  ['crossover','G19X'],['beretta','BERETTA'],['saved','SAVED']
 ];
 const filterMatch=(id:SidearmPreviewId)=>{
  if(filterState.value==='all')return true;
  if(filterState.value==='beretta')return isM9AppearanceId(id);
  if(isM9AppearanceId(id))return false;
  if(filterState.value==='compact')return id==='glock-g19-gen3'||id==='glock-g19-gen5-mos';
  if(filterState.value==='subcompact')return id==='glock-g26';
  if(filterState.value==='crossover')return id==='glock-g19x';
  return false;
 };
 const searchMatch=(id:SidearmPreviewId,name:string)=>{
  const q=search.value.trim().toLowerCase();
  return !q||[id,name,
   SIDEARM_PREVIEW_REFERENCES.find(r=>r.id===id)?.description??'']
   .some(text=>text.toLowerCase().includes(q));
 };
 function renderFilters(){
  if(disposed)return;
  const items=filterOptions.map(([id,label])=>({
   id,name:id==='saved'?label+' · '+loadGlockLibrary().builds.length:label
  }));
  renderArsenalFilterButtons(filters,items,filterState.value,id=>{
   filterState.value=id;renderFilters();renderCards();
  });
 }
 function renderCards(){
  if(disposed)return;
  observer?.disconnect();observer=null;
  cards.replaceChildren();
  previewQueue.pruneDetached();
  buttons.clear();
  const deferred=new Map<Element,()=>void>();
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
     if(disposed||!entry.isIntersecting)continue;
     observer?.unobserve(entry.target);
     const render=deferred.get(entry.target);
     deferred.delete(entry.target);
     if(render)previewQueue.enqueue(entry.target as HTMLElement,render);
    }
   },{rootMargin:'100px'});
  }
  const saved=loadGlockLibrary().builds;
  const shown:({kind:'factory';ref:typeof SIDEARM_PREVIEW_REFERENCES[number]}|
   {kind:'saved';build:GlockSavedBuild})[]=[];
  if(filterState.value!=='saved')for(const ref of SIDEARM_PREVIEW_REFERENCES)
   if(filterMatch(ref.id)&&searchMatch(ref.id,ref.name))
    shown.push({kind:'factory',ref});
  if(filterState.value==='saved')for(const build of saved)
   if(searchMatch(build.recipe.model,build.name))
    shown.push({kind:'saved',build});
  count.textContent=shown.length+
   (filterState.value==='saved'?' SAVED SECONDARIES':' FACTORY CONFIGURATIONS');
  if(!shown.length){
   const empty=document.createElement('p');
   empty.className='arsenal-empty';
   empty.textContent=filterState.value==='saved'?'No saved Glock builds. Use OPEN WORKBENCH to save one.':
    'No matching models. Try another search or filter.';
   cards.append(empty);return;
  }
  for(const choice of shown){
   const ref=choice.kind==='factory'?choice.ref:
    GLOCK_APPEARANCE_REFERENCES.find(r=>r.id===choice.build.recipe.model)!;
   const displayName=choice.kind==='factory'?ref.name:choice.build.name;
   const {button,preview:image}=createArsenalGalleryCard({
    kind:'secondary',name:displayName,
    subtitle:choice.kind==='factory'?(isM9AppearanceId(ref.id)?'BERETTA · ART PREVIEW':'GLOCK'):'SAVED · GLOCK',
    ariaLabel:'Inspect '+displayName,selected:false
   });
   if(choice.kind==='saved')button.dataset.glockSaved=choice.build.id;
   button.addEventListener('click',()=>{
    if(disposed)return;
    if(isM9AppearanceId(ref.id))selectedM9=ref.id;
    else{selected=ref.id;selectedM9=null;}
    selectedSavedId=choice.kind==='saved'?choice.build.id:null;
    refresh();
   });
   cards.append(button);
   if(choice.kind==='factory')buttons.set(ref.id,button);
   // The secondary shares primary's versioned, one-per-frame 3D image
   // scheduling. Offscreen/hidden cards do no GPU work; rapid filter
   // changes retire detached hosts before rendering their stale models.
   const paint=()=>{
    const source=renderer.render(ref.id,'card',
     choice.kind==='saved'?choice.build.recipe.customization:undefined);
    if(!source)return;
    const photo=document.createElement('img');
    photo.src=source;photo.alt='';photo.decoding='async';
    image.replaceChildren(photo);
   };
   if(observer){
    deferred.set(image,paint);observer.observe(image);
   }else previewQueue.enqueue(image,paint);
  }
  refresh();
 }
 search.addEventListener('input',()=>{if(activated)renderCards();});
 // Do not allocate a secondary renderer or paint hidden thumbnails while
 // the primary category is selected on initial Arsenal navigation.
 const activate=()=>{
  if(activated||disposed)return;
  activated=true;
  renderFilters();renderCards(); // also paints the first selected hero
 };
 const dispose=()=>{
  if(disposed)return;
  disposed=true;observer?.disconnect();observer=null;
  previewQueue.dispose();renderer.dispose();buttons.clear();section.remove();
  window.removeEventListener('pagehide',dispose);
 };
 window.addEventListener('pagehide',dispose,{once:true});
 function refreshSavedBuilds(){if(!disposed&&activated){renderFilters();renderCards();}}
 function showSavedBuilds(){if(disposed)return;filterState.value='saved';activate();refreshSavedBuilds();}
 return {section,activate,setPaused:previewQueue.setPaused,dispose,refreshSavedBuilds,showSavedBuilds};
}
