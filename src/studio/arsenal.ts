import type {ArsenalSavedBuild} from '../arsenal/saved-builds.ts';
import type {GlockRecipe} from '../arsenal/glock-saved-builds.ts';
import type {mountArsenalGallery,ArsenalGalleryOptions} from '../arsenal/gallery-main.ts';
import type {openArsenalWorkbench,ArsenalWorkbenchApplyContext} from '../arsenal/workbench-screen.ts';
import type {openGlockWorkbench,GlockWorkbenchContext} from '../arsenal/glock-workbench.ts';
import type {openM9Inspector} from '../arsenal/m9-inspector.ts';
import type {WorkbenchHandle,WorkbenchMount} from '../arsenal/workbench-surface.ts';
import type {ArsenalRoute,StudioRoute} from './navigation.ts';
import type {StudioWorkspaceMount} from './shell.ts';

type Embedded=Extract<ArsenalGalleryOptions,{embedded:true}>;
type PrimaryOpen=Embedded['openPrimary'];
type SecondaryOpen=Embedded['secondaryOpen'];
export type StudioArsenalPorts=Readonly<{
 /** Mode owner supplies an authorized draft/quote adapter; absence is inspection-only. */
 primaryContext?:(route:ArsenalRoute)=>ArsenalWorkbenchApplyContext|undefined;
 secondaryContext?:(route:ArsenalRoute)=>Omit<GlockWorkbenchContext,'onLibraryChange'>|undefined;
 equipped?:(route:ArsenalRoute)=>{kind:'primary';source:ArsenalSavedBuild}|{kind:'secondary';recipe:GlockRecipe}|null;
 onError?:(error:unknown)=>void;
}>;
type Dependencies=Readonly<{
 gallery:typeof mountArsenalGallery;
 primary:typeof openArsenalWorkbench;
 glock:typeof openGlockWorkbench;
 m9:typeof openM9Inspector;
}>;

/** The existing galleries and workbenches share one Studio workspace.
 * No gameplay authority is granted by mounting or switching a weapon tab. */
export function createStudioArsenal(ports:StudioArsenalPorts,
 deps:Dependencies):StudioWorkspaceMount{
 return (host,initial,actions)=>{
  if(initial.workspace!=='arsenal')throw new Error('Arsenal route required');
  let route=initial,disposed=false,opening=false;
  let active:WorkbenchHandle|null=null;
  const doc=host.ownerDocument;
  const galleryHost=doc.createElement('div');galleryHost.className='fw-studio-arsenal-gallery';
  const editorHost=doc.createElement('div');editorHost.className='fw-studio-arsenal-editor';editorHost.hidden=true;
  const equipped=ports.equipped?doc.createElement('button'):null;
  const scope=ports.equipped?doc.createElement('div'):null;
  if(scope){scope.className='fw-studio-arsenal-scope';host.append(scope);}
  if(equipped){equipped.type='button';equipped.className='fw-studio-equipped-edit';equipped.textContent='EDIT EQUIPPED BUILD';equipped.hidden=true;host.append(equipped);}
  host.append(galleryHost,editorHost);
  let gallery:ReturnType<typeof mountArsenalGallery>;
  function updateEquipped(){
   if(equipped)equipped.hidden=!!active||opening||!route.slot||!route.operatorId||!ports.equipped?.(route);
   if(scope){scope.textContent=route.slot?(route.slot==='primary'?'Primary weapon':'Sidearm')+(active?' · Editing build':' · Browse alternatives'):'Arsenal · Browse saved builds';scope.hidden=!!active;}
  }
  function showGallery(){
   active=null;editorHost.hidden=true;galleryHost.hidden=false;gallery.setVisible(true);updateEquipped();
  }
  function launch(factory:(mount:WorkbenchMount)=>WorkbenchHandle|undefined){
   if(disposed||active||opening)return;
   opening=true;
   const trigger=doc.activeElement as HTMLElement|null;
   const restoreFocus=()=>{if(trigger?.isConnected)trigger.focus();};
   // Keep the initiating control in the document for focus restoration.
   editorHost.hidden=false;gallery.setVisible(false);galleryHost.hidden=true;if(equipped)equipped.hidden=true;
   try{
    const handle=factory({host:editorHost,onClose:()=>{if(!disposed){showGallery();restoreFocus();}}});
    if(!handle){showGallery();restoreFocus();}
    else if(disposed)handle.dispose();else active=handle;
   }catch(error){
    if(!disposed){showGallery();restoreFocus();ports.onError?.(error);}
   }finally{opening=false;updateEquipped();}
  }
  const primary:PrimaryOpen=(source,refresh)=>{
   if(disposed||(route.slot!==null&&route.slot!=='primary'))return;
   const context=route.slot==='primary'&&route.operatorId?ports.primaryContext?.(route):undefined;
   launch(mount=>deps.primary(source,id=>{if(!disposed)refresh(id);},context,mount));
  };
  const secondary:SecondaryOpen={
   glock:(recipe,refresh)=>{
    if(disposed||(route.slot!==null&&route.slot!=='secondary'))return;
    const context=route.slot==='secondary'&&route.operatorId?ports.secondaryContext?.(route):undefined;
    launch(mount=>deps.glock(recipe,{...context,onLibraryChange:()=>{if(!disposed)refresh();}},mount));
   },
   m9:id=>{
    if(disposed||(route.slot!==null&&route.slot!=='secondary'))return;
    launch(mount=>deps.m9(id,mount));
   }
  };
  try{
   gallery=deps.gallery(galleryHost,{embedded:true,initialCategory:route.slot??'primary',initialSaved:route.browseSaved,
    onSelectCategory:category=>!disposed&&!active&&!opening&&(route.slot===null||actions.openArsenal(category)),
    openPrimary:primary,secondaryOpen:secondary});
  }catch(error){scope?.remove();equipped?.remove();galleryHost.remove();editorHost.remove();throw error;}
  function openEquipped(){
   if(disposed||active||opening||!route.slot||!route.operatorId)return;
   const current=ports.equipped?.(route);if(!current)return;
   if(current.kind==='primary'&&route.slot==='primary')primary(current.source,id=>gallery.refreshSavedBuilds?.(id));
   else if(current.kind==='secondary'&&route.slot==='secondary')secondary.glock(current.recipe,()=>gallery.refreshSecondaryBuilds?.());
  }
  equipped?.addEventListener('click',openEquipped);updateEquipped();
  // Explicit operator-slot entry edits the issued build directly when a
  // supported recipe and mode authority are available. Back returns to the
  // same slot's gallery; a general Arsenal entry remains library-only.
  if(initial.slot&&initial.operatorId&&!initial.browseSaved&&ports.equipped?.(initial))openEquipped();
  function retireEditor(){
   const old=active;active=null;
   try{old?.dispose();}finally{if(!disposed)showGallery();}
  }
  return {
   canLeave:()=>!opening&&(active?.canLeave()??true),
   back(){if(!active)return false;active.requestClose();return true;},
   update(next:StudioRoute){
    if(disposed)return;if(next.workspace!=='arsenal')throw new Error('Arsenal route required');
    const changed=route.slot!==next.slot||route.operatorId!==next.operatorId||route.browseSaved!==next.browseSaved;route=next;
    if(changed){retireEditor();gallery.showCategory(route.slot??'primary');if(route.browseSaved){if(route.slot==='secondary')gallery.showSecondarySavedBuilds?.();else gallery.refreshSavedBuilds?.();}updateEquipped();}
   },
   dispose(){
    if(disposed)return;disposed=true;
    try{retireEditor();}finally{try{gallery.dispose();}finally{scope?.remove();equipped?.remove();galleryHost.remove();editorHost.remove();}}
   }
  };
 };
}
