import {memberCarriedPayload} from '../equipment-carried-burden.ts';
import {createEquipmentReadinessPanel} from './equipment-readiness-panel.ts';
import {refreshQuickPlayPreparedRoster} from '../breach-quickplay-kit-preferences.ts';
import {carriedEquipmentSummary} from '../equipment-carried-burden.ts';
import {createIlluminationChoices} from './illumination-equipment-choices.ts';
import {createShieldEquipmentChoices} from './shield-equipment-choices.ts';
import type {ShieldModel} from '../equipment-shields.ts';
import {uiNode as node,uiButton as command} from './dom-elements.ts';
/** Primary Quick Play entry and reusable in-mission scenario creator.
 * Opening the overlay never replaces the live tactical session.
 */
import {defaultQuickPlaySettings,QUICK_PLAY_BUILDINGS,
 QUICK_PLAY_MISSIONS,QUICK_PLAY_INCIDENTS,quickPlayIncidentDefinition,
 type QuickPlaySettings,type QuickPlayIncident,
 type QuickPlaySize,type QuickPlayMission,type QuickPlayPresence,
 type QuickPlayCivilians,type QuickPlayObjectiveIntel} from '../quick-play-settings.ts';
import type {BuildingArchetype} from '../breach-site.ts';
import type {RosterState} from '../breach-roster.ts';
import {catalogOutfitterSources,catalogOutfitterThumbnailTarget,rosterCatalogName} from './outfitter-choice-sources.ts';
import {createOutfitterZoneNav,previewFocusForOutfitterSlot} from './outfitter-zone-nav.ts';
import {equipRosterShield,equipRosterNightVision,configureRosterWeapon,equipRosterGear} from '../breach-roster.ts';
import {issuedNightVision,type NightVisionModel,type LoadoutSlot} from '../equipment-loadouts.ts';
import type {CarryGearSlot} from '../equipment-carry-gear-change.ts';
import {createEquipmentWorkspace} from './equipment-workspace.ts';
import './campaign-outfitter-gallery.css';
import {initialFieldInventory,type FieldInventory,type FieldCarryLocation} from '../equipment-field-inventory.ts';
import {FieldInventoryUndoHistory} from '../equipment-field-undo.ts';
import {createFieldGadgetEditor} from './field-gadget-editor.ts';
import {createLoadoutSquadRail} from './loadout-squad-rail.ts';
import './quick-play-configurator.css';

const STORAGE_KEY='fieldwork.quickplay.generator.v1';
function readSettings():QuickPlaySettings{
 const fallback=defaultQuickPlaySettings();
 try{
  const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)??'null') as
    Partial<QuickPlaySettings>|null;
  if(!saved)return fallback;
  const buildings=QUICK_PLAY_BUILDINGS.filter(b=>
    Array.isArray(saved.buildings)&&saved.buildings.includes(b));
  return {
    seed:saved.seed===null||saved.seed===undefined?null:
      Number.isInteger(saved.seed)&&saved.seed>=1&&saved.seed<=0xffffffff?
        saved.seed:null,
    size:['random','small','medium','large'].includes(saved.size??'')?
      saved.size!:fallback.size,
    buildings,
    mission:(['random',...QUICK_PLAY_MISSIONS] as string[]).includes(saved.mission??'')?
      saved.mission!:fallback.mission,
    incident:(['random',...QUICK_PLAY_INCIDENTS] as string[]).includes(saved.incident??'')?
      saved.incident!:fallback.incident,
    presence:['random','light','typical','heavy'].includes(saved.presence??'')?
      saved.presence!:fallback.presence,
    civilians:['scenario','on','off'].includes(saved.civilians??'')?
      saved.civilians!:fallback.civilians,
    objectiveIntel:['unknown','approximate','confirmed','random'].includes(
      saved.objectiveIntel??'')?saved.objectiveIntel!:fallback.objectiveIntel
  };
 }catch{return fallback;}
}
function saveSettings(settings:QuickPlaySettings){
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(settings));}
 catch{/* Optional local persistence; private browsing remains supported. */}
}
function picker(title:string,values:readonly [string,string][],
 onChange:(value:string)=>void){
 const group=node('label','fw-quick-config-field');
 group.append(node('span','',title));
 const select=node('select');
 for(const [value,label] of values){
  const option=node('option','',label);option.value=value;select.append(option);
 }
 select.addEventListener('change',()=>onChange(select.value));
 group.append(select);return {group,select};
}
export function createQuickPlayConfigurator(options:{
 randomSeed:()=>number;
 onGenerate:(settings:QuickPlaySettings)=>void;
 onVisibilityChange?:(visible:boolean)=>void;
 getRoster?:()=>RosterState;
 /** Host must use unified owner transactions and deployment together. */
 carryMode?:'unified';
 onEquipField?:(id:string,inventory:FieldInventory)=>boolean;
 onMoveMagazine?:(id:string,magazineId:string,to:FieldCarryLocation)=>boolean;
 onEquipCarryGear?:(id:string,slot:CarryGearSlot,itemId:string)=>boolean;
 onEquipGear?:(id:string,slot:LoadoutSlot,itemId:string)=>boolean;
 onEquipShield?:(id:string,model:ShieldModel|null)=>boolean;
 onEquipNightVision?:(id:string,model:NightVisionModel|null)=>boolean;
 onEquipLaser?:(id:string,partId:string)=>boolean;
 onEquipLight?:(id:string,partId:string)=>boolean;
 onEquipWeaponPreset?:(id:string,presetId:string)=>boolean;
 onCopyCarryLayout?:(sourceId:string,targetId:string)=>boolean;
}){
 let settings=readSettings();
 let previouslyFocused:HTMLElement|null=null;
 const backdrop=node('section','fw-quick-config-backdrop');
 backdrop.hidden=true;
 const dialog=node('main','fw-quick-config-dialog');
 dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
 dialog.setAttribute('aria-label','Quick Play mission setup');
 const header=node('header','fw-quick-config-heading');
 const identity=node('div');
 identity.append(node('small','','FIELDWORK / QUICK PLAY'),
   node('h2','','MISSION SETUP'));
 const close=command('✕ CLOSE',()=>hide(),'fw-quick-config-close');
 header.append(identity,close);
 const intro=node('p','fw-quick-config-intro',
  'Build a standalone operation. Leave options on Random for fresh scenarios.');
 const content=node('div','fw-quick-config-content');
 const seedGroup=node('label','fw-quick-config-field fw-quick-config-seed');
 seedGroup.append(node('span','','SITE SEED'));
 const seedRow=node('div','fw-quick-config-seed-row');
 const seedInput=node('input');seedInput.type='number';seedInput.min='1';
 seedInput.max='4294967295';seedInput.step='1';seedInput.placeholder='RANDOM';
 seedInput.setAttribute('aria-label','Seed, blank for random');
 const dice=command('RANDOM SEED',()=>{settings.seed=null;seedInput.value='';update();});
 dice.title='Use a random seed when generating the next mission';
 dice.setAttribute('aria-label','Use random site seed');
 seedRow.append(seedInput,dice);seedGroup.append(seedRow);
 seedInput.addEventListener('input',()=>{
  settings.seed=seedInput.value===''?null:Number(seedInput.value);
  update();
 });
 const size=picker('BUILDING SIZE',[
  ['random','Random'],['small','Small'],['medium','Medium'],['large','Large']
 ],v=>{settings.size=v as QuickPlaySize;update();});
 const mission=picker('MISSION OBJECTIVE',[
  ['random','Random'],['clear','Clear'],['intel','Gather intel'],
  ['rescue','Rescue'],['hold','Hold'],['capture','Capture']
 ],v=>{
   settings.mission=v as QuickPlayMission;
   const current=quickPlayIncidentDefinition(settings.incident);
   if(current&&v!=='random'&&!current.missions.some(kind=>kind===v))
     settings.incident='random';
   render();
 });
 const incident=picker('INCIDENT',[
  ['random','Random case'],
  ['warrant-service','High-Risk Warrant · Capture'],
  ['missing-person','Missing Person · Rescue'],
  ['evidence-seizure','Evidence Seizure · Intel']
 ],v=>{
  settings.incident=v as QuickPlayIncident;
  const selected=quickPlayIncidentDefinition(settings.incident);
  if(selected)settings.mission=selected.missions[0];
  render();
 });
 const presence=picker('ARMED PRESENCE',[
  ['random','Random'],['light','Light'],['typical','Typical'],
  ['heavy','Heavy']
 ],v=>{settings.presence=v as QuickPlayPresence;update();});
 const civilians=picker('AMBIENT CIVILIANS',[
  ['scenario','Scenario appropriate'],['on','Allowed where appropriate'],
  ['off','Off (rescue targets remain)']
 ],v=>{settings.civilians=v as QuickPlayCivilians;update();});
 const objectiveIntel=picker('OBJECTIVE INTELLIGENCE',[
  ['unknown','Unknown · search required'],
  ['approximate','Approximate · broad area'],
  ['confirmed','Confirmed · exact location'],
  ['random','Random · seed-determined']
 ],v=>{settings.objectiveIntel=v as QuickPlayObjectiveIntel;update();});
 const fieldGrid=node('div','fw-quick-config-grid fw-quick-config-primary');
 fieldGrid.append(incident.group,mission.group,size.group);
 const advanced=node('details','fw-quick-config-advanced');
 advanced.append(node('summary','','ADVANCED · SITE & CONDITIONS'));
 const advancedBody=node('div','fw-quick-config-advanced-content');
 const conditions=node('div','fw-quick-config-grid');
 conditions.append(presence.group,civilians.group,objectiveIntel.group);
 const buildingDisclosure=node('details','fw-quick-config-building-details');
 const buildingDisclosureSummary=node('summary','','BUILDING TYPES');
 const buildingSection=node('section','fw-quick-config-buildings');
 const buildingHeader=node('div','fw-quick-config-building-header');
 const buildingActions=node('div','fw-quick-config-building-actions');
 const checks=node('div','fw-quick-config-checks');
 const checkInputs=new Map<BuildingArchetype,HTMLInputElement>();
 function chooseBuildings(value:BuildingArchetype[]){
  settings.buildings=[...value];update();
 }
 buildingActions.append(
  command('ALL',()=>chooseBuildings([...QUICK_PLAY_BUILDINGS])),
  command('NONE',()=>chooseBuildings([])),
  command('RANDOM SET',()=>{
   const seed=options.randomSeed();
   const enabled=QUICK_PLAY_BUILDINGS.filter((_,i)=>
     (Math.imul(seed^(i+11),0x9e3779b1)>>>0)%3!==0);
   chooseBuildings(enabled.length?enabled:[QUICK_PLAY_BUILDINGS[seed%QUICK_PLAY_BUILDINGS.length]]);
  })
 );
 buildingHeader.append(buildingActions);
 for(const kind of QUICK_PLAY_BUILDINGS){
  const label=node('label','fw-quick-config-building');
  const checkbox=node('input');checkbox.type='checkbox';checkbox.value=kind;
  checkbox.addEventListener('change',()=>{
   const enabled=new Set(settings.buildings);
   if(checkbox.checked)enabled.add(kind);else enabled.delete(kind);
   chooseBuildings([...enabled]);
  });
  checkInputs.set(kind,checkbox);
  label.append(checkbox,node('span','',kind.toUpperCase()));
  checks.append(label);
 }
 buildingSection.append(buildingHeader,checks);
 buildingDisclosure.append(buildingDisclosureSummary,buildingSection);
 advancedBody.append(seedGroup,conditions,buildingDisclosure);
 advanced.append(advancedBody);
 const squadPrep=node('details','fw-quick-config-squad-prep');
 const squadLabel=node('summary','','SQUAD EQUIPMENT');
 const squadContent=node('div','fw-quick-config-advanced-content');
 let selectedSquadMember:string|null=null;
 let selectedSquadSlot:LoadoutSlot='primary';
 const fieldUndo=new FieldInventoryUndoHistory();
 const equipmentWorkspace=createEquipmentWorkspace();
 const disposeSquadPreview=()=>equipmentWorkspace.dispose();
 let drawerScroll=0;
 const renderSquadPrep=()=>{
  if(!options.getRoster||!options.onEquipField)return;
  const members=options.getRoster().members;
  drawerScroll=squadContent.querySelector<HTMLElement>('.fw-quick-prep-drawer')?.scrollTop??drawerScroll;
  equipmentWorkspace.beginRender();
  squadContent.replaceChildren();
  const selected=members.find(m=>m.id===selectedSquadMember)??members[0];
  if(!selected){equipmentWorkspace.dispose();return;}
  selectedSquadMember=selected.id;
  const stage=node('section','fw-quick-prep-stage');
  const drawer=node('section','fw-quick-prep-drawer');
  drawer.setAttribute('aria-label','Equipment choices');
  squadContent.append(stage,drawer);
  stage.append(createLoadoutSquadRail(members.map(m=>({
   id:m.id,name:m.callsign.toUpperCase(),detail:rosterCatalogName(m.weaponConfiguration)
  })),selected.id,id=>{selectedSquadMember=id;renderSquadPrep();}));
  const hint=node('p','fw-quick-config-intro',
   'Ready this squad before generating a mission. Changes apply to the next Quick Play operation.');
  let readinessPanel=createEquipmentReadinessPanel(refreshQuickPlayPreparedRoster(options.getRoster()).members,undefined,undefined,options.carryMode);
  drawer.append(hint);
  const load=carriedEquipmentSummary(selected.loadout,selected.weaponConfiguration,{magazine:selected.magazine,reserve:selected.reserve,insertedMagazineId:selected.loadedMagazineId,spareMagazines:selected.magazines});
  const burdenNote=node('small','campaign-note',load.kg.toFixed(1)+' kg issued · '+Math.round(load.mobility*100)+'% mobility');
  stage.append(burdenNote);
  const previewHost=node('div','fw-prep-operator-viewer fw-quick-config-operator-preview');
  previewHost.setAttribute('aria-label','Rotatable 3D Quick Play operator equipment');
  stage.append(previewHost);
  equipmentWorkspace.mountPreview(previewHost,selected,'carry');
  const refreshReadiness=()=>{
   const latest=options.getRoster?.().members??members;
   const next=createEquipmentReadinessPanel(refreshQuickPlayPreparedRoster({version:1,members:latest}).members,undefined,undefined,options.carryMode);
   readinessPanel.replaceWith(next);readinessPanel=next;
   const member=latest.find(m=>m.id===selected.id);
   if(member){const burden=carriedEquipmentSummary(member.loadout,member.weaponConfiguration,{magazine:member.magazine,reserve:member.reserve,insertedMagazineId:member.loadedMagazineId,spareMagazines:member.magazines});
    burdenNote.textContent=burden.kg.toFixed(1)+' kg issued · '+Math.round(burden.mobility*100)+'% mobility';}
  };
  const illumination=node('section','fw-quick-illumination-grid');
  const roster=options.getRoster();
  const choice=(label:string,current:string,rows:readonly (readonly [string,string])[],can:(value:string)=>boolean,apply:(value:string)=>boolean)=>{
   illumination.append(createIlluminationChoices(label,current,rows,can,value=>{
    if(!apply(value))return;
    renderSquadPrep();
    Array.from(squadContent.querySelectorAll<HTMLButtonElement>('.fw-illumination-option'))
     .find(b=>b.closest<HTMLElement>('.fw-illumination-choices')?.dataset.choiceGroup===label&&b.dataset.choiceValue===value)?.focus({preventScroll:true});
   }));
  };
  if(options.onEquipLight)choice('WEAPON LIGHT',selected.weaponConfiguration.slots.light,
   [['light-none','None'],['light-compact','Compact flashlight']],
   value=>configureRosterWeapon(roster,selected.id,'light',value)!==roster,
   value=>options.onEquipLight?.(selected.id,value)??false);
  if(options.onEquipLaser)choice('LASER DEVICE',selected.weaponConfiguration.slots.laser??'laser-none',
   [['laser-none','None'],['laser-red','Red'],['laser-green','Green'],['laser-ir','Infrared (NVG only)']],
   value=>configureRosterWeapon(roster,selected.id,'laser',value)!==roster,
   value=>options.onEquipLaser?.(selected.id,value)??false);
  if(options.onEquipGear)choice('PORTABLE LIGHT',selected.loadout.slots.utility==='utility-ir'?'ir':selected.loadout.slots.utility==='utility-light'?'on':'off',
   [['off','None'],['on','Portable flashlight (utility)'],['ir','IR illuminator (NVG only)']],
   value=>equipRosterGear(roster,selected.id,'utility',value==='ir'?'utility-ir':value==='on'?'utility-light':'utility-none',options.carryMode)!==roster,
   value=>options.onEquipGear?.(selected.id,'utility',value==='ir'?'utility-ir':value==='on'?'utility-light':'utility-none')??false);
  if(options.onEquipNightVision)choice('NIGHT VISION',issuedNightVision(selected.loadout)??'none',
   [['none','None'],['monocular','Monocular NVG'],['dual-tube','Dual-tube NVG']],
   value=>equipRosterNightVision(roster,selected.id,value==='none'?null:value as NightVisionModel,options.carryMode)!==roster,
   value=>options.onEquipNightVision?.(selected.id,value==='none'?null:value as NightVisionModel)??false);
  drawer.append(illumination,readinessPanel);
  if(options.onEquipShield)drawer.append(createShieldEquipmentChoices(selected.loadout.shield,{
    canChoose:model=>equipRosterShield(roster,selected.id,model,options.carryMode)!==roster,
    renderModel:(model,isCurrent)=>equipmentWorkspace.preview?.renderModelThumbnailAsync({kind:'gear',slot:'armor',itemId:selected.loadout.slots.armor,shieldPreview:model},isCurrent)??Promise.resolve(null),
    choose:model=>{if(options.onEquipShield?.(selected.id,model))renderSquadPrep();}
  }));
  // Share the Campaign Armory gallery; physical item editing retains the
  // existing validated field inventory controls, opened only on demand.
  const galleryHost=node('div','fw-quick-outfitter-main');
  const carryPanel=node('section','fw-quick-outfitter-carry');
  carryPanel.hidden=true;
  const gadgetHost=node('div','fw-quick-config-field-gear');
  carryPanel.append(command('‹ BACK TO EQUIPMENT',()=>{
   carryPanel.hidden=true;galleryHost.hidden=false;
  },'fw-quick-outfitter-back'),gadgetHost);
  drawer.append(galleryHost,carryPanel);
  const renderGadgets=(operator:typeof selected)=>{
   const applyChange=(targetId:string,inventory:FieldInventory,undo=false)=>{
    const before=options.getRoster?.().members.find(m=>m.id===targetId);
    if(!before||!options.onEquipField?.(targetId,inventory))return false;
    const after=options.getRoster?.().members.find(m=>m.id===targetId);
    if(after){
     if(undo)fieldUndo.clear(targetId);
     else fieldUndo.record(targetId,
      before.loadout.fieldInventory??initialFieldInventory(before.loadout),
      after.loadout.fieldInventory??initialFieldInventory(after.loadout));
    }
    return true;
   };
   const openDisclosures=new Set(Array.from(gadgetHost.querySelectorAll<HTMLDetailsElement>('details[open]')).map(detail=>detail.className));
   const oldLocation=gadgetHost.querySelector<HTMLElement>('.fw-field-inventory')?.dataset.activeLocation;
   gadgetHost.replaceChildren(createFieldGadgetEditor({
    loadout:operator.loadout,magazines:operator.magazines,
    automatic:options.carryMode==='unified'?operator:undefined,
     onInspectLocation:location=>equipmentWorkspace.preview?.highlightCarryLocation(location),
   onInspectItem:item=>equipmentWorkspace.preview?.inspectCarryItem(item),
   onModelThumbnail:item=>equipmentWorkspace.preview?.renderModelThumbnail(item)??null,
    onMoveMagazine:options.onMoveMagazine?(magazineId,to,focusLabel)=>{
     const scroll=drawer.scrollTop;
     if(!options.onMoveMagazine?.(operator.id,magazineId,to))return;
     const changed=options.getRoster?.().members.find(m=>m.id===operator.id);
     if(!changed)return;
     renderGadgets(changed);drawer.scrollTop=scroll;
     equipmentWorkspace.preview?.updateEquipment(changed.weapon,changed.appearanceSeed,
      changed.loadout,changed.weaponConfiguration,changed.magazines,changed.wardrobe);
     if(focusLabel){
      Array.from(gadgetHost.querySelectorAll<HTMLElement>('button[aria-label]'))
       .find(el=>el.getAttribute('aria-label')===focusLabel)
       ?.focus({preventScroll:true});
     }
    }:undefined,
    copyTargets:(options.getRoster?.().members??[]).filter(m=>m.id!==operator.id)
     .map(m=>({id:m.id,name:m.callsign,loadout:m.loadout,magazines:m.magazines})),
    onCopyLayout:options.onCopyCarryLayout?(targetId)=>{
     const scroll=drawer.scrollTop;
     if(!options.onCopyCarryLayout?.(operator.id,targetId))return;
     renderSquadPrep();drawer.scrollTop=scroll;
    }:undefined,
    onCopy:(targetId,inventory)=>{
     if(applyChange(targetId,inventory))renderSquadPrep();
    },
    canUndo:!!fieldUndo.peek(operator.id,
     operator.loadout.fieldInventory??initialFieldInventory(operator.loadout)),
    onUndo:()=>{
     const previous=fieldUndo.peek(operator.id,
      operator.loadout.fieldInventory??initialFieldInventory(operator.loadout));
     if(previous&&applyChange(operator.id,previous,true)){
      const changed=options.getRoster?.().members.find(m=>m.id===operator.id);
      if(changed){
        renderGadgets(changed);
        equipmentWorkspace.preview?.updateEquipment(changed.weapon,changed.appearanceSeed,
         changed.loadout,changed.weaponConfiguration,changed.magazines,
         changed.wardrobe);
       }
     }
    },
    onCommit:(inventory,preferredFocus)=>{
     const prior=preferredFocus??(document.activeElement instanceof HTMLElement?
      document.activeElement.getAttribute('aria-label'):null);
     const scroll=drawer.scrollTop;
     if(!applyChange(operator.id,inventory))return;
     const changed=options.getRoster?.().members.find(m=>m.id===operator.id);
     if(!changed)return;
     renderGadgets(changed);
     drawer.scrollTop=scroll;
     equipmentWorkspace.preview?.updateEquipment(changed.weapon,changed.appearanceSeed,
       changed.loadout,changed.weaponConfiguration,changed.magazines,
       changed.wardrobe);
     if(prior){
      const target=Array.from(gadgetHost.querySelectorAll<HTMLElement>(
       'button[aria-label],select[aria-label]')).find(el=>
        el.getAttribute('aria-label')===prior&&
        !(el as HTMLButtonElement|HTMLSelectElement).disabled);
      target?.focus({preventScroll:true});
     }
    }
   }));
   if(oldLocation)gadgetHost.querySelector<HTMLButtonElement>('.fw-field-inventory-zone-jump[data-location="'+oldLocation+'"]')?.click();
   for(const detail of gadgetHost.querySelectorAll<HTMLDetailsElement>('details'))if(openDisclosures.has(detail.className))detail.open=true;
   refreshReadiness();
  };
  // The gallery reads the catalog directly; there are no throwaway selects.
  const sources=catalogOutfitterSources(selected.loadout,selected.weaponConfiguration);
  let showGallery:(slot:LoadoutSlot)=>void=()=>{};
  const zones=createOutfitterZoneNav({
   navClass:'fw-quick-outfitter-zones',
   buttonClass:'fw-quick-outfitter-zone',
   selected:selectedSquadSlot,
   onSelect:slot=>{
    selectedSquadSlot=slot;
    showGallery(slot);
    equipmentWorkspace.preview?.setSelectedSlot(slot);
    equipmentWorkspace.preview?.focusOn(previewFocusForOutfitterSlot(slot));
   }
  });
  const chooseSlot=zones.select;
  galleryHost.append(zones.nav);
  const gallery=equipmentWorkspace.mountGallery(selected.id,{
   host:galleryHost,sources,kit:selected.loadout,weaponConfiguration:selected.weaponConfiguration,magazines:selected.magazines,payload:memberCarriedPayload(selected),
   locked:false,
   renderModel:(slot,itemId,valid)=>equipmentWorkspace.preview?.renderModelThumbnailAsync(
    catalogOutfitterThumbnailTarget(selected.loadout,selected.weaponConfiguration,slot,itemId),valid)??null,
   onEquip:(slot,itemId)=>{
    let changed=false;
    if(slot==='primary')
     changed=options.onEquipWeaponPreset?.(selected.id,itemId)??false;
    else if(slot==='rig'||slot==='belt'||slot==='backpack')
     changed=options.onEquipCarryGear?.(selected.id,slot,itemId)??false;
    else changed=options.onEquipGear?.(selected.id,slot,itemId)??false;
    if(changed){const scroll=drawer.scrollTop;renderSquadPrep();drawer.scrollTop=scroll;}
   },
   onAutoPack:()=>{
    const pack=[...gadgetHost.querySelectorAll<HTMLButtonElement>('button')]
     .find(el=>el.textContent?.trim()==='AUTO PACK');
    if(pack&&!pack.disabled)pack.click();
   },
   onArsenal:()=>{},arsenalDisabled:true,
   onInspect:(slot,itemId)=>equipmentWorkspace.preview?.selectItemDot(
    itemId?{kind:'gear',slot,itemId:slot==='primary'?selected.loadout.slots.primary:itemId}:null),
   onSelectCategory:chooseSlot,
   onAdvanced:()=>{
    galleryHost.hidden=true;carryPanel.hidden=false;
    renderGadgets(options.getRoster?.().members.find(m=>m.id===selected.id)??selected);
   }
  });
  showGallery=gallery.show;
  equipmentWorkspace.preview?.setOnTapSlot(slot=>chooseSlot(slot));
  chooseSlot(selectedSquadSlot);
  drawer.scrollTop=drawerScroll;
 };
 squadPrep.append(squadLabel,squadContent);
 squadPrep.addEventListener('toggle',()=>{
  dialog.classList.toggle('fw-quick-config-preparing',squadPrep.open);
  if(squadPrep.open&&!backdrop.hidden){content.scrollTop=0;renderSquadPrep();}
   else {drawerScroll=0;disposeSquadPreview();}
 });
 const summary=node('p','fw-quick-config-summary');
 const error=node('p','fw-quick-config-error');error.setAttribute('role','status');
 const footer=node('footer','fw-quick-config-footer');
 const start=command('GENERATE MISSION',()=>generate(),'fw-quick-config-start');
 const randomMission=command('GENERATE RANDOM',()=>{
   settings=defaultQuickPlaySettings();render();generate();
 });
 randomMission.title='Immediately generate a mission using random scenario settings';
 randomMission.setAttribute('aria-label','Generate a random mission now');
 footer.append(randomMission,start);
 content.append(fieldGrid,squadPrep,advanced,summary,error);
 dialog.append(header,intro,content,footer);
 backdrop.append(dialog);document.body.append(backdrop);
 backdrop.addEventListener('click',e=>{
  if(e.target===backdrop)hide();
 });
 backdrop.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();hide();}
  // Keep keyboard navigation inside the modal.
  if(e.key==='Tab'){
   const items=[...dialog.querySelectorAll<HTMLElement>(
    'button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')].filter(el=>el.getClientRects().length>0&&!el.closest('[hidden]'));
   const first=items[0],last=items.at(-1);
   if(e.shiftKey&&document.activeElement===first){
    e.preventDefault();last?.focus();
   }else if(!e.shiftKey&&document.activeElement===last){
    e.preventDefault();first?.focus();
   }
  }
 });
 function update(){
  error.textContent='';
  const count=settings.buildings.length;
  buildingDisclosureSummary.textContent='ALLOWED BUILDINGS · '+count+
   ' / '+QUICK_PLAY_BUILDINGS.length+' SELECTED';
  const selectedIncident=quickPlayIncidentDefinition(settings.incident);
  const incidentBuildings=!selectedIncident?.buildings||
   settings.buildings.some(b=>selectedIncident.buildings!.includes(b));
  const incidentMission=!selectedIncident||settings.mission==='random'||
   selectedIncident.missions.includes(settings.mission);
  const validSeed=settings.seed===null||
   (Number.isInteger(settings.seed)&&settings.seed>=1&&settings.seed<=0xffffffff);
  summary.textContent=(selectedIncident?selectedIncident.name:'Random incident')+
   ' · '+(settings.mission==='random'?'Random objective':settings.mission)+
   ' · '+(settings.size==='random'?'Random size':settings.size)+
   ' · Objective intel: '+settings.objectiveIntel+
   (settings.seed===null?'':' · Seed '+settings.seed);
  if(!count||!validSeed||!incidentBuildings){
   advanced.open=true;
   if(!count||!incidentBuildings)buildingDisclosure.open=true;
  }
  start.disabled=count===0||!validSeed||!incidentBuildings||!incidentMission;
  if(!count)error.textContent='Enable at least one building type.';
  else if(!validSeed)error.textContent='Seed must be a whole number from 1 to 4294967295.';
  else if(!incidentBuildings)error.textContent=
   'This incident needs a compatible building type. Adjust allowed buildings.';
  else if(!incidentMission)error.textContent=
   'This incident requires a different mission objective.';
  for(const [kind,input] of checkInputs)
   input.checked=settings.buildings.includes(kind);
  saveSettings(settings);
 }
 function render(){
  seedInput.value=settings.seed===null?'':String(settings.seed);
  size.select.value=settings.size;mission.select.value=settings.mission;
  incident.select.value=settings.incident;
  presence.select.value=settings.presence;
  civilians.select.value=settings.civilians;
  objectiveIntel.select.value=settings.objectiveIntel;update();
 }
 function hide(returnFocus=true){
   disposeSquadPreview();
  backdrop.hidden=true;
  options.onVisibilityChange?.(false);
  if(returnFocus&&previouslyFocused?.isConnected&&!previouslyFocused.hidden)
   previouslyFocused.focus({preventScroll:true});
  previouslyFocused=null;
 }
 function generate(){
  update();if(start.disabled)return;
  const recipe:QuickPlaySettings={...settings,buildings:[...settings.buildings]};
  hide(false);options.onGenerate(recipe);
 }
 render();
 return {
  open(){previouslyFocused=document.activeElement instanceof HTMLElement?
     document.activeElement:null;backdrop.hidden=false;
     dialog.classList.toggle('fw-quick-config-preparing',squadPrep.open);
     if(squadPrep.open)renderSquadPrep();
     options.onVisibilityChange?.(true);close.focus();},
  close:hide,
  get isOpen(){return !backdrop.hidden;},
  getSettings:()=>({...settings,buildings:[...settings.buildings]})
 };
}
