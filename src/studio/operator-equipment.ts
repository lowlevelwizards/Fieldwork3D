import type {CampaignState} from '../campaign-state.ts';
import {createAttachmentBrowser} from '../ui/campaign/attachment-browser.ts';
import {sidearmVariants} from '../ui/campaign/attachment-choice.ts';
import {hasIssuedPrimary,issuedNightVision,type NightVisionModel} from '../equipment-loadouts.ts';
import type {CatalogDisposition} from '../dispatch-campaign-selection.ts';
import {futureAuthorizationList} from '../ui/campaign/catalog-future.ts';
import type {WeaponAttachmentSlot} from '../equipment-weapon-assemblies.ts';
import {memberCarriedPayload} from '../equipment-carried-burden.ts';
import {createShieldEquipmentChoices} from '../ui/shield-equipment-choices.ts';
import type {ShieldModel} from '../equipment-shields.ts';
import {scheduleStudioThumbnails} from './thumbnail-scheduler.ts';
import {confirmStudioAction} from './confirmation.ts';
import {createEquipmentWorkspace} from '../ui/equipment-workspace.ts';
import {captureStudioLabFixture,studioLabFixtureUrl} from '../studio-lab-fixture.ts';
import {INSPECTION_POSES,type InspectionPoseId} from '../operator-inspection-poses.ts';
import type {EquipmentThumbnailTarget,StudioCameraMemory} from '../equipment-preview.ts';
import type {PreviewCarryLocation} from '../equipment-preview-carry-focus.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import {studioClothingCategory,studioIdentityGroup} from './clothes-inspection.ts';
import {recordCamoRecent} from '../operator-material-browser.ts';
import {initialWardrobe} from '../operator-wardrobe-data.ts';
import {familyPreset,type WeaponFamily} from '../equipment-weapon-families.ts';
import {defaultStudioWeaponBrowse,studioWeaponMetadata,studioWeaponOptions,STUDIO_WEAPON_FAMILIES,readStudioWeaponFavorites,writeStudioWeaponFavorites,readStudioSecondaryFavorites,writeStudioSecondaryFavorites,studioSecondaryOptions,type StudioWeaponBrowse} from './weapon-browser.ts';
import {GLOCK_APPEARANCE_REFERENCES} from '../weapons/geometry/glock-family-silhouettes.ts';
import {factoryGlockRecipe,type GlockRecipe} from '../arsenal/glock-saved-builds.ts';
import {captureStudioSecondary} from './secondary-draft.ts';
import {studioContextPose} from './presentation-context.ts';
import {studioComponentFrame,studioDetailCameraChoice} from './component-camera.ts';
import {SQUAD_IDENTIFICATION_COLORS,defaultSquadColor,readSquadColor} from '../operator-squad-color.ts';
import {renderStudioAppearance,clearStudioAppearance} from './appearance-panel.ts';
import type {AppearanceGroup,AppearanceTab} from './appearance-model.ts';
import {studioComponentGroups,studioComponentTabs} from './appearance-component.ts';
import type {StudioRoute} from './navigation.ts';
import type {StudioWorkspaceActions,StudioWorkspaceMount} from './shell.ts';

const STUDIO_GROUPS:readonly {id:string;label:string;slots:readonly LoadoutSlot[]}[]=[
 {id:'weapons',label:'Weapons',slots:['primary']},
 {id:'head',label:'Head',slots:['head']},
 {id:'clothing',label:'Clothing',slots:['top','legs','hands','feet']},
 {id:'armor',label:'Armor',slots:['armor']},
 {id:'gear',label:'Gear',slots:['rig','belt','backpack']},
 {id:'equipment',label:'Equipment',slots:['medical','utility','tactical']}
];
const SLOT_NAMES:Partial<Record<LoadoutSlot,string>>={primary:'Primary',head:'Headwear',top:'Tops',legs:'Trousers',hands:'Gloves',feet:'Footwear',armor:'Armor',rig:'Chest rig',belt:'Belt',backpack:'Backpack',medical:'Medical',utility:'Tools',tactical:'Tactical'};
type Workspace=ReturnType<typeof createEquipmentWorkspace>;
type Member=Parameters<Workspace['mountPreview']>[1]&{squadColor?:string};
type Sources=Parameters<Workspace['mountGallery']>[1]['sources'];
export type StudioEquipmentSnapshot=Readonly<{
 member:Member;sources:Sources;locked:boolean;arsenalDisabled?:boolean;
 thumbnailTarget:(slot:LoadoutSlot,id:string)=>EquipmentThumbnailTarget;
}>;
type PanelMount=(host:HTMLElement,id:string,view:{current:()=>boolean;preview:(member:Member)=>void;thumbnail:(member:Member,valid:()=>boolean)=>Promise<string|null>;inspect:(location:PreviewCarryLocation)=>void;close:(message?:string)=>void})=>{dispose:()=>void;back?:()=>boolean};
export type StudioEquipmentPorts=Readonly<{
 readOperator:(id:string)=>StudioEquipmentSnapshot|null;
 readOriginal?:(id:string)=>Member|null;
 resetAppearance?:(id:string)=>boolean;
 equip:(id:string,slot:LoadoutSlot,itemId:string)=>boolean;
 shield?:Readonly<{catalog?:()=>CatalogDisposition;quote:(id:string,model:ShieldModel|null)=>boolean;choose:(id:string,model:ShieldModel|null)=>boolean}>;
 nightVision?:Readonly<{catalog:(model:NightVisionModel)=>CatalogDisposition;quote:(id:string,model:NightVisionModel|null)=>{ok:boolean;cost?:number};choose:(id:string,model:NightVisionModel|null)=>boolean}>;
 clearOptional?:(id:string,slots?:readonly LoadoutSlot[])=>boolean;
 canClearOptional?:(id:string,slots?:readonly LoadoutSlot[])=>boolean;
 inspection?:boolean;
 identity?:Readonly<{rename:(id:string,name:string)=>boolean;color?:(id:string,color:string)=>boolean;reroll?:(id:string)=>boolean}>;
 onAdvanced?:(id:string)=>void;
 attachments?:Readonly<{read:()=>CampaignState|null;commit:(id:string,slot:WeaponAttachmentSlot,part:string,acquire:boolean)=>boolean}>;
 listOperators?:()=>readonly {id:string;callsign:string;squadColor?:string}[];
 onAutoPack?:(id:string)=>boolean;
 references?:PanelMount;carry?:PanelMount;presets?:PanelMount;
 secondary?:Readonly<{catalog?:(id:string,recipe:GlockRecipe)=>CatalogDisposition;quote:(id:string,recipe:GlockRecipe|null)=>{ok:boolean;reason?:string;autoBelt?:'belt-standard';cost?:number};choose:(id:string,recipe:GlockRecipe|null)=>boolean}>;
 appearance?:Readonly<{groups:(member:Member,slot:LoadoutSlot)=>readonly AppearanceGroup[];choose:(id:string,slot:LoadoutSlot,group:string,choice:string)=>boolean}>;
 history?:Readonly<{read:()=>{undoOperator:string|null;redoOperator:string|null;dirty:boolean};undo:()=>boolean;redo:()=>boolean;reset:()=>boolean}>;
}>;

/** One factory per Studio session. Actual R7.3 preview and gallery are reused;
 * the caller supplies authorized snapshots and domain mutation callbacks. */
export function createStudioOperatorEquipment(ports:StudioEquipmentPorts,
 createWorkspace:()=>Workspace=createEquipmentWorkspace):StudioWorkspaceMount{
 const workspace=createWorkspace();
 const azimuths=new Map<string,number>();
 const zooms=new Map<string,number>();
 const cameras=new Map<string,StudioCameraMemory>();
 const appearanceMemory=new Map<string,{groupId?:string;scroll:Map<string,number>;expanded?:Set<string>}>();
 const itemGroupMemory=new Map<string,string>();
 const weaponBrowseMemory=new Map<string,StudioWeaponBrowse>();
 const expandedWeaponCatalog=new Set<string>();
 const secondaryBrowseMemory=new Map<string,{query:string;favoritesOnly:boolean;expanded:boolean}>();
 const secondaryScroll=new Map<string,number>();
 let secondaryOpen=false,shieldOpen=false,attachmentsOpen=false,nightVisionOpen=false;
 let secondaryTab:'models'|'finish'|'optic'|'light'='models';
 let mounted=false,held=true,identityFace=false,clothesOverride:boolean|null=null,inspectionPoseId:InspectionPoseId='low',inspectionAnimation=true;
 return (host,initial,actions:StudioWorkspaceActions)=>{
  if(initial.workspace!=='operators')throw new Error('Operator route required');
  if(mounted)throw new Error('Equipment workspace already mounted');
  mounted=true;
  const doc=host.ownerDocument;
  const root=doc.createElement('section');root.className='fw-studio-equipment';
  const rail=doc.createElement('nav');rail.className='fw-studio-equipment-zones';rail.setAttribute('aria-label','Equipment categories');
  const previewHost=doc.createElement('div');previewHost.className='fw-studio-equipment-preview';
  const drawer=doc.createElement('div');drawer.className='fw-studio-equipment-drawer';
  // Three snap positions; live drag is bounded by available portrait space.
  const drawerGrip=doc.createElement('button');drawerGrip.type='button';drawerGrip.className='fw-studio-drawer-grip';
  type DrawerSize=0|1|2;
  const sizes=['compact','focused','expanded'] as const;
  let drawerOverride:DrawerSize|null=null,drawerSuggested:DrawerSize=0,dragStart:number|null=null,dragHeight=0,dragHandled=false;
  const currentDrawer=()=>drawerOverride??drawerSuggested;
  const syncDrawer=()=>{const size=currentDrawer();root.dataset.drawerSize=sizes[size];root.dataset.drawerExpanded=String(size!==0);drawerGrip.setAttribute('aria-label','Customization drawer: '+sizes[size]+'. Activate to change size.');};
  const setDrawerSuggested=(expanded:boolean)=>{drawerSuggested=expanded?1:0;syncDrawer();};
  const changeDrawer=(size:number)=>{drawerOverride=Math.max(0,Math.min(2,size)) as DrawerSize;syncDrawer();};
  const viewportHeight=()=>doc.defaultView?.innerHeight??root.clientHeight;
  const dragLimit=(height:number)=>Math.max(120,Math.min(Math.max(120,Math.min(viewportHeight()*.64,viewportHeight()-270)),height));
  const endDrag=()=>{dragStart=null;root.style.removeProperty('--studio-drawer-drag-height');delete root.dataset.drawerDragging;};
  drawerGrip.addEventListener('click',()=>{if(dragHandled){dragHandled=false;return;}changeDrawer((currentDrawer()+1)%3);});
  drawerGrip.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();changeDrawer(currentDrawer()+(e.key==='ArrowUp'?1:-1));}});
  drawerGrip.addEventListener('pointerdown',e=>{dragStart=e.clientY;dragHeight=drawer.getBoundingClientRect().height;dragHandled=false;drawerGrip.setPointerCapture?.(e.pointerId);});
  drawerGrip.addEventListener('pointermove',e=>{if(dragStart===null)return;const delta=dragStart-e.clientY;if(Math.abs(delta)<8&&!dragHandled)return;dragHandled=true;root.dataset.drawerDragging='true';root.style.setProperty('--studio-drawer-drag-height',dragLimit(dragHeight+delta)+'px');});
  drawerGrip.addEventListener('pointerup',e=>{if(dragStart!==null){const delta=dragStart-e.clientY;if(Math.abs(delta)>22){const step=Math.abs(delta)>viewportHeight()*.22?2:1;changeDrawer(currentDrawer()+Math.sign(delta)*step);dragHandled=true;}endDrag();}});
  drawerGrip.addEventListener('pointercancel',()=>{endDrag();dragHandled=false;});
  drawerGrip.addEventListener('lostpointercapture',()=>{if(dragStart!==null)endDrag();});
  const drawerBody=doc.createElement('div');drawerBody.className='fw-studio-drawer-body';
  drawer.append(drawerGrip,drawerBody);syncDrawer();
  const drawerHeader=doc.createElement('div');drawerHeader.className='fw-studio-drawer-header';drawer.insertBefore(drawerHeader,drawerBody);
  const subnav=doc.createElement('nav');subnav.className='fw-studio-subcategories';subnav.setAttribute('aria-label','Equipment subcategories');drawerHeader.append(subnav);
  const groupMemory=new Map<string,LoadoutSlot>();
  const tabs=ports.appearance?doc.createElement('nav'):null;
  const itemPicker=ports.appearance?doc.createElement('nav'):null;
  if(itemPicker){itemPicker.className='fw-studio-appearance-picker';itemPicker.setAttribute('aria-label','Item category');itemPicker.hidden=true;}
  const itemHost=doc.createElement('div');itemHost.className='fw-studio-item-host';
  const weaponFilters=doc.createElement('nav');weaponFilters.className='fw-studio-weapon-filters';weaponFilters.setAttribute('aria-label','Browse weapons');weaponFilters.hidden=true;
  let storage:Storage|undefined;try{storage=doc.defaultView?.localStorage;}catch{/* private browser */}
  const weaponFavorites=readStudioWeaponFavorites(storage);
  const validSecondaryIds=new Set<string>(GLOCK_APPEARANCE_REFERENCES.map(m=>m.id));
  const secondaryFavorites=readStudioSecondaryFavorites(storage,validSecondaryIds);
  const appearanceHost=tabs?doc.createElement('div'):null;
  if(tabs&&appearanceHost){tabs.className='fw-studio-drawer-tabs';tabs.setAttribute('aria-label','Customization options');
   itemHost.className='fw-studio-item-host';appearanceHost.className='fw-studio-appearance-host';drawerHeader.append(tabs);drawerBody.append(weaponFilters,itemHost,appearanceHost);if(itemPicker)drawerHeader.insertBefore(itemPicker,tabs);}
  if(!tabs)drawerBody.append(weaponFilters,itemHost);
  const tabMemory=new Map<string,AppearanceTab>();
  let panelGeneration=0;
  let retireSecondaryThumbs:(()=>void)|null=null;
  const clearSecondaryThumbs=()=>{retireSecondaryThumbs?.();retireSecondaryThumbs=null;};
  const referenceHost=ports.references||ports.carry||ports.presets?doc.createElement('div'):null;
  if(referenceHost){referenceHost.className='fw-studio-reference-host';referenceHost.hidden=true;drawerBody.append(referenceHost);}
  let referenceActive=false,referenceSession:{dispose:()=>void;back?:()=>boolean}|null=null,referenceGeneration=0;
  const note=doc.createElement('p');note.setAttribute('role','status');note.hidden=true;
  let libraryHeader:HTMLElement|null=null;
  const identity=doc.createElement('div');identity.className='fw-studio-equipment-identity';
  let identityOpen=false;
  const dot=(color:string)=>{const span=doc.createElement('span');span.className='fw-studio-operator-dot';span.style.backgroundColor=color;span.setAttribute('aria-hidden','true');return span;};
  const colorMenu=doc.createElement('div');colorMenu.className='fw-studio-color-menu';colorMenu.hidden=true;
  const colorToggle=doc.createElement('button');colorToggle.type='button';colorToggle.className='fw-studio-color-toggle';colorToggle.setAttribute('aria-label','Operator identification color');colorToggle.setAttribute('aria-expanded','false');
  const setColorOpen=(open:boolean)=>setPopup(open?'color':popup==='color'?null:popup);
  if(ports.identity?.color){identity.append(colorToggle,colorMenu);colorToggle.addEventListener('click',()=>{if(!disposed&&!referenceActive&&!comparing&&snapshot&&!snapshot.locked){setColorOpen(colorMenu.hidden);}});
   for(const [i,color] of SQUAD_IDENTIFICATION_COLORS.entries()){const b=doc.createElement('button');b.type='button';b.dataset.squadColor=color;b.setAttribute('aria-label',['Blue','Olive','Rose','Green','Purple','Tan'][i]);b.append(dot(color));b.addEventListener('click',()=>{if(disposed||referenceActive||comparing||!snapshot||snapshot.locked)return;const id=snapshot.member.id;setColorOpen(false);if(ports.identity?.color?.(id,color))refresh();});colorMenu.append(b);}
  }
  const roster=ports.listOperators?doc.createElement('details'):null;
  const rosterTitle=doc.createElement('summary'),rosterChoices=doc.createElement('div');
  if(roster){roster.className='fw-studio-roster';rosterTitle.setAttribute('aria-label','Select operator');rosterChoices.className='fw-studio-roster-choices';roster.append(rosterTitle,rosterChoices);identity.append(roster);}
  const operatorMenu=doc.createElement('div');operatorMenu.className='fw-studio-operator-menu';operatorMenu.hidden=true;
  const operatorMenuToggle=doc.createElement('button');operatorMenuToggle.type='button';operatorMenuToggle.textContent='•••';operatorMenuToggle.setAttribute('aria-label','Operator actions');operatorMenuToggle.setAttribute('aria-expanded','false');
  const setOperatorMenu=(open:boolean)=>setPopup(open?'actions':popup==='actions'?null:popup);
  operatorMenuToggle.addEventListener('click',()=>{setOperatorMenu(operatorMenu.hidden);});
  if(ports.identity||ports.history||ports.references||ports.carry||ports.presets||ports.resetAppearance||ports.clearOptional)identity.append(operatorMenuToggle,operatorMenu);
  const identityActions=doc.createElement('div');identityActions.className='fw-studio-identity-actions';
  const identityButtons:HTMLButtonElement[]=[];
  if(ports.identity){
   const rename=doc.createElement('button');rename.type='button';rename.textContent='✎';rename.setAttribute('aria-label','Rename operator');rename.className='fw-studio-rename';
   rename.addEventListener('click',()=>{if(disposed||referenceActive||comparing||!snapshot||snapshot.locked)return;
    const id=snapshot.member.id,name=ports.listOperators?.().find(o=>o.id===id)?.callsign??id;
    setPopup(null);
    const dialog=doc.createElement('dialog');dialog.className='fw-studio-dialog';dialog.setAttribute('aria-label','Rename operator');
    const form=doc.createElement('form');const label=doc.createElement('label');label.textContent='Operator callsign';
    const input=doc.createElement('input');input.type='text';input.value=name;input.maxLength=24;input.required=true;input.autocomplete='off';label.append(input);
    const buttons=doc.createElement('div');buttons.className='fw-studio-dialog-actions';
    const cancel=doc.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.addEventListener('click',()=>dialog.close());
    const apply=doc.createElement('button');apply.type='submit';apply.textContent='Rename';buttons.append(cancel,apply);form.append(label,buttons);dialog.append(form);
    dialog.addEventListener('close',()=>{dialog.remove();if(rename.isConnected)rename.focus({preventScroll:true});},{once:true});
    form.addEventListener('submit',event=>{event.preventDefault();const next=input.value.trim();if(!next){input.focus();return;}dialog.close();if(disposed||referenceActive||comparing||snapshot?.member.id!==id||snapshot.locked)return;const ok=ports.identity?.rename(id,next);refresh();if(!ok)setNote('Callsign unchanged or unavailable.');});
    root.append(dialog);dialog.showModal();input.focus();input.select();
   });
   identity.insertBefore(rename,operatorMenuToggle);identityButtons.push(rename);
   if(ports.identity.reroll){const reroll=doc.createElement('button');reroll.type='button';reroll.textContent='REROLL';
    reroll.addEventListener('click',()=>{if(!disposed&&!referenceActive&&!comparing&&snapshot&&!snapshot.locked&&ports.identity?.reroll?.(snapshot.member.id))refresh();});
    identityActions.append(reroll);identityButtons.push(reroll);
   }
   operatorMenu.append(identityActions);
  }
  const identityButton=ports.appearance?doc.createElement('button'):null;
  if(identityButton){identityButton.type='button';identityButton.className='fw-studio-identity-toggle';identityButton.textContent='Identity';identityButton.setAttribute('aria-pressed','false');identity.insertBefore(identityButton,operatorMenuToggle.parentNode===identity?operatorMenuToggle:null);identityButton.addEventListener('click',()=>{if(disposed||referenceActive||comparing||!snapshot||!snapshot.sources.has('head'))return;identityOpen=!identityOpen;clothesOverride=null;drawerOverride=null;setPopup(null);workspace.retireGallery();gallery=null;showCategory();});}
  const historyControls=doc.createElement('div');historyControls.className='fw-studio-history';
  const history=ports.history;
  const historyAction=(label:string,run:()=>boolean)=>{
   const button=doc.createElement('button');button.type='button';button.textContent=label;
   button.addEventListener('click',()=>{if(!disposed&&!referenceActive&&!comparing&&run())refresh();});
   historyControls.append(button);return button;
  };
  const undo=history?historyAction('UNDO',history.undo):null;
  const redo=history?historyAction('REDO',history.redo):null;
  const reset=history?doc.createElement('button'):null;
  if(reset&&history){reset.type='button';reset.textContent='RESET ALL';reset.addEventListener('click',()=>{if(disposed||referenceActive||comparing||reset.disabled)return;confirmStudio('Reset all changes','Discard all unapplied operator changes and restore the original configuration.',()=>{if(history.reset())refresh();},()=>!referenceActive&&!comparing&&!reset.disabled);});historyControls.append(reset);}
  if(history)operatorMenu.append(historyControls);
  const restoreLook=ports.resetAppearance?doc.createElement('button'):null;
  if(restoreLook){restoreLook.type='button';restoreLook.textContent='Restore saved appearance';restoreLook.disabled=true;operatorMenu.append(restoreLook);
   restoreLook.addEventListener('click',()=>{if(disposed||referenceActive||comparing||!snapshot||snapshot.locked||restoreLook.disabled)return;
    const id=snapshot.member.id;confirmStudio('Restore saved appearance','Equipped items, inventory and other operators will be kept.',()=>{const ok=ports.resetAppearance?.(id);refresh();if(!ok)setNote('Saved appearance is unavailable for the current equipment.');},()=>!referenceActive&&!comparing&&snapshot?.member.id===id&&!snapshot.locked);
   });}
  if(ports.clearOptional){const clear=doc.createElement('button');clear.type='button';clear.textContent='Unequip optional gear';operatorMenu.append(clear);clear.addEventListener('click',()=>{if(disposed||referenceActive||comparing||!snapshot||snapshot.locked)return;const id=snapshot.member.id;confirmStudio('Unequip optional gear','Required clothing, primary weapon and footwear stay equipped. If the remaining storage cannot fit supplies, nothing changes.',()=>{const ok=ports.clearOptional?.(id);refresh();if(!ok)setNote('No removable gear or remaining storage cannot fit equipment.');},()=>!referenceActive&&!comparing&&snapshot?.member.id===id&&!snapshot.locked);});}
  let libraryChoice:'presets'|'references'=ports.presets?'presets':'references';
  const libraryButton=ports.references||ports.presets?doc.createElement('button'):null;
  if(libraryButton){libraryButton.type='button';libraryButton.textContent='LIBRARY';operatorMenu.append(libraryButton);libraryButton.addEventListener('click',()=>{if(!referenceActive)openReference(libraryChoice);});}
  const carryButton=ports.carry?doc.createElement('button'):null;
  if(carryButton){carryButton.type='button';carryButton.textContent='Carried Equipment';operatorMenu.append(carryButton);carryButton.addEventListener('click',()=>{if(!referenceActive)openReference('carry');});}
  function updateHistory(){
   if(!history||!undo||!redo||!reset)return;
   const state=history.read();
   const name=(id:string|null)=>ports.listOperators?.().find(m=>m.id===id)?.callsign??id??'';
   undo.disabled=!state.undoOperator;redo.disabled=!state.redoOperator;
   reset.disabled=!state.dirty&&!state.undoOperator&&!state.redoOperator;
   undo.textContent='UNDO';redo.textContent='REDO';
   undo.setAttribute('aria-label',state.undoOperator?'UNDO '+name(state.undoOperator):'UNDO');
   redo.setAttribute('aria-label',state.redoOperator?'REDO '+name(state.redoOperator):'REDO');
   undo.title=state.undoOperator?'Undo change to '+name(state.undoOperator):'Nothing to undo';
   redo.title=state.redoOperator?'Redo change to '+name(state.redoOperator):'Nothing to redo';
  }
  const viewControls=doc.createElement('div');viewControls.className='fw-studio-view-controls';
  const debugView=new URLSearchParams(doc.defaultView?.location.search??'').get('studioDebug')==='1';
  const viewToggle=doc.createElement('button');viewToggle.type='button';viewToggle.textContent='View';viewToggle.setAttribute('aria-expanded','false');viewToggle.hidden=!debugView;
   const viewMenu=doc.createElement('div');viewMenu.className='fw-studio-view-menu';viewMenu.hidden=true;
   const setViewOpen=(open:boolean)=>setPopup(open?'view':popup==='view'?null:popup);
   viewToggle.addEventListener('click',()=>setViewOpen(viewMenu.hidden));
   type Popup='color'|'roster'|'actions'|'view';
   let popup:Popup|null=null;
   function setPopup(next:Popup|null){popup=next;colorMenu.hidden=next!=='color';colorToggle.setAttribute('aria-expanded',String(next==='color'));if(roster)roster.open=next==='roster';rosterTitle.setAttribute('aria-expanded',String(next==='roster'));operatorMenu.hidden=next!=='actions';operatorMenuToggle.setAttribute('aria-expanded',String(next==='actions'));viewMenu.hidden=next!=='view';viewToggle.setAttribute('aria-expanded',String(next==='view'));}
   rosterTitle.addEventListener('click',e=>{e.preventDefault();if(!disposed&&!referenceActive&&!comparing)setPopup(popup==='roster'?null:'roster');});
   function confirmStudio(title:string,message:string,apply:()=>void,valid:()=>boolean=()=>!disposed){
    const trigger=doc.activeElement instanceof HTMLElement?doc.activeElement:null;setPopup(null);
    confirmStudioAction(root,{title,message,apply,valid:()=>!disposed&&valid(),trigger:trigger?.closest('[hidden]')?operatorMenuToggle:trigger});
   }
   const outsidePopup=(e:PointerEvent)=>{if(!popup)return;const path=e.composedPath();const elements=[colorToggle,colorMenu,roster,operatorMenuToggle,operatorMenu,viewToggle,viewMenu];if(!elements.some(el=>el&&path.includes(el)))setPopup(null);};
   doc.addEventListener('pointerdown',outsidePopup,true);
   const escapePopup=(event:KeyboardEvent)=>{if(event.key!=='Escape'||!popup||root.querySelector('dialog[open]'))return;const previous=popup;setPopup(null);(previous==='color'?colorToggle:previous==='roster'?rosterTitle:previous==='actions'?operatorMenuToggle:viewToggle).focus({preventScroll:true});event.preventDefault();event.stopPropagation();};
   doc.addEventListener('keydown',escapePopup,true);
   viewControls.append(viewToggle,viewMenu);
   const viewAction=(label:string,run:()=>void)=>{
   const button=doc.createElement('button');button.type='button';button.textContent=label;
   button.addEventListener('click',()=>{if(!disposed)run();});viewMenu.append(button);return button;
  };
  if(debugView){
  viewAction('↶',()=>workspace.preview?.rotateBy(-45)).setAttribute('aria-label','Rotate left');
  viewAction('↷',()=>workspace.preview?.rotateBy(45)).setAttribute('aria-label','Rotate right');
  viewAction('−',()=>workspace.preview?.zoomBy(.85)).setAttribute('aria-label','Zoom out');
  viewAction('+',()=>workspace.preview?.zoomBy(1.18)).setAttribute('aria-label','Zoom in');
  // The posed rig's heading zero points along world +X (the canonical
  // authoring -Z axis is rotated by the legacy compatibility frame).
  viewAction('Front',()=>workspace.preview?.setAzimuth(0));
  viewAction('Side',()=>workspace.preview?.setAzimuth(Math.PI/2));
  viewAction('Back view',()=>workspace.preview?.setAzimuth(Math.PI));
  }
  const resetCamera=doc.createElement('button');resetCamera.type='button';resetCamera.textContent='↺';resetCamera.setAttribute('aria-label','Reset camera');resetCamera.addEventListener('click',()=>{const p=workspace.preview;if((referenceActive||comparing)&&p){fitReferencePreview(p);return;}if(selected){focusComponent(selected,activeCameraComponent,activeCameraDetail,true);}else{p?.resetZoom();p?.refitStudioCamera();p?.orbitStudioTo(.72);p?.focusOn('full');}});viewControls.append(resetCamera);
  
  const clothesToggle=doc.createElement('button');clothesToggle.type='button';
  const clothesActive=()=>!referenceActive&&!comparing&&(clothesOverride??(identityFace||studioClothingCategory(route.category)));
  const contextPose=()=>debugView?inspectionPoseId:studioContextPose(referenceActive||comparing?null:route.category as LoadoutSlot|null);
  const contextSidearm=()=>!identityOpen&&!referenceActive&&!comparing&&route.category==='primary'&&secondaryOpen;
  const syncIdleVariation=()=>{const available=!debugView&&!identityOpen&&!referenceActive&&!comparing;const weapon=available&&route.category==='primary'&&!secondaryOpen;workspace.preview?.setStudioIdleVariation(available&&(route.category===null||weapon),weapon);workspace.preview?.setStudioGearContext(route.category as LoadoutSlot|null,activeCameraComponent,available);workspace.preview?.setStudioSidearmContext(available&&contextSidearm());};
  const syncClothes=(apply=true)=>{const enabled=clothesActive();clothesToggle.textContent=enabled?'Show full kit':'Clothes only';clothesToggle.setAttribute('aria-pressed',String(enabled));weaponToggle.disabled=enabled;if(apply){workspace.preview?.setStudioInspectionState(held,enabled,contextPose(),inspectionAnimation,enabled&&identityFace,contextSidearm());syncIdleVariation();}};
  clothesToggle.addEventListener('click',()=>{if(!disposed&&!referenceActive&&!comparing){clothesOverride=!clothesActive();syncClothes();}});
  if(debugView)viewMenu.append(clothesToggle);else operatorMenu.append(clothesToggle);
  const weaponToggle=doc.createElement('button');weaponToggle.type='button';
   const syncWeapon=()=>{weaponToggle.textContent=held?'Hide weapon':'Show weapon';weaponToggle.setAttribute('aria-pressed',String(held));};
   syncWeapon();weaponToggle.addEventListener('click',()=>{if(!disposed){held=!held;syncClothes();syncWeapon();}});
   viewControls.append(weaponToggle);
  const compare=ports.readOriginal?doc.createElement('button'):null;
  if(compare){compare.type='button';compare.textContent='Compare saved look';compare.addEventListener('click',()=>startComparison());operatorMenu.append(compare);}
  const returnToDraft=doc.createElement('button');returnToDraft.type='button';returnToDraft.textContent='Return to editing';returnToDraft.hidden=true;
  returnToDraft.addEventListener('click',()=>{if(comparing)refresh();});if(compare)viewControls.append(returnToDraft);
  if(ports.inspection&&debugView){
   const poses=doc.createElement('nav');poses.className='fw-studio-setting-rail';poses.setAttribute('aria-label','Inspection pose');
   for(const pose of INSPECTION_POSES){const button=doc.createElement('button');button.type='button';button.dataset.pose=pose.id;button.textContent=pose.label;button.setAttribute('aria-pressed',String(pose.id===inspectionPoseId));button.addEventListener('click',()=>{if(disposed)return;inspectionPoseId=pose.id;for(const other of poses.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===button));workspace.preview?.setInspectionPose(pose.id);});poses.append(button);}
   const idle=doc.createElement('button');idle.type='button';idle.textContent='IDLE';idle.setAttribute('aria-pressed',String(inspectionAnimation));
   idle.addEventListener('click',()=>{if(disposed)return;inspectionAnimation=!inspectionAnimation;idle.setAttribute('aria-pressed',String(inspectionAnimation));workspace.preview?.setInspectionAnimation(inspectionAnimation);});
   viewMenu.append(poses,idle);
   viewAction('ANIMATION WORKBENCH',()=>{
    doc.defaultView?.open(new URL('./pose-workbench.html',doc.location.href).href,'_blank','noopener,noreferrer');setViewOpen(false);
   });
   viewAction('DEBUG',()=>{
    if(!snapshot||referenceActive)return;
    const fixture=captureStudioLabFixture(snapshot.member,held,inspectionPoseId);
    const url=studioLabFixtureUrl(fixture,doc.location.href);
    doc.defaultView?.open(url.href,'_blank','noopener,noreferrer');setViewOpen(false);
   });
  }
  function applyInspection(preview:NonNullable<Workspace['preview']>){
   preview.onWeaponVisibilityChange=value=>{held=value;syncWeapon();};
   syncClothes(false);
   preview.setStudioInspectionState(held,clothesActive(),contextPose(),inspectionAnimation,clothesActive()&&identityFace,contextSidearm());syncIdleVariation();
  }
  root.append(identity,rail,previewHost,viewControls,drawer,note);host.append(root);
  let route=initial,snapshot:StudioEquipmentSnapshot|null=null,disposed=false;
  let activeId:string|null=null,selected:LoadoutSlot|null=null,comparing=false;
  let lastContextSlot:LoadoutSlot|null|undefined=undefined;
  let activeCameraComponent='equipment',activeCameraDetail='';
  let activeAppearanceContext:{slot:LoadoutSlot;component:string;itemKey:string;tabKey:string;tab:AppearanceTab;memoryKey:string}|null=null;
  const detailCameraChoices=new Map<string,string>();
  let gallery:ReturnType<Workspace['mountGallery']>|null=null,railGeneration=0,railKey='',rosterKey='';
  const controls=new Map<string,HTMLButtonElement>();
  let restoreDraftView=false;
  const rememberOrbit=()=>{if(!restoreDraftView&&!referenceActive&&!comparing&&activeId&&workspace.preview?.isReady()){azimuths.set(activeId,workspace.preview.getAzimuth());zooms.set(activeId,workspace.preview.getZoomScale());cameras.set(activeId,workspace.preview.getStudioCameraMemory());}};
  function select(slot:LoadoutSlot){if(!disposed&&!identityOpen&&!referenceActive&&!comparing&&snapshot?.sources.has(slot))actions.selectCategory(route.category===slot?null:slot);}
  function setNote(message:string){note.textContent=message;note.hidden=!message;}
  function pulseEquippedCard(host:HTMLElement,selector:string){const card=host.querySelector<HTMLElement>(selector);if(card)card.classList.add('fw-studio-equip-confirmed');}
  function updateComparisonButton(){
   const original=snapshot&&ports.readOriginal?.(snapshot.member.id);
   if(restoreLook)restoreLook.disabled=comparing||referenceActive||!snapshot||snapshot.locked||!original||JSON.stringify(original.wardrobe)===JSON.stringify(snapshot.member.wardrobe);
   if(!compare)return;
   compare.disabled=comparing||referenceActive||!original||JSON.stringify(original)===JSON.stringify(snapshot?.member);
  }
  function startComparison(){
   if(disposed||referenceActive||comparing||!snapshot)return;
   const original=ports.readOriginal?.(snapshot.member.id);
   if(!original||JSON.stringify(original)===JSON.stringify(snapshot.member))return;
   rememberOrbit();restoreDraftView=true;comparing=true;panelGeneration++;clearSecondaryThumbs();workspace.beginRender();gallery=null;
   if(appearanceHost)clearStudioAppearance(appearanceHost);
   drawer.hidden=true;rail.hidden=true;if(roster)roster.inert=true;operatorMenuToggle.disabled=true;
   setPopup(null);returnToDraft.hidden=false;root.dataset.comparing='true';
   const p=workspace.mountPreview(previewHost,original,'full',undefined,'studio');
   p.setOnTapSlot(null);p.clearTransientSelection();applyInspection(p);fitReferencePreview(p);
   setNote('Saved look · Your unapplied changes are unchanged.');updateComparisonButton();
  }
  function endComparisonChrome(){
   if(!comparing)return;
   comparing=false;delete root.dataset.comparing;returnToDraft.hidden=true;
   rail.hidden=false;if(roster)roster.inert=false;operatorMenuToggle.disabled=false;
  }
  function closeReference(message?:string,restore=true){
   if(!referenceActive)return;referenceActive=false;referenceGeneration++;
   const old=referenceSession;referenceSession=null;old?.dispose();
   if(referenceHost){referenceHost.hidden=true;referenceHost.replaceChildren();}libraryHeader?.remove();libraryHeader=null;
   delete root.dataset.referenceOpen;delete root.dataset.panelKind;if(libraryButton)libraryButton.disabled=!snapshot;if(carryButton)carryButton.disabled=!snapshot;
   if(roster)roster.inert=false;operatorMenuToggle.disabled=false;historyControls.hidden=false;identityActions.hidden=false;rail.hidden=false;
   if(restore&&!disposed){refresh();if(message)setNote(message);}
  }
  function openReference(kind:'references'|'carry'|'presets'='references'){
   const mount=ports[kind];if(disposed||referenceActive||comparing||!snapshot||!referenceHost||!mount)return;
   rememberOrbit();restoreDraftView=true;
   const id=snapshot.member.id,token=++referenceGeneration;drawerBody.scrollTop=0;referenceActive=true;setPopup(null);updateComparisonButton();
   identityOpen=false;setColorOpen(false);if(kind!=='carry')libraryChoice=kind;
   panelGeneration++;clearSecondaryThumbs();workspace.retireGallery();gallery=null;if(appearanceHost)clearStudioAppearance(appearanceHost);
   subnav.hidden=true;weaponFilters.hidden=true;if(tabs)tabs.hidden=true;if(itemPicker)itemPicker.hidden=true;itemHost.hidden=true;if(appearanceHost)appearanceHost.hidden=true;
   drawer.hidden=false;drawerOverride=null;drawerSuggested=2;syncDrawer();referenceHost.hidden=false;root.dataset.referenceOpen='true';root.dataset.panelKind=kind;rail.hidden=true;workspace.preview?.setOnTapSlot(null);if(workspace.preview){workspace.preview.clearTransientSelection();applyInspection(workspace.preview);fitReferencePreview(workspace.preview);}
   if(roster)roster.inert=true;setOperatorMenu(false);operatorMenuToggle.disabled=true;historyControls.hidden=true;identityActions.hidden=true;if(libraryButton)libraryButton.disabled=true;if(carryButton)carryButton.disabled=true;
   const current=()=>!disposed&&referenceActive&&token===referenceGeneration&&route.operatorId===id;
   const content=doc.createElement('div');content.className='fw-studio-library-content';
   if(kind!=='carry'){
    libraryHeader=doc.createElement('header');libraryHeader.className='fw-library-header';const back=doc.createElement('button');back.type='button';back.textContent='‹';back.setAttribute('aria-label','Back');back.addEventListener('click',()=>{if(current()&&!referenceSession?.back?.())closeReference();});const title=doc.createElement('strong');title.textContent='Library';libraryHeader.append(back,title);root.prepend(libraryHeader);const nav=doc.createElement('nav');nav.className='fw-studio-library-tabs';nav.setAttribute('aria-label','Studio library');
    for(const section of ['presets','references'] as const){if(!ports[section])continue;const b=doc.createElement('button');b.type='button';b.textContent=section==='presets'?'My Presets':'References';b.setAttribute('aria-pressed',String(section===kind));
     b.addEventListener('click',()=>{if(current()&&section!==kind){closeReference(undefined,false);if(snapshot){const p=workspace.mountPreview(previewHost,snapshot.member,'full',azimuths.get(id),'studio');p.clearTransientSelection();applyInspection(p);}openReference(section);}});nav.append(b);}
    referenceHost.append(nav);
   }
   referenceHost.append(content);
   try{referenceSession=mount(content,id,{current,preview:member=>{if(current()){
    const p=workspace.mountPreview(previewHost,member,'full',undefined,'studio');p.setOnTapSlot(null);p.clearTransientSelection();applyInspection(p);fitReferencePreview(p);
   }},thumbnail:(member,valid)=>current()?workspace.preview?.renderModelThumbnailAsync({kind:'operator',weapon:member.weapon,appearanceSeed:member.appearanceSeed,equipment:member.loadout,weaponConfiguration:member.weaponConfiguration,wardrobe:member.wardrobe,magazines:member.magazines??[]},()=>current()&&valid())??Promise.resolve(null):Promise.resolve(null),inspect:location=>{if(current())workspace.preview?.highlightCarryLocation(location);},close:message=>{if(current())closeReference(message);}});if(libraryHeader)libraryHeader.querySelector('button')?.focus({preventScroll:true});}catch{closeReference('Studio panel unavailable.');}
  }
  function fitReferencePreview(p:NonNullable<Workspace['preview']>){p.resetZoom();p.refitStudioCamera();p.focusOn('full',false);p.orbitStudioTo(.72);}
  function focusComponent(slot:LoadoutSlot,component='equipment',detail='',force=false){
   activeCameraComponent=component;activeCameraDetail=detail;syncIdleVariation();
   const group=detail&&snapshot&&ports.appearance?ports.appearance.groups(snapshot.member,slot).find(g=>g.id===detail):undefined;
   const choice=studioDetailCameraChoice(group?.choices??[],detailCameraChoices.get(route.operatorId+':'+detail)??'');
   workspace.preview?.focusStudioComponent(studioComponentFrame(slot,component,detail,choice),force);
  }
  function showCategory(){
   if(referenceActive||comparing)return;
   const token=++panelGeneration;
   clearSecondaryThumbs();activeAppearanceContext=null;
   weaponFilters.hidden=true;
   if(appearanceHost)clearStudioAppearance(appearanceHost);
   if(!snapshot)return;
   const next=(identityOpen?'head':route.category) as LoadoutSlot|null;
   selected=next&&snapshot.sources.has(next)?next:null;
   if(identityButton)identityButton.setAttribute('aria-pressed',String(identityOpen));rail.hidden=identityOpen;
   const group=identityOpen?undefined:STUDIO_GROUPS.find(g=>selected!==null&&g.slots.includes(selected));
   for(const [key,button] of controls)button.setAttribute('aria-pressed',String(group?.id===key));
   const preview=workspace.preview;
   if(lastContextSlot!==selected){drawerBody.scrollTop=0;lastContextSlot=selected;activeCameraComponent='equipment';activeCameraDetail='';}
   preview?.clearTransientSelection();
   if(!selected){identityFace=false;syncClothes();drawer.hidden=true;gallery=null;workspace.retireGallery();preview?.focusOn('full');return;}
   drawer.hidden=false;setDrawerSuggested(false);itemHost.hidden=false;preview?.setSelectedSlot(selected);
   const current=snapshot,id=current.member.id;
   subnav.replaceChildren();subnav.hidden=true;
   if(identityOpen){subnav.hidden=false;const back=doc.createElement('button');back.type='button';back.textContent='‹ Back to equipment';back.addEventListener('click',()=>{if(disposed||token!==panelGeneration)return;identityOpen=false;clothesOverride=null;drawerOverride=null;showCategory();});subnav.append(back);}
   if(group){
    groupMemory.set(group.id,selected);
    const addSub=(label:string,run:()=>void,slot?:LoadoutSlot)=>{
     const b=doc.createElement('button');b.type='button';b.textContent=label;
     if(slot){b.dataset.slot=slot;b.setAttribute('aria-pressed',String(slot===selected));}
     b.addEventListener('click',()=>{if(!disposed&&!referenceActive&&token===panelGeneration)run();});subnav.append(b);return b;
    };
    const slots=group.slots.filter(s=>current.sources.has(s));
    const hasSecondary=group.id==='weapons'&&!!ports.secondary;
    const shieldCatalog=ports.shield?.catalog?.();
    const hasShield=group.id==='armor'&&!!ports.shield&&(!!current.member.loadout.shield||!shieldCatalog||shieldCatalog.state==='available');
    const hasNightVision=group.id==='head'&&!!ports.nightVision&&(!!issuedNightVision(current.member.loadout)||(['monocular','dual-tube'] as const).some(model=>ports.nightVision!.catalog(model).state==='available'));
    if(!hasShield)shieldOpen=false;if(!hasNightVision)nightVisionOpen=false;
    const hasAttachments=group.id==='weapons'&&!!ports.attachments&&hasIssuedPrimary(current.member.loadout);
    const hasCarry=(group.id==='weapons'||group.id==='equipment'||group.id==='gear')&&!!ports.carry;
    subnav.hidden=slots.length<2&&!hasSecondary&&!hasCarry&&!hasShield&&!hasAttachments&&!hasNightVision;
    if(!subnav.hidden)for(const s of slots){
     const button=addSub(SLOT_NAMES[s]??s,()=>{if(s==='primary'&&(secondaryOpen||attachmentsOpen)){secondaryOpen=false;attachmentsOpen=false;workspace.retireGallery();gallery=null;showCategory();}else if(s==='armor'&&shieldOpen){shieldOpen=false;workspace.retireGallery();gallery=null;showCategory();}else if(s==='head'&&nightVisionOpen){nightVisionOpen=false;workspace.retireGallery();gallery=null;showCategory();}else actions.selectCategory(s);},s);
     if(s==='primary'&&(secondaryOpen||attachmentsOpen)||s==='armor'&&shieldOpen||s==='head'&&nightVisionOpen)button.setAttribute('aria-pressed','false');
    }
    if(selected==='backpack'){
     const remove=addSub('Unequip backpack',()=>{
      if(disposed||comparing||snapshot?.locked||snapshot?.member.id!==id)return;
      const changed=ports.equip(id,'backpack','backpack-none');
      refresh();
      if(!changed)setNote('Backpack could not be removed. Check carry capacity and available space.');
     });
     remove.dataset.unequipBackpack='true';
     remove.disabled=current.locked||current.member.loadout.slots.backpack==='backpack-none';
    }
    if(hasSecondary&&ports.secondary){
     const choose=addSub('Secondary',()=>{if(!secondaryOpen){secondaryOpen=true;attachmentsOpen=false;secondaryTab='models';workspace.retireGallery();gallery=null;showCategory();}});
     choose.dataset.secondaryTab='true';choose.setAttribute('aria-pressed',String(secondaryOpen));
    }
    if(hasAttachments){const choose=addSub('Attachments',()=>{attachmentsOpen=true;secondaryOpen=false;workspace.retireGallery();gallery=null;showCategory();});choose.setAttribute('aria-pressed',String(attachmentsOpen));}
    if(hasShield){const choose=addSub('Shields',()=>{if(!shieldOpen){shieldOpen=true;workspace.retireGallery();gallery=null;showCategory();}});choose.dataset.shieldTab='true';choose.setAttribute('aria-pressed',String(shieldOpen));}
    if(hasNightVision){const choose=addSub('Night vision',()=>{nightVisionOpen=true;workspace.retireGallery();gallery=null;showCategory();});choose.setAttribute('aria-pressed',String(nightVisionOpen));}
    if(hasCarry)addSub('Carry',()=>openReference('carry'));
    if(ports.clearOptional&&!current.locked&&(group.id!=='weapons'||hasSecondary)&&(ports.canClearOptional?.(id,slots)??true)){
     subnav.hidden=false;const clear=addSub('Clear category',()=>{confirmStudio('Clear '+group.label,'Required equipment and supplies are protected.',()=>{const ok=ports.clearOptional?.(id,slots);refresh();if(!ok)setNote('No removable items or incompatible remaining storage.');},()=>!referenceActive&&!comparing&&token===panelGeneration&&snapshot?.member.id===id&&!snapshot.locked);});clear.dataset.studioClearCategory=group.id;
    }
   }
   if(selected==='primary'&&attachmentsOpen&&ports.attachments){
    const campaign=ports.attachments.read(),person=campaign?.operators.find(o=>o.id===id);
    if(campaign&&person&&hasIssuedPrimary(person.loadout)){
     if(tabs)tabs.hidden=true;if(itemPicker)itemPicker.hidden=true;if(appearanceHost)appearanceHost.hidden=true;
     if(gallery){workspace.retireGallery();gallery=null;}itemHost.hidden=false;
     itemHost.replaceChildren(createAttachmentBrowser(campaign,person,{
      current:()=>!disposed&&!comparing&&!referenceActive&&token===panelGeneration,
      renderModel:(config,current)=>workspace.preview?.renderModelThumbnailAsync({kind:'gear',slot:'primary',itemId:person.loadout.slots.primary,weaponConfiguration:config},current)??Promise.resolve(null),
      commit:(slot,part,buy)=>{const ok=ports.attachments?.commit(id,slot,part,buy);refresh();if(!ok)setNote('Attachment change unavailable.');}
     }));return;
    }attachmentsOpen=false;
   }
   if(selected==='head'&&nightVisionOpen&&ports.nightVision){
    if(tabs)tabs.hidden=true;if(itemPicker)itemPicker.hidden=true;if(appearanceHost)appearanceHost.hidden=true;
    if(gallery){workspace.retireGallery();gallery=null;}itemHost.hidden=false;itemHost.replaceChildren();
    const panel=doc.createElement('section');panel.className='fw-outfitter-gallery';panel.setAttribute('aria-label','Night vision issue');
    const fitted=issuedNightVision(current.member.loadout)??null;
    const rows=doc.createElement('div');rows.className='fw-outfitter-options';
    const future:{name:string;reason:string}[]=[];
    for(const model of [null,'monocular','dual-tube'] as const){
     const chosen=fitted===model,name=model==='monocular'?'Monocular NVG':model==='dual-tube'?'Dual-tube NVG':'None';
     const catalog=model?ports.nightVision.catalog(model):undefined;
     if(!chosen&&catalog?.state==='excluded')continue;
     if(!chosen&&catalog?.state==='future'){future.push({name,reason:catalog.reason});continue;}
     const quote=chosen?{ok:true,cost:0}:ports.nightVision.quote(id,model);
     const button=doc.createElement('button');button.type='button';button.className='fw-outfitter-option';button.dataset.nightVision=model??'none';button.setAttribute('aria-pressed',String(chosen));button.disabled=current.locked||chosen||!quote.ok;
     const label=doc.createElement('strong');label.textContent=name;const hint=doc.createElement('small');hint.textContent=chosen?'Equipped':quote.ok?quote.cost?'Buy & equip · '+quote.cost+' CR':'Issue':'Requires compatible helmet, stock or funds';button.append(label,hint);
     button.addEventListener('click',()=>{if(!disposed&&token===panelGeneration&&!button.disabled){const ok=ports.nightVision?.choose(id,model);refresh();if(!ok)setNote('Night vision issue unavailable.');}});rows.append(button);
    }
    panel.append(rows);const futureList=futureAuthorizationList(doc,future);if(futureList)panel.append(futureList);itemHost.append(panel);return;
   }
   if(selected==='armor'&&shieldOpen&&ports.shield){
    identityFace=false;syncClothes();preview?.focusOn('full');
    if(tabs)tabs.hidden=true;if(itemPicker)itemPicker.hidden=true;if(appearanceHost)appearanceHost.hidden=true;
    if(gallery){workspace.retireGallery();gallery=null;}
    itemHost.hidden=false;itemHost.replaceChildren(createShieldEquipmentChoices(current.member.loadout.shield,{
     locked:current.locked,canChoose:model=>!!ports.shield?.quote(id,model),
     offered:model=>model===null||model===current.member.loadout.shield?.model||!ports.shield?.catalog||ports.shield.catalog().state==='available',
     renderModel:(model,isCurrent)=>workspace.preview?.renderModelThumbnailAsync({kind:'gear',slot:'armor',itemId:current.member.loadout.slots.armor,shieldPreview:model},()=>isCurrent()&&!disposed&&token===panelGeneration)??Promise.resolve(null),
     choose:model=>{if(disposed||current.locked||token!==panelGeneration)return;const ok=ports.shield?.choose(id,model);refresh();if(!ok)setNote('Shield issue unavailable.');}
    }));return;
   }
   if(selected==='primary'&&secondaryOpen&&ports.secondary){
    identityFace=false;syncClothes();focusComponent(selected,'secondary');
    if(tabs)tabs.hidden=true;if(itemPicker)itemPicker.hidden=true;if(appearanceHost)appearanceHost.hidden=true;
    if(gallery){workspace.retireGallery();gallery=null;}
    itemHost.hidden=false;itemHost.replaceChildren();
    const panel=doc.createElement('section');panel.className='fw-outfitter-gallery';panel.dataset.presentation='studio';panel.dataset.secondaryGallery='true';
    const viewport=doc.createElement('div');viewport.className='fw-outfitter-gallery-scroll';
    const cards=doc.createElement('div');cards.className='fw-outfitter-options';viewport.append(cards);panel.append(viewport);
    const detail=doc.createElement('div');detail.className='fw-outfitter-context';panel.append(detail);
    const equipped=captureStudioSecondary(current.member);
    const catalog=(recipe:GlockRecipe)=>ports.secondary?.catalog?.(id,recipe);
    const models=GLOCK_APPEARANCE_REFERENCES.map(model=>({id:model.id,name:model.name,recipe:equipped?.model===model.id?equipped:{...factoryGlockRecipe(model.id),holster:equipped?.holster??current.member.loadout.secondary?.holster??'belt-right'}})).filter(model=>model.id===equipped?.model||catalog(model.recipe)?.state!=='excluded');
    if(!equipped)secondaryTab='models';
    const browse=secondaryBrowseMemory.get(id)??{query:'',favoritesOnly:false,expanded:false};
    const updateBrowse=(patch:Partial<typeof browse>)=>{if(disposed||token!==panelGeneration)return;secondaryBrowseMemory.set(id,{...browse,...patch});showCategory();};
    if(secondaryTab==='models'&&browse.expanded){panel.dataset.expandedCatalog='true';if(currentDrawer()!==2)changeDrawer(2);}
    const nav=doc.createElement('nav');nav.className='fw-studio-setting-rail';nav.setAttribute('aria-label','Secondary settings');
    const groups=([['models','Models'],['finish','Finish'],['optic','Sights'],['light','Light']] as const).filter(([key])=>key==='models'||!!equipped&&(!ports.secondary?.catalog||sidearmVariants(equipped,key).some(entry=>entry.id!==equipped.customization[key]&&catalog(entry.recipe)?.state!=='excluded')));
    if(!groups.some(([key])=>key===secondaryTab))secondaryTab='models';
    for(const [key,label] of groups){const b=doc.createElement('button');b.type='button';b.textContent=label;b.dataset.secondaryGroup=key;b.setAttribute('aria-pressed',String(secondaryTab===key));b.addEventListener('click',()=>{if(disposed||token!==panelGeneration||secondaryTab===key)return;secondaryTab=key;showCategory();});nav.append(b);}
    panel.prepend(nav);
    if(secondaryTab==='models'){
     const quick=doc.createElement('div');quick.className='fw-studio-weapon-quick';
     const control=(label:string,run:()=>void,pressed?:boolean)=>{const b=doc.createElement('button');b.type='button';b.className='fw-studio-weapon-favorite';b.textContent=label;if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));b.addEventListener('click',run);quick.append(b);return b;};
     const search=doc.createElement('form');search.className='fw-studio-weapon-search';search.hidden=!browse.query;
     const input=doc.createElement('input');input.type='search';input.placeholder='Find sidearm';input.setAttribute('aria-label','Find sidearm');input.value=browse.query;
     const submit=doc.createElement('button');submit.type='submit';submit.textContent='Find';search.append(input,submit);search.addEventListener('submit',e=>{e.preventDefault();updateBrowse({query:input.value});});
     const searchToggle=control('Search sidearms',()=>{search.hidden=!search.hidden;searchToggle.setAttribute('aria-expanded',String(!search.hidden));if(!search.hidden)input.focus();});searchToggle.setAttribute('aria-expanded',String(!search.hidden));
     control('Favorites',()=>updateBrowse({favoritesOnly:!browse.favoritesOnly}),browse.favoritesOnly);
     control(browse.expanded?'Carousel':'Expand catalog',()=>{if(browse.expanded){drawerOverride=null;syncDrawer();}updateBrowse({expanded:!browse.expanded});},browse.expanded);
     if(browse.query||browse.favoritesOnly)control('Clear filters',()=>updateBrowse({query:'',favoritesOnly:false}));
     if(!current.arsenalDisabled)control('Saved builds',()=>{if(!disposed&&!current.locked&&token===panelGeneration)actions.openArsenal('secondary',true);});
     if(equipped&&!studioSecondaryOptions(models,browse.query,browse.favoritesOnly,secondaryFavorites).some(m=>m.id===equipped.model)){const shortcut=control('Equipped: '+(models.find(m=>m.id===equipped.model)?.name??equipped.model),()=>updateBrowse({query:'',favoritesOnly:false}));shortcut.dataset.equippedShortcut='true';}
     nav.after(quick,search);
    }
    const scrollKey=id+':'+secondaryTab;
    viewport.addEventListener('scroll',()=>{if(panel.isConnected)secondaryScroll.set(scrollKey,viewport.scrollLeft);},{passive:true});
    const candidates=secondaryTab==='models'||!equipped?studioSecondaryOptions(models,browse.query,browse.favoritesOnly,secondaryFavorites):sidearmVariants(equipped,secondaryTab);
    const isChosen=(entry:{id:string})=>(secondaryTab==='models'?(equipped?.model??'none'):equipped?.customization[secondaryTab])===entry.id;
    const projected=candidates.map(entry=>({entry,chosen:isChosen(entry),catalog:catalog(entry.recipe)})).filter(row=>row.chosen||row.catalog?.state!=='excluded');
    const future=futureAuthorizationList(doc,projected.filter(row=>!row.chosen&&row.catalog?.state==='future').map(row=>({name:row.entry.name,reason:row.catalog!.reason})));
    const entries=projected.filter(row=>row.chosen||row.catalog?.state!=='future').map(row=>row.entry);
    const chooseRecipe=(recipe:GlockRecipe|null)=>{if(disposed||token!==panelGeneration||current.locked)return;const quote=ports.secondary?.quote(id,recipe);if(!quote?.ok){setNote(quote?.reason??'Secondary change unavailable.');return;}const apply=()=>{const ok=ports.secondary?.choose(id,recipe);refresh();if(!ok)setNote('Secondary change unavailable.');else {if(quote.autoBelt)setNote('Duty Belt and holster fitted automatically.');workspace.preview?.playStudioEquipFeedback('primary',false);pulseEquippedCard(itemHost,'[data-secondary-gallery] [data-equipped="true"]');}};if(quote.autoBelt)confirmStudio('Fit Duty Belt','Existing carried equipment will be retained if it fits.',apply,()=>!referenceActive&&!comparing&&token===panelGeneration&&snapshot?.member.id===id&&!snapshot.locked);else apply();};
    const thumbJobs=new Map<HTMLElement,{frame:HTMLElement;target:EquipmentThumbnailTarget}>();
    for(const entry of entries){
     const chosen=(secondaryTab==='models'?(equipped?.model??'none'):equipped?.customization[secondaryTab])===entry.id,quote=ports.secondary.quote(id,entry.recipe);
     const button=doc.createElement('button');button.type='button';button.className='fw-outfitter-option';if(secondaryTab==='models')button.dataset.secondaryModel=entry.id;else button.dataset.secondaryOption=entry.id;button.dataset.equipped=String(chosen);button.dataset.selected=String(chosen);button.setAttribute('aria-pressed',String(chosen));button.disabled=current.locked||(!chosen&&!quote.ok);if(!quote.ok)button.title=quote.reason??'Unavailable';else if(quote.autoBelt)button.title='Includes compatible Duty Belt';else if(quote.cost)button.title=quote.cost+' CR';
     const frame=doc.createElement('div');frame.className='fw-outfitter-gallery-image';frame.dataset.thumbnail=!entry.recipe?'empty':!quote.ok&&!chosen?'restricted':'pending';frame.textContent=!entry.recipe?'—':!quote.ok&&!chosen?'Restricted':'…';
     const copy=doc.createElement('div');copy.className='fw-outfitter-option-copy';const label=doc.createElement('strong');label.textContent=entry.name;copy.append(label);if(!chosen&&(!quote.ok||quote.cost)){const cost=doc.createElement('small');cost.textContent=quote.ok?quote.cost+' CR':quote.reason??'Unavailable';copy.append(cost);}button.append(frame,copy);
     button.addEventListener('click',()=>{if(chosen&&secondaryTab==='models'&&ports.secondary?.quote(id,null).ok)chooseRecipe(null);else if(!chosen)chooseRecipe(entry.recipe);});
     if(secondaryTab==='models'){
      const wrap=doc.createElement('div');wrap.className='fw-studio-weapon-card';const star=doc.createElement('button');star.type='button';star.className='fw-studio-card-favorite';
      const syncStar=()=>{const yes=secondaryFavorites.has(entry.id);star.textContent=yes?'★':'☆';star.setAttribute('aria-pressed',String(yes));star.setAttribute('aria-label',(yes?'Remove favorite: ':'Favorite: ')+entry.name);};syncStar();
      star.addEventListener('click',()=>{if(disposed||token!==panelGeneration)return;if(secondaryFavorites.has(entry.id))secondaryFavorites.delete(entry.id);else secondaryFavorites.add(entry.id);writeStudioSecondaryFavorites(storage,secondaryFavorites,validSecondaryIds);if(browse.favoritesOnly)showCategory();else syncStar();});wrap.append(button,star);cards.append(wrap);
     }else cards.append(button);
     const recipe=entry.recipe;
     if(recipe&&(quote.ok||chosen))thumbJobs.set(button,{frame,target:{kind:'gear',slot:'primary',itemId:current.member.loadout.slots.primary,secondaryPreview:recipe}});
    }
    if(!entries.length){const empty=doc.createElement('p');empty.className='fw-outfitter-gallery-note';empty.textContent='No matching sidearms.';cards.append(empty);}
    const name=doc.createElement('strong');name.textContent=models.find(x=>x.id===(equipped?.model??'none'))?.name??'No sidearm';detail.append(name);
    if(equipped){
     if(!current.arsenalDisabled){const edit=doc.createElement('button');edit.type='button';edit.textContent='Edit attachments';edit.setAttribute('aria-label','Edit equipped sidearm attachments');edit.dataset.studioEditAttachments='true';edit.disabled=current.locked;edit.addEventListener('click',()=>{if(!disposed&&!current.locked&&token===panelGeneration)actions.openArsenal('secondary');});detail.append(edit);}
     const remove=doc.createElement('button');remove.type='button';remove.textContent='Remove';remove.dataset.studioRemove='true';remove.disabled=current.locked||!ports.secondary.quote(id,null).ok;remove.addEventListener('click',()=>{if(!remove.disabled)chooseRecipe(null);});detail.append(remove);
     const controls=doc.createElement('div');controls.className='fw-studio-setting-rail';
     for(const [side,label] of [['belt-left','Left holster'],['belt-right','Right holster']] as const){const b=doc.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(equipped.holster===side));const next={...equipped,holster:side};b.disabled=current.locked||!ports.secondary.quote(id,next).ok;b.addEventListener('click',()=>{if(side!==equipped.holster)chooseRecipe(next);});controls.append(b);}
     const adjust=(delta:number)=>({...equipped,spares:delta<0?equipped.spares.slice(0,-1):[...equipped.spares,'belt' as const]});
     for(const [delta,label] of [[-1,'− mag'],[1,'+ mag']] as const){const b=doc.createElement('button');b.type='button';b.textContent=label;const next=adjust(delta);b.disabled=current.locked||(delta<0?equipped.spares.length===0:equipped.spares.length>=6)||!ports.secondary.quote(id,next).ok;b.addEventListener('click',()=>chooseRecipe(next));controls.append(b);}
     const count=doc.createElement('span');count.textContent=equipped.spares.length+' spare mags';controls.append(count);detail.append(controls);
    }
    if(future)panel.append(future);
    itemHost.append(panel);viewport.scrollLeft=browse.expanded?0:secondaryScroll.get(scrollKey)??0;
    retireSecondaryThumbs=scheduleStudioThumbnails(viewport,thumbJobs,target=>preview?.renderModelThumbnailAsync(target,()=>!disposed&&token===panelGeneration&&panel.isConnected)??null);return;
   }
   if(tabs&&appearanceHost&&ports.appearance){
    const slot=selected,groups=ports.appearance.groups(current.member,slot);
    const itemGroups=identityOpen?[]:groups.filter(g=>g.tab==='items');
    const itemKey=id+':'+slot;
    const remembered=itemGroupMemory.get(itemKey)??'equipment';
    const itemGroup=itemGroups.find(g=>g.id===remembered);
    const activeGroup=identityOpen?'identity':itemGroup?.id??'equipment';
    const scoped=studioComponentGroups(groups,slot,activeGroup);
    const available:AppearanceTab[]=identityOpen?['details']:studioComponentTabs(scoped);
    const tabKey=itemKey+':'+activeGroup;
    const preferred=identityOpen?'details':tabMemory.get(tabKey)??'items';
    const tab=available.includes(preferred)?preferred:available[0];
    activeAppearanceContext={slot,component:activeGroup,itemKey,tabKey,tab,memoryKey:tabKey+':'+tab};
    setDrawerSuggested(tab!=='items');
    tabs.hidden=available.length===1;tabs.replaceChildren();
    for(const t of available){
     const button=doc.createElement('button');button.type='button';button.textContent=t.toUpperCase();button.setAttribute('aria-pressed',String(t===tab));
     button.addEventListener('click',()=>{if(!disposed&&token===panelGeneration){drawerOverride=null;tabMemory.set(tabKey,t);showCategory();}});tabs.append(button);
    }
    if(itemPicker){
     itemPicker.hidden=!itemGroups.length;
     itemPicker.replaceChildren();
     for(const entry of [{id:'equipment',label:SLOT_NAMES[slot]??'Items'},...itemGroups]){
      const button=doc.createElement('button');button.type='button';button.dataset.itemGroup=entry.id;button.textContent=entry.label;button.setAttribute('aria-pressed',String(entry.id===activeGroup));
      button.addEventListener('click',()=>{if(!disposed&&token===panelGeneration&&entry.id!==activeGroup){itemGroupMemory.set(itemKey,entry.id);showCategory();}});itemPicker.append(button);
     }
     const selectedGroup=itemPicker.querySelector<HTMLElement>('[aria-pressed="true"]');if(selectedGroup)itemPicker.scrollLeft=Math.max(0,selectedGroup.offsetLeft-itemPicker.offsetLeft);
    }
    itemHost.hidden=tab!=='items'||!!itemGroup;appearanceHost.hidden=!itemHost.hidden;
    if(tab!=='items'||itemGroup){
     if(gallery){gallery=null;workspace.retireGallery();}
     const key=tabKey+':'+tab;
     let memory=appearanceMemory.get(key);
     if(!memory){memory={scroll:new Map()};appearanceMemory.set(key,memory);}
     renderStudioAppearance(appearanceHost,scoped,tab,current.locked,(group,choice)=>{
      if(disposed||token!==panelGeneration||current.locked)return;
      if(!scoped.some(g=>g.id===group&&g.tab===tab))return;
     const changed=ports.appearance?.choose(id,slot,group,choice);
      if(changed&&tab==='details')detailCameraChoices.set(id+':'+group,choice);
      const pattern=groups.find(g=>g.id===group)?.choices.find(c=>c.id===choice)?.camo;
      if(changed&&pattern)recordCamoRecent(pattern);
      refresh();if(!changed)setNote('Appearance change unavailable.');else {workspace.preview?.playStudioEquipFeedback(slot,tab==='details');pulseEquippedCard(appearanceHost,'.fw-studio-appearance-choice[aria-pressed="true"]');}
     },memory,target=>{
      if(disposed||token!==panelGeneration)return null;
      const base={kind:'gear' as const,slot,itemId:current.member.loadout.slots[slot]};
      const isCurrent=()=>!disposed&&token===panelGeneration;
      if('slot' in target)return workspace.preview?.renderModelThumbnailAsync({...base,appearance:target},isCurrent)??null;
      const choice=groups.find(g=>g.id===target.groupId)?.choices.find(c=>c.id===target.choiceId);
      if(!choice||choice.disabled)return null;
      const wardrobe=current.member.wardrobe??initialWardrobe();
      // The card shows the named configuration, not the inverse of a selected toggle.
      const proposed=choice.selected?wardrobe:choice.change(wardrobe);
      return workspace.preview?.renderModelThumbnailAsync({...base,detailPreview:{group:target.groupId,wardrobe:proposed}},isCurrent)??null;
     },group=>{if(!disposed&&token===panelGeneration){identityFace=studioIdentityGroup(slot,group);syncClothes();focusComponent(slot,activeGroup,tab==='details'?group:'');}});
     return;
    }
    clearStudioAppearance(appearanceHost);
   }
   identityFace=false;syncClothes();focusComponent(selected);
   itemHost.querySelector('[data-secondary-gallery]')?.remove();
   let gallerySources=current.sources;
   if(selected==='primary'){
    const source=current.sources.get('primary');
    if(source){
     const all=[...source.options];
     const equipped={id:source.value,weapon:current.member.weapon,family:current.member.weaponConfiguration?.build?.family};
     const state=weaponBrowseMemory.get(id)??defaultStudioWeaponBrowse();
     const metadata=all.filter(o=>o.dataset?.availability!=='future').map(o=>studioWeaponMetadata(o,equipped));
     const change=(patch:Partial<StudioWeaponBrowse>)=>{if(disposed||token!==panelGeneration)return;weaponBrowseMemory.set(id,{...state,...patch});workspace.memoryFor(id).scrollPositions.delete('primary');workspace.retireGallery();gallery=null;showCategory();};
     weaponFilters.hidden=false;weaponFilters.replaceChildren();
     const toolbar=doc.createElement('div');toolbar.className='fw-studio-weapon-toolbar';
     const modes=doc.createElement('div');modes.className='fw-studio-setting-rail';
     for(const [key,label] of [['class','Class'],['family','Family'],['favorites','Favorites']] as const){
      const b=doc.createElement('button');b.type='button';b.textContent=key==='class'&&state.classId!=='all'?state.classId:key==='family'&&state.familyId!=='all'?(state.familyId==='other'?'Other':STUDIO_WEAPON_FAMILIES[state.familyId]):label;b.dataset.weaponBrowse=key;b.setAttribute('aria-pressed',String(state.mode===key));b.addEventListener('click',()=>{if(key!==state.mode)change({mode:key});});modes.append(b);
     }
     const sort=doc.createElement('button');sort.type='button';sort.textContent=state.sort==='az'?'A–Z':'Catalog';sort.setAttribute('aria-label','Sort weapons: '+sort.textContent);sort.addEventListener('click',()=>change({sort:state.sort==='az'?'catalog':'az'}));toolbar.append(modes,sort);weaponFilters.append(toolbar);
     const rail=doc.createElement('div');rail.className='fw-studio-setting-rail';
     if(state.mode==='class'){
      const classes=[['all','All'],['rifle','Rifles'],['carbine','Carbines'],['smg','SMGs'],['shotgun','Shotguns']] as const;
      for(const [key,label] of classes){if(key!=='all'&&!metadata.some(m=>m.weapon===key))continue;const b=doc.createElement('button');b.type='button';b.textContent=label;b.dataset.weaponClass=key;b.setAttribute('aria-pressed',String(state.classId===key));b.addEventListener('click',()=>{if(key!==state.classId)change({classId:key,familyId:state.familyId==='all'||key==='all'||metadata.some(m=>m.family===state.familyId&&m.weapon===key)?state.familyId:'all'});});rail.append(b);}
     }else if(state.mode==='family'){
      const families:[StudioWeaponBrowse['familyId'],string][]=[['all','All'],...(Object.entries(STUDIO_WEAPON_FAMILIES) as [WeaponFamily,string][]),['other','Other']];
      for(const [key,label] of families){if(key!=='all'&&!metadata.some(m=>m.family===key&&(state.classId==='all'||m.weapon===state.classId)))continue;const b=doc.createElement('button');b.type='button';b.textContent=label;b.dataset.weaponFamily=key;b.setAttribute('aria-pressed',String(state.familyId===key));b.addEventListener('click',()=>{if(key!==state.familyId)change({familyId:key});});rail.append(b);}
     }
     if(rail.childElementCount)weaponFilters.append(rail);
     const quick=doc.createElement('div');quick.className='fw-studio-weapon-quick';
     const search=doc.createElement('form');search.className='fw-studio-weapon-search';search.hidden=!state.query;
     const findToggle=doc.createElement('button');findToggle.type='button';findToggle.className='fw-studio-weapon-favorite';findToggle.textContent='Search';findToggle.setAttribute('aria-expanded',String(!search.hidden));findToggle.addEventListener('click',()=>{search.hidden=!search.hidden;findToggle.setAttribute('aria-expanded',String(!search.hidden));if(!search.hidden)input.focus();});quick.append(findToggle);
     const gridToggle=doc.createElement('button');gridToggle.type='button';gridToggle.className='fw-studio-weapon-favorite';gridToggle.textContent=expandedWeaponCatalog.has(id)?'Carousel':'Expand catalog';gridToggle.setAttribute('aria-pressed',String(expandedWeaponCatalog.has(id)));gridToggle.addEventListener('click',()=>{if(disposed||token!==panelGeneration)return;if(expandedWeaponCatalog.has(id)){expandedWeaponCatalog.delete(id);drawerOverride=null;syncDrawer();}else{expandedWeaponCatalog.add(id);changeDrawer(2);}workspace.retireGallery();gallery=null;showCategory();});quick.append(gridToggle);
     if(state.classId!=='all'||state.familyId!=='all'||state.query||state.mode==='favorites'){const reset=doc.createElement('button');reset.type='button';reset.className='fw-studio-weapon-favorite';reset.textContent='Clear filters';reset.addEventListener('click',()=>change(defaultStudioWeaponBrowse()));quick.append(reset);}
     const input=doc.createElement('input');input.type='search';input.placeholder='Find weapon or family';input.setAttribute('aria-label','Find weapon or family');input.value=state.query;input.autocomplete='off';
     const submit=doc.createElement('button');submit.type='submit';submit.textContent='Find';search.append(input,submit);
     search.addEventListener('submit',event=>{event.preventDefault();change({query:input.value.trim()});});
     if(state.query){const clear=doc.createElement('button');clear.type='button';clear.textContent='Clear';clear.addEventListener('click',()=>change({query:''}));search.append(clear);}
     weaponFilters.append(quick,search);
     if(!current.arsenalDisabled){const library=doc.createElement('button');library.type='button';library.className='fw-studio-weapon-favorite';library.textContent='Saved builds';library.disabled=current.locked;library.addEventListener('click',()=>{if(!disposed&&!current.locked&&token===panelGeneration)actions.openArsenal('primary',true);});quick.append(library);}
     const matches=studioWeaponOptions(all,equipped,state,weaponFavorites);
     const filtered=new Map(current.sources);filtered.set('primary',{value:source.value,options:matches});gallerySources=filtered;
     if(!matches.some(o=>o.value===source.value)){
      const equippedOption=all.find(o=>o.value===source.value);const shortcut=doc.createElement('button');shortcut.type='button';shortcut.className='fw-studio-weapon-favorite';shortcut.dataset.equippedShortcut='true';shortcut.textContent='Equipped: '+(equippedOption?studioWeaponMetadata(equippedOption,equipped).name:source.value);shortcut.addEventListener('click',()=>change(defaultStudioWeaponBrowse()));quick.prepend(shortcut);
      if(!current.arsenalDisabled){const edit=doc.createElement('button');edit.type='button';edit.className='fw-studio-weapon-favorite';edit.textContent='Edit equipped attachments';edit.disabled=current.locked;edit.addEventListener('click',()=>{if(!disposed&&!current.locked&&token===panelGeneration)actions.openArsenal('primary');});quick.append(edit);}
     }
     if(!matches.length){const empty=doc.createElement('p');empty.className='fw-studio-weapon-empty';empty.textContent='No matching weapons. Clear filters to browse all models.';weaponFilters.append(empty);}


    }
   }
   gallery??=workspace.mountGallery(id,{
    host:itemHost,presentation:'studio',sources:gallerySources,kit:current.member.loadout,weaponConfiguration:current.member.weaponConfiguration,magazines:current.member.magazines??[],payload:memberCarriedPayload(current.member),locked:current.locked,
    arsenalDisabled:current.arsenalDisabled||current.locked,
    expandedCatalog:selected==='primary'&&expandedWeaponCatalog.has(id),
    extraFuture:slot=>{
     const rows:{name:string;reason:string}[]=[];
     if(slot==='armor'&&!current.member.loadout.shield){const d=ports.shield?.catalog?.();if(d?.state==='future')rows.push({name:'Handheld shields',reason:d.reason});}
     if(slot==='head'&&!issuedNightVision(current.member.loadout)&&ports.nightVision){for(const model of ['monocular','dual-tube'] as const){const d=ports.nightVision.catalog(model);if(d.state==='future')rows.push({name:model==='monocular'?'Monocular NVG':'Dual-tube NVG',reason:d.reason});}}
     return rows;
    },
    favorite:selected==='primary'?{read:itemId=>familyPreset(itemId)?weaponFavorites.has(itemId):undefined,toggle:itemId=>{if(disposed||token!==panelGeneration||!familyPreset(itemId))return;if(weaponFavorites.has(itemId))weaponFavorites.delete(itemId);else weaponFavorites.add(itemId);writeStudioWeaponFavorites(storage,weaponFavorites);if(weaponBrowseMemory.get(id)?.mode==='favorites'){workspace.retireGallery();gallery=null;showCategory();}}}:undefined,
    renderModel:(slot,itemId,valid)=>workspace.preview?.renderModelThumbnailAsync(current.thumbnailTarget(slot,itemId),()=> (valid?.()??true)&&!disposed&&selected===slot&&snapshot?.member.id===id&&!referenceActive&&!comparing)??null,
    onEquip:(slot,itemId)=>{
     if(disposed||current.locked)return;
     const changed=ports.equip(id,slot,itemId);
     if(!changed)workspace.memoryFor(id).selectedItems.delete(slot);
     refresh();if(!changed)setNote('Equipment change unavailable.');else {workspace.preview?.playStudioEquipFeedback(slot);pulseEquippedCard(itemHost,'[data-item-id][data-equipped="true"]');}
    },
    onArsenal:()=>{if(!current.locked&&!current.arsenalDisabled)actions.openArsenal('primary');},
    onAutoPack:ports.onAutoPack?()=>{if(!current.locked){ports.onAutoPack?.(id);refresh();}}:undefined,
    onInspect:(slot,itemId)=>workspace.preview?.selectItemDot(itemId?{kind:'gear',slot,itemId:current.member.loadout.slots[slot]}:null),
    onSelectCategory:slot=>{if(!disposed)actions.selectCategory(slot);},
    onAdvanced:ports.onAdvanced?()=>{if(!current.locked)ports.onAdvanced?.(id);}:ports.carry?()=>{if(!current.locked)openReference('carry');}:undefined
   });
   gallery.show(selected);
  }
  function refresh(){
   if(disposed)return;
   endComparisonChrome();
   panelGeneration++;if(appearanceHost)clearStudioAppearance(appearanceHost);rememberOrbit();gallery=null;workspace.beginRender();
   const next=route.operatorId?ports.readOperator(route.operatorId):null;
   snapshot=next?.member.id===route.operatorId?next:null;
   setNote('');updateHistory();updateComparisonButton();
   if(roster){const members=ports.listOperators?.()??[],key=JSON.stringify(members.map(m=>[m.id,m.callsign,m.squadColor]));if(rosterKey!==key){rosterKey=key;rosterChoices.replaceChildren();for(const [index,member] of members.entries()){const button=doc.createElement('button');button.type='button';button.dataset.operatorId=member.id;button.append(dot(readSquadColor(member.squadColor)??defaultSquadColor(index)),doc.createTextNode(member.callsign));button.addEventListener('click',()=>{if(!disposed&&!referenceActive&&!comparing){setPopup(null);actions.selectOperator(member.id,route.category);}});rosterChoices.append(button);}}rosterTitle.textContent=members.find(m=>m.id===route.operatorId)?.callsign??'Select operator';for(const button of rosterChoices.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.operatorId===route.operatorId));}
   for(const b of identityButtons)b.disabled=!snapshot||snapshot.locked;
   if(identityButton)identityButton.disabled=!snapshot||!snapshot.sources.has('head');
   if(ports.identity?.color){const members=ports.listOperators?.()??[];const chosen=readSquadColor(snapshot?.member.squadColor)??defaultSquadColor(members.findIndex(m=>m.id===route.operatorId));colorToggle.replaceChildren(dot(chosen));colorToggle.disabled=!snapshot||snapshot.locked;for(const b of colorMenu.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.squadColor===chosen));}
   if(libraryButton)libraryButton.disabled=!snapshot;if(carryButton)carryButton.disabled=!snapshot;
   if(!snapshot){activeId=null;railKey='';railGeneration++;rail.replaceChildren();controls.clear();workspace.releasePreview();drawer.hidden=true;setNote('Select an available operator.');return;}
   const id=snapshot.member.id,changed=id!==activeId;
   const preview=workspace.mountPreview(previewHost,snapshot.member,'full',azimuths.get(id),'studio');
   const restoreView=restoreDraftView;
   if(changed||restoreView){lastContextSlot=undefined;preview.setAzimuth(azimuths.get(id)??.72);preview.setZoomScale(zooms.get(id)??1);restoreDraftView=false;}
   activeId=id;preview.setOnTapSlot(select);applyInspection(preview);
   const nextRailKey=JSON.stringify([id,STUDIO_GROUPS.map(g=>g.slots.filter(s=>snapshot?.sources.has(s)))]);
   if(nextRailKey!==railKey){railKey=nextRailKey;railGeneration++;rail.replaceChildren();controls.clear();
   for(const group of STUDIO_GROUPS){
    const slots=group.slots.filter(s=>snapshot?.sources.has(s));if(!slots.length)continue;
    const button=doc.createElement('button');button.type='button';button.textContent=group.label;button.dataset.group=group.id;
    const generation=railGeneration;
    button.addEventListener('click',()=>{
     if(disposed||referenceActive||comparing||generation!==railGeneration)return;
     const previous=groupMemory.get(group.id);
     actions.selectCategory(selected&&group.slots.includes(selected)?null:previous&&slots.includes(previous)?previous:slots[0]);
    });rail.append(button);controls.set(group.id,button);
   }}
   showCategory();
   // Context selection can reset framing; restore the draft orbit only after it has settled on its component.
   if(restoreView&&!changed){const memory=cameras.get(id);if(memory)preview.restoreStudioCameraMemory(memory);else{preview.setAzimuth(azimuths.get(id)??.72);preview.setZoomScale(zooms.get(id)??1);}}
  }
  function backFromEquipment():boolean{
   if(identityOpen){identityOpen=false;clothesOverride=null;drawerOverride=null;showCategory();return true;}
   if(nightVisionOpen&&selected==='head'){nightVisionOpen=false;workspace.retireGallery();gallery=null;showCategory();return true;}
   if(shieldOpen&&selected==='armor'){shieldOpen=false;workspace.retireGallery();gallery=null;showCategory();return true;}
   if((secondaryOpen||attachmentsOpen)&&selected==='primary'){secondaryOpen=false;attachmentsOpen=false;workspace.retireGallery();gallery=null;showCategory();return true;}
   const c=activeAppearanceContext;
   if(c&&c.tab!=='items'){
    tabMemory.set(c.tabKey,'items');drawerOverride=null;showCategory();return true;
   }
   if(c&&c.component!=='equipment'){itemGroupMemory.set(c.itemKey,'equipment');showCategory();return true;}
   if(route.category){actions.selectCategory(null);return true;}return false;
  }
  function dispose(){if(disposed)return;disposed=true;clearSecondaryThumbs();doc.removeEventListener('pointerdown',outsidePopup,true);doc.removeEventListener('keydown',escapePopup,true);try{closeReference(undefined,false);if(appearanceHost)clearStudioAppearance(appearanceHost);rememberOrbit();workspace.dispose();}finally{root.remove();mounted=false;}}
  try{refresh();}catch(error){dispose();throw error;}
  return {update(next:StudioRoute){
   if(disposed)return;if(next.workspace!=='operators')throw new Error('Operator route required');
   const changed=next.operatorId!==route.operatorId;if(changed)closeReference(undefined,false);if(changed||next.category!==route.category){identityOpen=false;setPopup(null);secondaryOpen=false;attachmentsOpen=false;shieldOpen=false;nightVisionOpen=false;clothesOverride=null;identityFace=false;drawerOverride=null;}route=next;
   if(changed||comparing)refresh();else showCategory();
  },back(){const dialog=root.querySelector<HTMLDialogElement>('dialog[open]');if(dialog){dialog.close();return true;}if(popup){setPopup(null);return true;}if(referenceActive){if(!referenceSession?.back?.())closeReference();return true;}if(comparing){refresh();return true;}return backFromEquipment();},dispose};
 };
}
