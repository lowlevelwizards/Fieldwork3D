import {canRetrieveHandheldFlashlight} from '../breach-handheld-flashlight.ts';
import {hasIssuedPrimary} from '../equipment-loadouts.ts';
import {canEquipDroppedPrimary} from '../breach-firearm-transfer.ts';
import {projectedShieldState,shieldIsHeld,requestShieldState,type ShieldCommand} from '../breach-shield-state.ts';
import {windowCoveringLabel} from '../breach-window-coverings.ts';
import {hardCoveringBlocksPaneContact} from '../breach-window-covering-physical.ts';
import {nearestCoveringInteraction,coveringActorAvailable,COVERING_ACTION_LABELS} from '../breach-window-covering-interaction.ts';
import {casualtyCondition} from '../breach-casualty-status.ts';
import {bleedingRate} from '../breach-medical-wounds.ts';
import {captureVitalStatus} from '../breach-capture-vitals.ts';
import {medicalTreatmentChoices,medicalPatientStatus,
 type MedicalPatientChoice} from '../breach-medical-target-choices.ts';
/** Contextual command palette presentation and spatial placement.
 * Receives read-only, already-authorized action descriptors. NEVER validates,
 * queues or executes tactical commands. Both layouts share one DOM dispatcher.
 */
import {doorCenter,type Door,type Pt} from '../breach-core.ts';
import {brokenDoorKnown,knownEntryDoor} from '../breach-intel.ts';
const paletteDistance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
import {canRelocateCover} from '../breach-movable-cover.ts';
import {nearestBashableWindow} from '../breach-window-bash.ts';
import {siteFixtureSwitchPowered} from '../equipment-site-power.ts';
import {currentControlState,plannedPowerControlState,powerControlLabel} from '../equipment-site-power-controls.ts';
import {visibleTacticalPerson} from './tactical-person-status.ts';
import {interactionTargets,type InteractionTarget} from './interaction-targets.ts';
import {coverTargetToken} from '../worldgen/site-object-identity.ts';
import {nearbyElectricalDevices,visibleElectricalDevices,electricalDeviceLabel,type ElectricalDevice} from './electrical-presentation.ts';
import {clearsWatch} from '../breach-plan.ts';
import {equippedEntryMethods} from '../equipment-entry-tools.ts';
import {entryToolVerdict} from '../breach-entry-tools.ts';
import {team,enemies,isSeen,inSight,plannedControl,liveVisibility,liveBodyVisible,
 hasInterruptedSquadEntry,canEdit,type Session,type TeamActor} from '../breach-game.ts';
import {sweptBodyClear} from '../breach-navigation.ts';
import {sessionWorldGeometry} from '../breach-world-context.ts';
import {nearestContextCivilian} from '../breach-civilian-context-selection.ts';
import {nearestSuspectContext,type SuspectCommand} from '../breach-personnel-context.ts';
import {spokenChallengeClear} from '../breach-suspect-compliance.ts';
import {finalPoint} from '../breach-game.ts';
import {placeContextMenu,type AvoidRect,type ScreenPath,type MenuSide}
  from '../breach-context-placement.ts';
import {PaletteMotion} from './palette-motion.ts';
import {plannedSecondaryHand} from '../secondary-switching.ts';
import {selectedDoorStackFormation}
 from '../breach-stack-formation-selection.ts';
import {selectAccessibleSecondaryMagazine} from '../secondary-timed-reload.ts';
import {projectedTransportPatient} from '../breach-transport-controls.ts';
import {availableFlashOrders} from './tactical-command-affordances.ts';
import {optionalUtilityAllowance} from './optional-utility-presentation.ts';
import {availableThrowableOrders,availableWedgeOrders,availableChargeOrders,availableMarkerOrders} from '../breach-utility-budget.ts';
import {contextActionChoices,type ContextAction,type ContextOptions}
  from './context-actions.ts';
import {partitionContextActions,projectPersonActionSurface} from './context-action-presentation.ts';
import {installPalettePointerGuard} from './palette-pointer-guard.ts';
import {nearestPaletteCandidate,canOfferRouteEndCivilianAction}
 from './tactical-selection-presentation.ts';

export function availablePaletteActions(watchSelected:boolean,options:ContextOptions):ContextAction[]{
  return watchSelected?[
    {id:'ctxWatch',label:'RETARGET',group:'primary',pressed:true,
      title:'Choose a new point for this active WATCH'},
    {id:'ctxDelete',label:'DELETE WATCH',group:'destructive',
      title:'Stop tracking this point; leave movement orders unchanged'}
  ]:contextActionChoices(options);
}

export type PaletteContext={
  state:Session;actor:TeamActor;selected:string;
  node:TeamActor['plan'][number]|undefined;
  selectedWatch:Pt|null;door:Door|undefined;doorStatus?:string;powerMarker?:InteractionTarget;
  personFocusId?:string|null;
  powerDevice?:ElectricalDevice;
  objectTarget?:InteractionTarget;
  actions:readonly ContextAction[];
  medicalChoices?:readonly MedicalPatientChoice[];
  width:number;height:number;lastAuthoringAt:number;
};
/** Read-only visibility-limited context inputs, never an order mutation port. */
export type PaletteLiveInput={
 state:Session;actor:TeamActor;selected:string;
 node:TeamActor['plan'][number]|undefined;
 selectedWatch:Pt|null;nearbyDoor:Door|undefined;door:Door|undefined;
 personFocusId?:string|null;
 powerFocusId?:string|null;
 objectFocusId?:string|null;
 medicalCandidate:(at:Pt)=>TeamActor|null;
 width:number;height:number;lastAuthoringAt:number;
};
export function createTacticalPaletteController(config:{
  context:HTMLElement;quickStates:HTMLElement;tacticalHud:HTMLElement;
  play:HTMLElement;briefingPanel:HTMLElement;siteSettings:HTMLElement;
  hint:HTMLElement;feed:HTMLElement;
  worldToScreen:(p:Pt,z:number)=>Pt;
  routePoints:(a:Pt,b:Pt)=>readonly Pt[];
  iconFor:(id:string,label:string)=>string;
  makeIcon:(id:string)=>SVGSVGElement;
  installHelp:(button:HTMLButtonElement)=>void;
  onDismissPerson?:()=>void;
  onLayoutChange?:()=>void;
}){
  const {context}=config;
  const FLOAT_PREF='fieldwork3d.ui.contextLayout';
  let placement:'dock'|'floating'='dock';
  try{placement=localStorage.getItem(FLOAT_PREF)==='floating'?
    'floating':'dock';}catch{/* Optional preference. */}
  const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>(
    '[data-context-layout]'));
  const motion=new PaletteMotion();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const heldPointers=installPalettePointerGuard(context).active;
  const tether=document.createElement('div');
  tether.id='contextTether';
  tether.setAttribute('aria-hidden','true');
  tether.hidden=true;
  document.body.append(tether);
  let contextSignature='',actionSignature='',lastPlacementKey='';
  let treatmentExpanded=false,treatmentScope='',moreExpanded=false,personExpanded=false;
  let lastSide:MenuSide|null=null;
  let paletteWidth=0,paletteHeight=0,tetherBrightUntil=0;
  let exiting:Animation|null=null;
  context.dataset.layout='dock';
  config.tacticalHud.insertBefore(context,config.quickStates);
  function syncLayoutButtons(){
    for(const button of buttons)
      button.setAttribute('aria-pressed',
        String(button.dataset.contextLayout===placement));
  }
  function setPresentation(mode:'dock'|'floating'){
    if(context.dataset.layout===mode)return;
    exiting?.cancel();exiting=null;motion.hide();tether.hidden=true;
    context.dataset.layout=mode;
    if(mode==='dock')config.tacticalHud.insertBefore(context,config.quickStates);
    else document.body.append(context);
    context.style.transform='';
    actionSignature='';lastPlacementKey='';
    paletteWidth=0;paletteHeight=0;
  }
  syncLayoutButtons();
  for(const button of buttons)button.addEventListener('click',()=>{
    const next=button.dataset.contextLayout==='floating'?'floating':'dock';
    if(next===placement)return;
    placement=next;
    try{localStorage.setItem(FLOAT_PREF,next);}catch{}
    syncLayoutButtons();
    config.onLayoutChange?.();
  });
  const availableActions=availablePaletteActions;
  function invalidate(){
    contextSignature='';actionSignature='';lastPlacementKey='';
  }
  function hide(){
    treatmentExpanded=false;treatmentScope='';moreExpanded=false;personExpanded=false;actionSignature='';
    lastPlacementKey='';
    // An exiting floating palette must not accept late clicks.
    context.dataset.owner='';
    context.dataset.scopeKey='';
    const exclusive=!config.siteSettings.hidden||!config.briefingPanel.hidden;
    if(placement!=='floating'||!motion.active){
      exiting?.cancel();exiting=null;motion.hide();tether.hidden=true;
      context.hidden=true;context.style.pointerEvents='none';
      return;
    }
    motion.hide();tether.hidden=true;context.style.pointerEvents='none';
    if(reduced.matches||exclusive){
      exiting?.cancel();exiting=null;context.hidden=true;return;
    }
    exiting?.cancel();
    exiting=context.animate([{opacity:1,scale:1},{opacity:0,scale:.96}],
      {duration:115,easing:'ease-in',fill:'forwards'});
    const exit=exiting;
    exit.onfinish=()=>{
      if(!motion.active){context.hidden=true;exit.cancel();}
      if(exiting===exit)exiting=null;
    };
  }
  function advance(dt:number){
    if(context.hidden||!motion.active){tether.hidden=true;return;}
    motion.step(dt,reduced.matches);
    const x=motion.x.position,y=motion.y.position;
    context.style.transform='translate3d('+x.toFixed(2)+'px,'+
      y.toFixed(2)+'px,0)';
    const ax=motion.anchorX,ay=motion.anchorY;
    const bx=Math.max(x,Math.min(ax,x+paletteWidth));
    const by=Math.max(y,Math.min(ay,y+paletteHeight));
    const dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
    const visible=context.dataset.layout==='floating'&&length>24&&!reduced.matches;
    tether.hidden=!visible;
    if(visible){
      const short=length>390,segment=short?45:length;
      const vx=dx/length,vy=dy/length;
      const sx=short?bx-vx*segment:ax,sy=short?by-vy*segment:ay;
      tether.style.left=sx+'px';tether.style.top=sy+'px';
      tether.style.width=segment+'px';
      tether.style.opacity=performance.now()<tetherBrightUntil?'.75':
        length>390?'.32':length>210?'.22':'.43';
      tether.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    }
  }
  function show({
    state,actor:a,selected,node,selectedWatch,door,doorStatus,personFocusId,powerDevice,powerMarker,objectTarget,
    actions,medicalChoices=[],width:cssW,height:cssH,lastAuthoringAt
  }:PaletteContext){
    setPresentation(placement);
    context.dataset.owner=selected;
    const objectScoped=!!(objectTarget||powerDevice);
    const identity=(objectTarget?'object:'+objectTarget.id:powerDevice?'electrical:'+powerDevice.id:door?'door:'+door.id:node?'node:'+node.id:
      selectedWatch?'active-watch':'here')+'/'+selected+(personFocusId?'/person:'+personFocusId:'');
    if(treatmentScope!==identity){
      treatmentScope=identity;treatmentExpanded=false;moreExpanded=false;personExpanded=!!personFocusId;
    }
    const patientActions:ContextAction[]=treatmentExpanded&&personExpanded&&
      actions.some(choice=>choice.id==='ctxTreat')?
      medicalChoices.map(patient=>({
        id:'ctxTreat:'+patient.id,
        label:(patient.isSelf?'SELF':patient.name.toUpperCase())+
          ' · '+patient.status,
        group:'primary' as const,disabled:!patient.canTreat,
        title:patient.note
      })):[];
    const {personActions,personIds,personExclusive,nonPersonActions}=
      projectPersonActionSurface(actions,personExpanded,!!(door||powerDevice||objectTarget||selectedWatch),!!personFocusId);
    if(!personActions.length&&!personFocusId){personExpanded=false;treatmentExpanded=false;}
    if(personExclusive)moreExpanded=false;
    const routine:ContextAction[]=personExclusive||selectedWatch||objectScoped||door?[]:(['ctxLook','ctxWatch','ctxWait'] as const).filter(id=>!actions.some(a=>a.id===id)).map(id=>({id,label:id.slice(3).toUpperCase(),group:'primary',title:'Operator orientation or wait order'}));
    const partition=partitionContextActions(nonPersonActions,cssW<=360?4:cssW<700?(personActions.length?4:5):(personActions.length?5:6));
    if(powerDevice)Object.assign(partition,{primary:nonPersonActions,more:[]});
    const paletteChoices=[...partition.primary,...partition.more,...(personExclusive?personActions:[]),...patientActions,...routine];
    const waitIndex=paletteChoices.findIndex(choice=>choice.id==='ctxWait');
    if(node?.kind==='wait'&&waitIndex>=0){
      const wait=paletteChoices[waitIndex];
      paletteChoices.splice(waitIndex,1,...[.5,1,2].map(seconds=>({...wait,id:'ctxWait:'+seconds,label:seconds+'s',pressed:node.duration===seconds,title:'Wait '+seconds+' seconds'})));
    }
    if(personFocusId&&!personActions.length||objectScoped&&!actions.length)paletteChoices.push({id:'ctxPersonUnavailable',label:'NO ACTION IN REACH',group:'primary',disabled:true,title:'Move closer or choose a different operator'});
    const routineIds=new Set(routine.map(a=>a.id));
    const overflowIds=new Set(partition.more.map(choice=>choice.id));
    if(!partition.more.length)moreExpanded=false;
    context.dataset.scopeKey=identity;
    context.dataset.personFocused=personFocusId?'true':'false';
    context.dataset.actionMode=personExclusive?'person':objectTarget?'object':powerDevice?'electrical':door?'door':selectedWatch?'watch':'general';
    const changed=contextSignature!==identity;
    if(changed){
      actionSignature='';contextSignature=identity;
      context.replaceChildren();
      const heading=document.createElement('div');
      heading.className='fw-context-heading';
      heading.setAttribute('aria-live','off');
      context.append(heading);
      const primary=document.createElement('div');primary.className='context-primary';
      const medical=document.createElement('div');medical.className='context-medical';
      medical.setAttribute('role','group');
      medical.setAttribute('aria-label','Choose treatment patient and status');
      const secondary=document.createElement('div');secondary.className='context-state';
      const destructive=document.createElement('div');destructive.className='context-danger';
      const more=document.createElement('div');more.className='context-more';
      more.id='contextMoreActions';more.hidden=true;
      more.setAttribute('role','group');more.setAttribute('aria-label','Additional contextual actions');
      const toggle=document.createElement('button');
      toggle.type='button';toggle.className='context-more-toggle';toggle.hidden=true;
      toggle.setAttribute('aria-controls',more.id);toggle.setAttribute('aria-expanded','false');
      toggle.addEventListener('click',()=>{
        if(context.hidden||context.dataset.scopeKey!==identity||toggle.hidden)return;
        moreExpanded=!moreExpanded;personExpanded=false;treatmentExpanded=false;
        actionSignature='';paletteWidth=0;paletteHeight=0;lastPlacementKey='';
        config.onLayoutChange?.();
      });
      const personToggle=document.createElement('button');personToggle.type='button';personToggle.className='context-person-toggle';
      const personGroup=document.createElement('div');personGroup.className='context-person context-more';personGroup.id='contextPersonActions';personGroup.hidden=true;
      personGroup.setAttribute('role','group');personGroup.setAttribute('aria-label','Person interactions');
      personToggle.setAttribute('aria-controls',personGroup.id);
      personToggle.addEventListener('click',()=>{if(context.hidden||context.dataset.scopeKey!==identity)return;
        if(personFocusId||objectScoped){config.onDismissPerson?.();return;}
        personExpanded=!personExpanded;moreExpanded=false;if(!personExpanded)treatmentExpanded=false;
        actionSignature='';paletteWidth=0;paletteHeight=0;lastPlacementKey='';config.onLayoutChange?.();});
      primary.append(personToggle,toggle);
      const routineGroup=document.createElement('div');routineGroup.className='context-routine context-more';routineGroup.setAttribute('role','group');routineGroup.setAttribute('aria-label','Routine orders');
      context.append(primary,personGroup,medical,more,routineGroup,secondary,destructive);
    }
    const heading=context.querySelector<HTMLElement>('.fw-context-heading');
    if(heading){
      const index=node?a.plan.findIndex(n=>n.id===node.id)+1:0;
      const title=objectTarget?objectTarget.label:powerDevice?(powerMarker?.label??electricalDeviceLabel(powerDevice)):door?'DOOR · '+(doorStatus??'CLOSED'):
        node?'WAYPOINT '+String(index).padStart(2,'0'):
        selectedWatch?'WATCH TARGET':'OPERATOR / HERE';
      const scope=objectTarget?'Actions for the selected object':powerDevice?(actions.some(x=>x.id.startsWith('ctxPower:'))?'Choose which circuit or light state to queue':'Plan a waypoint within reach of this control') :door?'Door interactions':
        node?'Orders queued at this waypoint':
        selectedWatch?'Drag the ring to reposition or DELETE WATCH to release':
        'Orders for the selected operator';
      const condition=medicalPatientStatus(a);
      const suffix=condition==='UNINJURED'?'':' · '+condition;
      const person=personFocusId?state.civilians.find(c=>c.id===personFocusId):undefined;
      const subject=personFocusId?state.operators.find(o=>o.id===personFocusId):undefined;
      const disclosed=personFocusId?visibleTacticalPerson(state,personFocusId):null;
       const visiblePerson=person&&disclosed===person;
      const visibleSubject=subject&&disclosed===subject;
      const clinical=visibleSubject&&subject?casualtyCondition(subject.health,subject.injuryStage,subject.medical,subject.deathAt):null;
      const custody=visiblePerson&&person?[person.restrained?'RESTRAINED':'',person.orderedDown&&person.state==='compliant'?'COOPERATIVE':'',person.carriedById?'IN TRANSPORT':person.following?'FOLLOWING':person.directedMovement?(person.directedMovement.waiting?(person.directedMovement.waitingReason==='fear'?'FRIGHTENED · REASSURE':'WAITING FOR SAFE ROUTE'):person.directedMovement.kind==='evacuate'?'EVACUATING':'APPROACHING'):person.orderedDown?'HOLDING':person.restrained?'':person.state==='compliant'?'COOPERATIVE':person.state.toUpperCase()].filter(Boolean).join(' · '):visibleSubject&&subject?[subject.restrained?'RESTRAINED':subject.surrendered?'SURRENDERED':'',subject.carriedById?'IN TRANSPORT':subject.escortLeaderId?'FOLLOWING':''].filter(Boolean).join(' · '):'';
      const medical=visiblePerson&&person?(person.deathAt!=null?'DECEASED':person.health<=0&&person.medical&&bleedingRate(person.medical)>0?'CRITICAL':person.medical&&bleedingRate(person.medical)>0?'BLEEDING':person.health<=0?'INCAPACITATED':person.injuryStage>0?'WOUNDED':''):
       visibleSubject&&subject?(clinical==='fit'?'':clinical?.toUpperCase()??''):'';
      const label=personFocusId&&!visiblePerson&&!visibleSubject?'PERSON · NO LONGER VISIBLE':visiblePerson||visibleSubject?[(visiblePerson?(person?.rescueTarget?'RESCUE PERSON':'CIVILIAN'):subject?.side==='blue'?subject.name:'SUSPECT'),custody,medical,'VIA '+a.name.toUpperCase()].filter(Boolean).join(' · '):a.name.toUpperCase()+' · '+title+suffix;
      if(heading.textContent!==label)heading.textContent=label;
      heading.title=scope;
    }
    const signature=placement+'/'+identity+'/'+moreExpanded+'/'+personExpanded+'/'+[...overflowIds].join(',')+'/'+paletteChoices.map(c=>
      c.id+':'+c.label+':'+c.group+':'+!!c.disabled+':'+!!c.pressed+
        ':'+(c.title??'')).join('|');
    const actionsChanged=actionSignature!==signature;
    if(actionsChanged){
      actionSignature=signature;
      const buckets:Record<string,HTMLElement>={
        primary:context.querySelector<HTMLElement>('.context-primary')!,
        medical:context.querySelector<HTMLElement>('.context-medical')!,
        person:context.querySelector<HTMLElement>('.context-person')!,
        routine:context.querySelector<HTMLElement>('.context-routine')!,
        more:context.querySelector<HTMLElement>('#contextMoreActions')!,
        state:context.querySelector<HTMLElement>('.context-state')!,
        destructive:context.querySelector<HTMLElement>('.context-danger')!
      };
      const wanted=new Set<string>();
      for(const choice of paletteChoices){
        wanted.add(choice.id);
        let button=context.querySelector<HTMLButtonElement>(
          'button[data-action="'+choice.id+'"]');
        if(!button){
          button=document.createElement('button');
          button.type='button';button.dataset.action=choice.id;
        }
        const icon=config.iconFor(choice.id,choice.label);
        if(button.dataset.icon!==icon){
          button.querySelector('.ui-icon')?.remove();
          button.prepend(config.makeIcon(icon));button.dataset.icon=icon;
        }
        let label=button.querySelector<HTMLElement>('.command-label');
        if(!label){
          label=document.createElement('span');
          label.className='command-label';button.append(label);
        }
        if(label.textContent!==choice.label)label.textContent=choice.label;
        button.setAttribute('aria-label',choice.label);
        button.setAttribute('aria-description',
          a.name+' · '+(door?'door':node?'waypoint':
            selectedWatch?'watch target':'current position')+' · '+
          (choice.title??choice.label));
        button.title=choice.title??choice.label;
        config.installHelp(button);
        button.disabled=!!choice.disabled;
        if(choice.pressed===undefined)button.removeAttribute('aria-pressed');
        else button.setAttribute('aria-pressed',String(choice.pressed));
        button.classList.toggle('danger',choice.group==='destructive');
        let powerToggle=button.querySelector<HTMLElement>('.electrical-toggle');
        if(choice.id.startsWith('ctxPower:')){
          if(!powerToggle){
            powerToggle=document.createElement('span');
            powerToggle.className='electrical-toggle';
            powerToggle.setAttribute('aria-hidden','true');
            Object.assign(powerToggle.style,{display:'inline-block',padding:'3px 6px',border:'1px solid currentColor',borderRadius:'4px',marginLeft:'6px',whiteSpace:'nowrap'});
            button.append(powerToggle);
          }
          powerToggle.textContent=choice.pressed?'● ON':'○ OFF';
          powerToggle.style.color=choice.pressed?'#b6d9a1':'#a3a8af';
        }else powerToggle?.remove();
        const destination=choice.id.startsWith('ctxTreat:')&&!personFocusId?buckets.medical:
          personIds.has(choice.id)?buckets.person:routineIds.has(choice.id)?buckets.routine:overflowIds.has(choice.id)?buckets.more:buckets.primary;
        destination.append(button);
      }
      for(const button of context.querySelectorAll<HTMLButtonElement>(
        'button[data-action]')){
        if(!wanted.has(button.dataset.action??''))button.remove();
      }
      const toggle=buckets.primary.querySelector<HTMLButtonElement>('.context-more-toggle')!;
      toggle.hidden=!partition.more.length;
      toggle.setAttribute('aria-expanded',String(moreExpanded));
      toggle.setAttribute('aria-label',(moreExpanded?'Hide':'Show')+' '+partition.more.length+' additional actions');
      toggle.textContent=(moreExpanded?'LESS':'MORE')+' · '+partition.more.length;
      const personToggle=buckets.primary.querySelector<HTMLButtonElement>('.context-person-toggle')!;
      personToggle.hidden=!personFocusId&&!objectScoped&&!personActions.length;
      personToggle.textContent=personFocusId||objectScoped?'CLOSE':personExpanded?'MEDICAL · CLOSE':'MEDICAL';
      personToggle.setAttribute('aria-label',personFocusId||objectScoped?'Close interaction':personExpanded?'Close medical actions':'Medical actions');
      personToggle.setAttribute('aria-expanded',String(personExpanded));
      buckets.person.hidden=!personExpanded||!personActions.length;
      buckets.routine.hidden=!routine.length;
      buckets.primary.append(personToggle,toggle);
      buckets.more.hidden=!moreExpanded||!partition.more.length;
      buckets.medical.hidden=!patientActions.length;
      buckets.state.hidden=!buckets.state.childElementCount;
      buckets.destructive.hidden=!buckets.destructive.childElementCount;
      context.classList.toggle('door-menu',!!door);
    }
    if(exiting){exiting.cancel();exiting=null;}
    context.hidden=false;context.style.pointerEvents='auto';
    if(changed&&!reduced.matches)
      context.animate([{opacity:.78,scale:.96},{opacity:1,scale:1}],
        {duration:160,easing:'cubic-bezier(.2,.8,.2,1)'});
    context.dataset.door=door?.id??'';
    context.setAttribute('aria-label',personExclusive?'Person actions':objectTarget?'Object actions':powerDevice?'Electrical actions':door?'Door actions':
      'Selected position actions and operator settings');
    if(placement==='dock'){
      motion.hide();tether.hidden=true;context.style.transform='';
      return;
    }
    const personTarget=personFocusId?visibleTacticalPerson(state,personFocusId):undefined;
    const target=personTarget?.p??objectTarget?.p??powerDevice?.p??(door?doorCenter(door):node?.p??selectedWatch??a.p);
    const anchor=config.worldToScreen(target,personTarget?(personTarget.health>0?20:4):objectTarget?.height??powerDevice?.height??(door?15:node?8:selectedWatch?12:24));
    const measure=changed||actionsChanged||paletteWidth<=0||paletteHeight<=0;
    if(measure){paletteWidth=context.offsetWidth;paletteHeight=context.offsetHeight;}
    const w=paletteWidth,h=paletteHeight;
    const header=document.querySelector<HTMLElement>('.top');
    const nav=document.querySelector<HTMLElement>('.bar');
    const minY=Math.max(8,(header?.getBoundingClientRect().bottom??62)+8);
    const hudTop=!config.quickStates.hidden?
      config.quickStates.getBoundingClientRect().top:
      (nav?.getBoundingClientRect().top??config.play.getBoundingClientRect().top);
    const maxY=Math.max(minY+h,hudTop-10);
    const screen=config.worldToScreen;
    const unitKey=team(state).map(unit=>{
      const point=screen(unit.p,8);
      return unit.id+':'+Math.round(point.x/6)+','+Math.round(point.y/6)+
        ':'+unit.plan.map(n=>Math.round(n.p.x/3)+','+
        Math.round(n.p.y/3)+','+n.kind).join(';');
    }).join('|');
    const placementKey=[identity,signature,Math.round(anchor.x/6),
      Math.round(anchor.y/6),Math.round(cssW),Math.round(cssH),
      Math.round(minY/3),Math.round(maxY/3),w,h,unitKey].join('|');
    if(motion.active&&!changed&&!actionsChanged&&
       (heldPointers.size>0||placementKey===lastPlacementKey))return;
    lastPlacementKey=placementKey;
    const avoid:AvoidRect[]=[{x:anchor.x-38,y:anchor.y-38,
      w:76,h:76,weight:3}];
    for(const unit of team(state)){
      const feet=screen(unit.p,0),head=screen(unit.p,30);
      avoid.push({x:Math.min(feet.x,head.x)-29,
        y:Math.min(feet.y,head.y)-17,
        w:Math.abs(head.x-feet.x)+58,
        h:Math.abs(head.y-feet.y)+34,weight:3});
    }
    // Displayable enemies only; never reveal unseen positions via the menu.
    for(const hostile of enemies(state)){
      if(hostile.health<=0||!isSeen(state,hostile))continue;
      const p=screen(hostile.p,20);
      avoid.push({x:p.x-31,y:p.y-38,w:62,h:76,weight:4});
    }
    const paths:ScreenPath[]=[];
    for(const friendly of team(state)){
      let previous=friendly.p;
      for(const waypoint of friendly.plan){
        if(waypoint.kind==='move'||waypoint.kind==='door'){
          let segmentStart=previous;
          for(const point of config.routePoints(previous,waypoint.p)){
            paths.push({a:screen(segmentStart,8),b:screen(point,8)});
            segmentStart=point;
          }
          previous=waypoint.p;
        }
        const p=screen(waypoint.p,8);
        avoid.push({x:p.x-19,y:p.y-19,w:38,h:38,
          weight:friendly.id===selected?2:1.3});
      }
    }
    for(const overlay of [config.hint,config.feed]){
      if(overlay.hidden||!overlay.getClientRects().length)continue;
      const r=overlay.getBoundingClientRect();
      avoid.push({x:r.left-7,y:r.top-7,w:r.width+14,h:r.height+14});
    }
    const activeEditing=performance.now()-lastAuthoringAt<1150;
    const radius=cssW<=600?(activeEditing?148:118):100;
    const actorPoint=screen(a.p,8);
    const lastPoint=screen(finalPoint(a),8);
    const editingZones=[
      {x:anchor.x-radius,y:anchor.y-radius,w:radius*2,h:radius*2},
      {x:lastPoint.x-90,y:lastPoint.y-90,w:180,h:180},
      {x:actorPoint.x-75,y:actorPoint.y-75,w:150,h:150}
    ];
    const vx=lastPoint.x-actorPoint.x,vy=lastPoint.y-actorPoint.y;
    const length=Math.hypot(vx,vy);
    const dir=length>35?{x:vx/length,y:vy/length}:{x:0,y:-1};
    const corridor={a:anchor,b:{
      x:anchor.x+dir.x*(activeEditing?245:190),
      y:anchor.y+dir.y*(activeEditing?245:190)}};
    const result=placeContextMenu({
      anchor,width:w,height:h,viewportWidth:cssW,
      top:minY,bottom:maxY,avoid,paths,preferredSide:lastSide,
      authoring:editingZones,corridor,
      minClearance:cssW<=600?(activeEditing?142:112):100,
      preferredPosition:motion.active?
        {x:motion.targetX,y:motion.targetY}:null
    });
    lastSide=result.side;
    motion.set(result.x,result.y,anchor.x,anchor.y);
  }
  function showFromAuthorizedState(input:PaletteLiveInput):void{
    const {state,actor:a,selected,node,selectedWatch,nearbyDoor,door,
      width:cssW,height:cssH,lastAuthoringAt}=input;
  const current=plannedControl(state,selected,node?.id);
  const at=node?.p??finalPoint(a);
  const focusedTargets=input.objectFocusId||input.powerFocusId?interactionTargets(state,selected):[];
  const objectTarget=focusedTargets.find(t=>t.kind==='object'&&t.id===input.objectFocusId);
  const powerMarker=focusedTargets.find(t=>t.kind==='electrical'&&t.id===input.powerFocusId);
  const targetWindowId=input.objectFocusId?.startsWith('window:')?input.objectFocusId.slice(7):undefined;
  const focusedEnemies=enemies(state).filter(e=>!input.personFocusId||e.id===input.personFocusId);
  const focusedCivilians=state.civilians.filter(c=>!input.personFocusId||c.id===input.personFocusId);
  // A nearby object is not automatically known to the squad.
  // Match the known-cover gate already used by the physical PUSH preview.
  const nearMovable=state.coverState.some((o,i)=>
    state.intel.cover.has(i)&&canRelocateCover(o)&&(!input.objectFocusId||input.objectFocusId==='prop:'+coverTargetToken(o,i))&&
    paletteDistance(at,{x:o.x,y:o.y})<Math.max(o.w,o.h)/2+43);
  // Window interactions may be offered only for currently observed panes;
  // an unrevealed room/window cannot advertise its operability in the menu.
  // Match the command dispatcher's nearest actionable pane exactly.
  // Never reveal the nearer pane's open state unless it is visible.
  const nearestWindow=state.windows.filter(w=>(!input.objectFocusId||input.objectFocusId==='window:'+w.id)&&w.operable&&!w.shattered&&!hardCoveringBlocksPaneContact(w,at)&&
    paletteDistance(at,{x:w.x,y:w.y})<54)
    .sort((a,b)=>paletteDistance(at,{x:a.x,y:a.y})-
      paletteDistance(at,{x:b.x,y:b.y}))[0];
  const nearWindow=nearestWindow&&
    liveVisibility(state,{x:nearestWindow.x,y:nearestWindow.y})?
    nearestWindow:undefined;
  const nearCovering=coveringActorAvailable(a,state)?nearestCoveringInteraction(state,at,p=>liveVisibility(state,p),current.posture==='crouch',a,targetWindowId):undefined;
  const coveringActions:ContextAction[]=nearCovering?nearCovering.actions.map(method=>({
    id:'ctxCovering:'+method+':'+nearCovering.window.id,
    label:COVERING_ACTION_LABELS[method]+' '+windowCoveringLabel(nearCovering.covering.family),
    group:'advanced',title:'Queue a physical covering adjustment; glazing remains independent'
  })):[];
  const powerActions:ContextAction[]=[];
  const nearbyPower=nearbyElectricalDevices(state,a,at);
  const powerDevice=door||selectedWatch||input.personFocusId||objectTarget||!powerMarker?undefined:visibleElectricalDevices(state,d=>d.id===powerMarker.id)[0];
  if(state.site&&state.sitePower&&state.sitePower.mode===state.lightingMode){
    const power=state.sitePower;
    // Only physically nearby and currently seen hardware can enter the
    // palette. Do not offer hidden switches via the floor plan.
    const availablePower=(powerDevice?nearbyPower.filter(d=>d.id===powerDevice.id):nearbyPower).flatMap(d=>d.controls);
    for(const control of (powerDevice?availablePower:availablePower.slice(0,4))){
      const on=state.site.electricalLayout?plannedPowerControlState(state.site,power,control,a.plan,node?.id):currentControlState(control,power.circuits,power.switches);
      const name=powerControlLabel(state.site,control);
      const liveOn=currentControlState(control,power.circuits,power.switches);
      const noPower=control.kind==='switch'&&!siteFixtureSwitchPowered(state.site,power,control.fixtureId!);
      powerActions.push({id:'ctxPower:'+(on?'off:':'on:')+control.id,
        label:name+' · '+(noPower?'NO POWER':on?'ON':'OFF')+(liveOn!==on?' (QUEUED)':''),group:'primary',pressed:on,
        title:'Queue a timed physical '+(on?'OFF':'ON')+
          ' action at this '+(control.kind==='switch'?'wall switch':'breaker panel')});
      // A focused panel can expose all its circuits through the existing More surface.
    }
  }
  const treatmentCandidates=medicalTreatmentChoices(state,a,at,input.personFocusId??undefined).filter(patient=>patient.canTreat);
  // WATCH remains active through later waypoints until LOOK or RELEASE.
  // Read the authored history, not merely this node's local modifier.
  let watchActive=a.aimInstruction?.mode==='track'&&a.pace!=='run';
  let planPace=a.pace;
  if(node)for(const order of a.plan){
    if(order.paceState)planPace=order.paceState;
    if(clearsWatch(order,planPace))watchActive=false;
    else if(order.aimMode==='track')watchActive=true;
    else if(order.aimMode==='free'||order.aimMode==='fixed')
      watchActive=false;
    if(order.id===node.id)break;
  }
  // SECURE/FOLLOW and civilian transport currently author at finalPoint(a).
  // Earlier waypoint editing cannot honestly promise these commands.
  const routeEndCivilianActions=canOfferRouteEndCivilianAction(node,a.plan);
  // Use the same observed *physical-contact* candidate as the dispatch
  // path. A closer unrelated visitor must never steal FOLLOW from a rescue
  // target; a civilian visible across an opaque wall must not advertise a
  // contact order the motor/game authority will reject.
  const civilianContact=(mode:import('../breach-civilian-context-selection.ts').CivilianCommand)=>
    routeEndCivilianActions?nearestContextCivilian(
      focusedCivilians,at,mode,state.mission,
      p=>liveVisibility(state,p),
      (from,to,person)=>sweptBodyClear(from,to,state.doors,
        mode==='secure'&&person.rescueTarget?5.5:1.5,
        sessionWorldGeometry(state)),a.id,a.p):null;
  const civilianAtPlan=civilianContact('secure');
  const rescueAtPlan=civilianContact('follow');
  const followingAtPlan=civilianContact('stop-following');
  const restraintAtPlan=civilianContact('restrain');
  const suspectContact=(mode:SuspectCommand)=>(routeEndCivilianActions||mode==='challenge')?
    nearestSuspectContext(focusedEnemies,a,routeEndCivilianActions?at:a.p,mode,
      e=>mode==='challenge'||mode==='push'?team(state).some(observer=>inSight(observer,e,state)):
        liveVisibility(state,e.p),
      (from,to,radius)=>sweptBodyClear(from,to,state.doors,radius,sessionWorldGeometry(state)),
       (from,to)=>spokenChallengeClear(state,from,to)):null;
  const suspectAtPlan=suspectContact('challenge');
  const restrainedSuspectAtPlan=suspectContact('restrain');
  const searchableAtPlan=suspectContact('search');
  const looseFirearmAtPlan=routeEndCivilianActions?
    nearestPaletteCandidate(state.droppedFirearms,at,w=>w.status==='loose'&&(!input.personFocusId||w.ownerId===input.personFocusId)&&(!input.objectFocusId||input.objectFocusId==='weapon:'+w.id)&&
      liveVisibility(state,w.p)&&
      sweptBodyClear(at,w.p,state.doors,1.5,sessionWorldGeometry(state)),58):null;
  const escortableSuspectAtPlan=suspectContact('escort');
  const followingSuspectAtPlan=suspectContact('stop');
  const downedCaptureAtPlan=routeEndCivilianActions&&!a.carryingId&&
    !a.plan.some(n=>n.kind==='evacuate')?
    nearestPaletteCandidate(state.operators.filter(e=>e!==a&&
      (!input.personFocusId||e.id===input.personFocusId)),at,e=>
      e.health<=0&&captureVitalStatus(e)!=='deceased'&&!e.carriedById&&
      (e.side===a.side||liveBodyVisible(state,e.p))&&
      sweptBodyClear(at,e.p,state.doors,5.5,sessionWorldGeometry(state)),34):null;
  const casualtyAtPlan=routeEndCivilianActions?
    nearestPaletteCandidate(focusedCivilians,at,c=>!a.carryingId&&!a.plan.some(n=>n.kind==='evacuate')&&
      c.health<=0&&!c.carriedById&&liveBodyVisible(state,c.p)&&
      sweptBodyClear(at,c.p,state.doors,5.5,sessionWorldGeometry(state)),34):null;
  const secondaryHand=plannedSecondaryHand(a.secondarySwitch,a.plan,node?.id);
  const secondaryKit=a.equipment?.secondary;
  const projectedTransport=projectedTransportPatient(a.carryingId,a.plan);
  const smoke=availableThrowableOrders('smoke',state.flashRemaining,team(state),a.id);
  const frag=availableThrowableOrders('frag',state.flashRemaining,team(state),a.id);
  const knownDoor=door?knownEntryDoor(state.intel,door,liveVisibility(state,doorCenter(door))):null;
  const doorFraction=knownDoor?.openFraction??(knownDoor?.open?1:0);
  const doorStatus=doorFraction>=.98?'OPEN':doorFraction>.08?'AJAR':knownDoor?.locked?'LOCKED':'CLOSED';
  const choices=availableActions(!!selectedWatch,{
    // An interrupted destination is known from a real failed order. Show
    // the OPTION regardless of any unseen subsequent lock state; only the
    // deliberate command checks present access, avoiding an intel leak.
    resumeAvailable:!!a.interruptedDoorPlan,
    resumeSquadAvailable:hasInterruptedSquadEntry(state,a.id),
    resumeReason:a.interruptedDoorPlan?.reason,
    door:!!door,node:!!node,flashRemaining:availableFlashOrders(state.flashRemaining,team(state),a.id),
    smokeRemaining:optionalUtilityAllowance(a,state.battleEvents,'smoke',smoke),fragRemaining:optionalUtilityAllowance(a,state.battleEvents,'frag',frag),
    markersRemaining:optionalUtilityAllowance(a,state.battleEvents,'chem-light',availableMarkerOrders(a)),
    formationEditable:!!door&&canEdit(state),
    stackFormation:door?selectedDoorStackFormation(state,door.id):'auto',
    nearMovable,nearBreakableGlass:!!nearestBashableWindow(state,at,p=>liveVisibility(state,p),targetWindowId),
    nearWindow:!!nearWindow,nearWindowOpen:nearWindow?.open,
    powerActions,coveringActions,treatTargetName:treatmentCandidates.length?
      'CHOOSE PATIENT':undefined,
     treatCaptureTarget:false,
    nearDoor:!door&&!!nearbyDoor,
    nearCivilian:!!civilianAtPlan,
    nearRestrainableCivilian:!!restraintAtPlan,
    restraintsRemaining:a.restraintRemaining,
    nearSuspect:!!suspectAtPlan,nearPushableSuspect:!!suspectContact('push'),
    nearRestrainableSuspect:!!restrainedSuspectAtPlan,
    nearSearchableSuspect:!!searchableAtPlan,
    nearDroppedFirearm:!!looseFirearmAtPlan,nearEquipableFirearm:!!looseFirearmAtPlan&&canEquipDroppedPrimary(a,looseFirearmAtPlan),ownDroppedPrimary:!!looseFirearmAtPlan&&looseFirearmAtPlan.id===a.groundedPrimaryId&&looseFirearmAtPlan.ownerId===a.id,
    nearEscortableSuspect:!!escortableSuspectAtPlan,nearApproachableSuspect:!!suspectContact('approach'),
    nearFollowingSuspect:!!followingSuspectAtPlan,
    escortableCivilian:!!rescueAtPlan&&rescueAtPlan.following!==a.id,
    stopFollowingCivilian:!!followingAtPlan,
     evacuateCivilian:!!civilianContact('evacuate'),approachCivilian:!!civilianContact('approach'),downCivilian:!!civilianContact('down'),reassureCivilian:!!civilianContact('reassure'),unrestrainCivilian:!!civilianContact('unrestrain'),
    nearCivilianCasualty:!!casualtyAtPlan,
    nearDownedCaptureTarget:!!downedCaptureAtPlan,
    transportQueued:!a.carryingId&&!!projectedTransport,
    carryingCivilian:!!projectedTransport&&state.civilians.some(c=>c.id===projectedTransport),
    carryingCaptureTarget:!!projectedTransport&&state.operators.some(o=>o.id===projectedTransport&&o.health<=0),
    posture:current.posture,pace:current.pace,
    firePolicy:node?.firePolicyState??a.firePolicy,
    reserve:a.reserve,magazine:a.magazine,
    primaryIssued:hasIssuedPrimary(a.equipment),primaryGrounded:a.groundedPrimaryId!=null,primaryPlacementQueued:a.plan.some(n=>n.interaction==='place-primary'),secondaryIssued:!!secondaryKit?.weapon,secondaryHand,
    secondaryReloadAvailable:!!secondaryKit?.weapon&&
      !!selectAccessibleSecondaryMagazine(secondaryKit),
    doorOpen:doorStatus==='OPEN',doorLocked:doorStatus==='LOCKED',
    // Do not disclose damage on an unobserved distant door.
    doorLatchBroken:!!door&&(brokenDoorKnown(state.intel,door)||
      !!door.latchBroken&&liveVisibility(state,doorCenter(door))),
    doorKickable:!!door&&door.kind!=='sliding'&&door.kind!=='shutter',
    doorPartial:doorStatus==='AJAR',
    doorPeek:!!knownDoor&&!knownDoor.locked&&knownDoor.kind!=='shutter'&&knownDoor.kind!=='sliding'&&knownDoor.operatingMode!=='automatic',
    doorGlass:knownDoor&&knownDoor.operatingMode!=='automatic'&&
      (knownDoor.style==='glazed'||knownDoor.style==='french')&&(!knownDoor.glassShattered||knownDoor.locked)?
      knownDoor.glassShattered?'broken':'intact':undefined,
    doorWedged:!!knownDoor?.wedged,
    wedgesRemaining:availableWedgeOrders(a),chargesRemaining:availableChargeOrders(a),
    availableTools:knownDoor?[...equippedEntryMethods(a.equipment),...(knownDoor.chargePrepared?['activate-charge' as const]:[])]
      .filter(method=>entryToolVerdict(knownDoor,method).allowed&&!team(state).some(member=>member.plan.some(n=>n.kind==='tool'&&n.doorId===knownDoor.id&&n.toolMethod===method))):[],
    nodeKind:node?.kind,nodeMoveMode:node?.moveMode,aimLabel:node?.aimLabel,
    watchActive,nodeFirePolicy:node?.firePolicyState
  });
  if(a.shieldState&&!selectedWatch&&!projectedTransport&&routeEndCivilianActions){
    const shield=projectedShieldState(a.shieldState,a.plan)!;
    const facts={available:true,handsCompatible:true,groundReachable:!!shield.ground&&paletteDistance(at,shield.ground)<=28,placementClear:true};
    const commands:[ShieldCommand,string][]=[['raise','RAISE SHIELD'],['lower','LOWER SHIELD'],['set-down','SET DOWN SHIELD'],['retrieve','RETRIEVE SHIELD']];
    if(shieldIsHeld(shield))for(const choice of choices){
      const permitted=['ctxLook','ctxWatch','ctxWait','ctxFire','ctxStance','ctxPace','ctxDelete','ctxChallengeSuspect','ctxEscortSuspect','ctxStopEscortSuspect','ctxFollowCivilian','ctxStopFollowingCivilian'].includes(choice.id)||choice.id==='ctxSwitchWeapon'&&secondaryHand!=='secondary';
      if(!permitted){choice.disabled=true;choice.title='Shield occupies a hand · set down first';}
    }
    for(const [command,label] of commands)if(requestShieldState(shield,command,facts)!==shield)
      choices.push({id:'ctxShield:'+command,label,group:'primary',title:'Shield '+shield.issue.condition+' condition · executes on GO'});
  }
  if(input.personFocusId){
    const i=choices.findIndex(c=>c.id==='ctxTreat');
    if(i>=0){const patient=treatmentCandidates[0];
      if(patient)choices[i]={...choices[i],id:'ctxTreat:'+patient.id,label:'TREAT',disabled:!!choices[i].disabled||!patient.canTreat,title:patient.note};
      else choices.splice(i,1);
    }
  }
  const objectActions:ContextAction[]|undefined=objectTarget?.id.startsWith('flashlight:')?[{id:'ctxRetrieveFlashlight',label:'RETRIEVE FLASHLIGHT',group:'primary',disabled:objectTarget.id!=='flashlight:'+a.id||!canRetrieveHandheldFlashlight(state,a,at,p=>liveVisibility(state,p)),title:'Recover your issued flashlight through physical contact'}]:objectTarget?choices.filter(c=>objectTarget.id.startsWith('window:')?
    c.id==='ctxWindow'||c.id==='ctxBreakGlass'||c.id.startsWith('ctxCovering:'):
    objectTarget.id.startsWith('prop:')?c.id==='ctxPush':c.id==='ctxSecureFirearm'||c.id==='ctxEquipFirearm')
    .map(c=>({...c,id:c.id==='ctxPush'?'ctxPushSelected':c.id,group:'primary' as const})):undefined;
  // Generic menu retains self/nearby medical selection; all other person orders
  // require the explicit person surface (no combined nearest-person commands).
  const generalChoices=input.personFocusId?choices:choices.filter(c=>!(/Civilian|Suspect|Capture/.test(c.id)&&!c.id.startsWith('ctxRelease')));
  show({
    state,actor:a,selected,node,selectedWatch,door,doorStatus,personFocusId:input.personFocusId,powerDevice,powerMarker,objectTarget,actions:powerDevice?choices.filter(c=>c.id.startsWith('ctxPower:')):objectActions??generalChoices,
    medicalChoices:treatmentCandidates,
    width:cssW,height:cssH,lastAuthoringAt
  });
  }
  const toggleTreatment=()=>{
    if(context.hidden)return;
    treatmentExpanded=!treatmentExpanded;if(treatmentExpanded){personExpanded=true;moreExpanded=false;}actionSignature='';
  };
  const closeTreatment=()=>{
    treatmentExpanded=false;actionSignature='';
  };
  return {
    hide,show,showFromAuthorizedState,toggleTreatment,closeTreatment,
    advance,heldPointers,availableActions,invalidate,
    get tether(){return tether;},
    get placement(){return placement;},
    get active(){return motion.active;},
    get reducedMotion(){return reduced.matches;},
    get brightUntil(){return tetherBrightUntil;},
    set brightUntil(value:number){tetherBrightUntil=value;}
  };
}
