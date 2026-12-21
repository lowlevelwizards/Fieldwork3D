/** Single source of truth for the tactical palette's visible actions and their states. */
import {transportContextAllowed} from '../breach-transport-controls.ts';
import type {StackFormation} from '../breach-entry-coordination.ts';
export type ContextAction={id:string;label:string;group:'primary'|'advanced'|'state'|'destructive';
  pressed?:boolean;disabled?:boolean;title?:string};
export type ContextOptions={door:boolean;node:boolean;flashRemaining:number;smokeRemaining?:number;fragRemaining?:number;
  posture:'stand'|'crouch';pace:'walk'|'run';firePolicy:string;
  reserve:number;magazine:number;doorOpen?:boolean;doorPartial?:boolean;doorLocked?:boolean;
  doorLatchBroken?:boolean;doorKickable?:boolean;doorPeek?:boolean;doorGlass?:'intact'|'broken';
  formationEditable?:boolean;stackFormation?:StackFormation;
  primaryIssued?:boolean;primaryGrounded?:boolean;primaryPlacementQueued?:boolean;secondaryIssued?:boolean;secondaryHand?:import('../secondary-switching.ts').WeaponHand;
  secondaryReloadAvailable?:boolean;
  nodeKind?:string;nodeMoveMode?:string;aimLabel?:string;nodeFirePolicy?:string;
  watchActive?:boolean;
  nearMovable?:boolean;nearBreakableGlass?:boolean;nearWindow?:boolean;nearWindowOpen?:boolean;nearDoor?:boolean;
  powerActions?:readonly ContextAction[];
  coveringActions?:readonly ContextAction[];
  treatTargetName?:string;treatCaptureTarget?:boolean;
  nearCivilian?:boolean;escortableCivilian?:boolean;
  stopFollowingCivilian?:boolean;evacuateCivilian?:boolean;approachCivilian?:boolean;downCivilian?:boolean;reassureCivilian?:boolean;unrestrainCivilian?:boolean;
  nearRestrainableCivilian?:boolean;restraintsRemaining?:number;
  nearSuspect?:boolean;nearPushableSuspect?:boolean;nearRestrainableSuspect?:boolean;
  nearSearchableSuspect?:boolean;nearDroppedFirearm?:boolean;ownDroppedPrimary?:boolean;nearEquipableFirearm?:boolean;
  nearEscortableSuspect?:boolean;nearApproachableSuspect?:boolean;nearFollowingSuspect?:boolean;
  nearCivilianCasualty?:boolean;nearDownedCaptureTarget?:boolean;
  carryingCivilian?:boolean;carryingCaptureTarget?:boolean;
  transportQueued?:boolean;
  availableTools?:readonly string[];doorWedged?:boolean;wedgesRemaining?:number;chargesRemaining?:number;markersRemaining?:number;
  /** A prior witnessed interruption exists; not a query of current hidden lock state. */
  resumeAvailable?:boolean;
  resumeSquadAvailable?:boolean;
  /** Based only on the previously witnessed interruption. */
  resumeReason?:'locked'|'jammed'|'coordinated';};
export function contextActionChoices(o:ContextOptions):ContextAction[]{
 const loaded=o.carryingCivilian||o.carryingCaptureTarget;
 if(loaded){
  const release={id:o.carryingCivilian?'ctxReleaseCivilian':'ctxReleaseCapture',
    label:o.transportQueued?'SET DOWN HERE':'SET DOWN',group:'primary' as const,
    title:o.transportQueued?'Queue lowering after the planned route':'Lower the casualty at the current position'};
  if(o.door)return [release];
  return [release,{id:'ctxWait',label:'WAIT',group:'primary' as const,title:'Wait while maintaining casualty custody'},
    ...(o.node?[{id:'ctxDelete',label:'DELETE POINT',group:'destructive' as const}]:[])]
    .filter(a=>transportContextAllowed(a.id));
 }
 // Stack layouts and recovery are automatic AI procedures, not menu actions.
 if(o.door){
  const kick:ContextAction={id:'ctxKick',label:'KICK',group:'primary',title:'Force this hinged door wider'};
  const flash:ContextAction={id:'ctxDoorFlash',label:'FLASH ×'+o.flashRemaining,group:'primary',
    disabled:o.flashRemaining<=0,title:o.flashRemaining>0?'Flash through this doorway':'No unqueued flash allowance for selected operator'};
  const inspect:ContextAction[] = o.availableTools?.includes('inspect')?[{id:'ctxTool-inspect',label:'INSPECT',group:'primary',title:'Record a limited game-space clue'}]:[];
  if(o.doorWedged)return [...inspect,...(o.availableTools?.includes('unwedge')?[{id:'ctxTool-unwedge',label:'REMOVE WEDGE',group:'primary' as const,title:'Remove the placed wedge',disabled:false}]:[]),flash];
  if(o.doorLatchBroken)return [...inspect,...(!o.doorOpen&&o.doorKickable!==false?[kick]:[]),flash];
  const doorActions:ContextAction[]=o.doorPartial?[
     {id:'ctxOpen',label:'OPEN MORE',group:'primary',title:'Continue swinging this partially open door'},
     {id:'ctxClose',label:'CLOSE',group:'primary',title:'Swing this door toward its frame'},
     ...(o.doorKickable!==false?[kick]:[]),flash,
     ...(o.fragRemaining?[{id:'ctxFrag',label:'FRAG ×'+o.fragRemaining,group:'primary' as const,title:'Throw straight through the gap'}]:[])
   ]:o.doorOpen?[
    {id:'ctxClose',label:'CLOSE',group:'primary',title:'Pull the open door shut'},flash
   ]:[
    {id:'ctxOpen',label:'OPEN',group:'primary',title:'Queue door opening'},
    ...(o.doorPeek?[{id:'ctxPeek',label:'PEEK',group:'primary' as const,title:'Quietly open a narrow gap'}]:[]),
    ...(o.doorGlass?[{id:'ctxDoorGlass',label:o.doorGlass==='broken'?'REACH IN':'BREAK GLASS',group:'primary' as const,title:'Release the lock through the pane and open the door'}]:[]),
    ...(o.doorKickable!==false?[kick]:[]),flash,
    ...(o.availableTools??[]).map(method=>({id:'ctxTool-'+method,
     label:method==='pick'?'PICK LOCK':
       method==='unwedge'?'REMOVE WEDGE':
       method==='breach'||method==='ram'?'RAM DOOR':
       method==='wedge'?'PLACE WEDGE'+(o.wedgesRemaining===undefined?'':' ×'+o.wedgesRemaining):
       method==='prepare-charge'?'PREPARE CHARGE ×'+(o.chargesRemaining??0):
       method==='activate-charge'?'ACTIVATE UTILITY':
       method==='inspect'?'INSPECT':
       method==='cut'?'CUT FASTENER':
       method==='pry'?'PRY DOOR':method.toUpperCase(),
     group:'primary' as const,
     disabled:method==='prepare-charge'?(o.chargesRemaining??0)<=0:method==='wedge'&&o.wedgesRemaining!==undefined&&o.wedgesRemaining<=0,
     title:method==='wedge'&&o.wedgesRemaining!==undefined&&o.wedgesRemaining<=0?
       'No wedges remaining for selected operator':'Use equipped '+method+' tool at door'})),
  ];
  if(o.doorLocked&&!o.doorOpen&&!o.doorPartial){
   // Keep OPEN available (its command owns the locked feedback), but put
   // actions that can resolve a known lock ahead of trying the latch again.
   const ready=doorActions.filter(a=>a.id==='ctxTool-pick'||a.id==='ctxDoorGlass');
   if(ready.length)doorActions.splice(0,doorActions.length,...ready,...doorActions.filter(a=>!ready.includes(a)));
  }
  return doorActions.some(a=>a.id==='ctxTool-inspect')?doorActions:[...doorActions,...inspect];
 }
  return [
    {id:'ctxLook',label:'LOOK',group:'primary',pressed:o.aimLabel==='look',
      title:'Check a direction briefly, then resume natural movement-facing'},
    {id:'ctxWatch',label:'WATCH',group:'primary',pressed:o.watchActive,
      title:'Keep watching a chosen point as you move until released'},
    {id:'ctxWait',label:'WAIT',group:'primary',
      pressed:o.nodeKind==='wait'||o.nodeKind==='holdClear',title:'Wait at this position'},
    ...(o.treatTargetName?[{id:'ctxTreat',
      label:'TREAT',
      group:'primary' as const,
      title:'Choose self or a nearby patient; review bleeding and available medical supplies'}]:[]),
    ...(o.nearDoor?[{id:'ctxDoor',label:'DOOR ACTIONS',group:'primary' as const,
      title:'Show actions for a reachable door'}]:[]),
    ...(o.powerActions??[]),
    ...(o.nearSuspect?[{id:'ctxChallengeSuspect',label:'SURRENDER',
      group:'primary' as const,
      title:'Issue a command to an identified suspect; response depends on their perceived situation and resolve'}]:[]),
    ...(o.nearPushableSuspect?[{id:'ctxPushSuspect',label:'PUSH',group:'primary' as const,title:'Queue a close-contact push; no automatic custody'}]:[]),
    ...(o.nearRestrainableSuspect?
      [{id:'ctxRestrainSuspect',label:'RESTRAIN',
        group:'primary' as const,
        title:'Restrain a compliant suspect using a short physical interaction; no consumable required'}]:[]),
    ...(o.nearSearchableSuspect?[{id:'ctxSearchSuspect',label:'SEARCH',
      group:'primary' as const,
      title:'Search a physically restrained person and confiscate carried sidearms'}]:[]),
    ...(o.nearDroppedFirearm?[{id:'ctxSecureFirearm',label:o.ownDroppedPrimary?'RETRIEVE PRIMARY':'SECURE WEAPON',
      group:'primary' as const,
      title:'Secure an actual visible dropped firearm through physical contact'}]:[]),
    ...(o.nearEquipableFirearm?[{id:'ctxEquipFirearm',label:'PICK UP PRIMARY',group:'primary' as const,title:'Equip a supported loose weapon in an available compatible slot'}]:[]),
    ...(o.nearEscortableSuspect?[{id:'ctxEscortSuspect',label:o.escortableCivilian?'FOLLOW SUSPECT':'FOLLOW ME',
      group:'primary' as const,title:'Ask a surrendered suspect to follow or transfer escort; unrestrained does not mean secured'}]:[]),
    ...(o.nearApproachableSuspect?[{id:'ctxApproachSuspect',label:'COME HERE',group:'primary' as const,title:'Tell surrendered person to approach and then hold'}]:[]),
     ...(o.nearFollowingSuspect?[{id:'ctxStopEscortSuspect',label:o.stopFollowingCivilian?'SUSPECT STAY':'STAY HERE',
      group:'primary' as const,title:'Tell a following suspect to stop and hold their actual position'}]:[]),
    ...(o.reassureCivilian?[{id:'ctxReassureCivilian',label:'CALM',group:'primary' as const,title:'Speak reassuringly to reduce fear and gain cooperation; does not apply restraints or cancel escort orders'}]:[]),
     ...(o.unrestrainCivilian?[{id:'ctxUnrestrainCivilian',label:'REMOVE CUFFS',group:'primary' as const,title:'Physically release civilian restraints'}]:[]),
     ...(o.nearRestrainableCivilian?
      [{id:'ctxRestrainCivilian',label:'RESTRAIN',
        group:'primary' as const,
        title:'Physically restrain this compliant person; no consumable required'}]:[]),
    ...(o.escortableCivilian?[{id:'ctxFollowCivilian',label:o.nearEscortableSuspect?'FOLLOW CIVILIAN':'FOLLOW ME',
      group:'primary' as const,
      title:'Ask an eligible civilian to follow or transfer their existing escort'}]:[]),
    ...(o.evacuateCivilian?[{id:'ctxEvacuateCivilian',label:'EVACUATE',group:'primary' as const,title:'Direct person toward extraction along known clear ground'}]:[]),
     ...(o.approachCivilian?[{id:'ctxApproachCivilian',label:'COME HERE',group:'primary' as const,title:'Approach the current position and hold'}]:[]),
     ...(o.downCivilian&&!o.stopFollowingCivilian?[{id:'ctxDownCivilian',label:'STAY HERE',group:'primary' as const,title:'Ask the person to hold position; this does not establish custody'}]:[]),
     ...(o.stopFollowingCivilian?[{id:'ctxStopFollowingCivilian',
      label:o.nearFollowingSuspect?'CIVILIAN STAY':'STAY HERE',group:'primary' as const,
      title:'Tell the escorted person to hold position until told to follow again'}]:[]),
    ...(o.carryingCivilian?[
      {id:'ctxReleaseCivilian',label:'SET DOWN',group:'primary' as const,
       title:'Queue the physical release of the civilian you are carrying'}
    ]:[]),
    ...(o.carryingCaptureTarget?[
      {id:'ctxReleaseCapture',label:'SET DOWN TARGET',group:'primary' as const,
       title:'Release the physically held downed target at its actual position'}
    ]:[]),
    ...(o.nearDownedCaptureTarget?[
      {id:'ctxDragCapture',label:'DRAG',group:'primary' as const,
       title:'Pick up and drag; use ordinary movement until SET DOWN'},
      ...(o.secondaryIssued?[{id:'ctxDragCapture:armed',label:'ARMED DRAG',group:'primary' as const,title:'Slower one-handed transport with equipped sidearm'}]:[]),
      {id:'ctxCarryCapture',label:'CARRY',group:'primary' as const,
       title:'Pick up and carry; use ordinary movement until SET DOWN'}
    ]:[]),
    ...(o.nearCivilianCasualty?[
      {id:'ctxDragCivilian',label:'DRAG',group:'primary' as const,
       title:'Pick up and drag; use ordinary movement until SET DOWN'},
      ...(o.secondaryIssued?[{id:'ctxDragCivilian:armed',label:'ARMED DRAG',group:'primary' as const,title:'Slower one-handed transport with equipped sidearm'}]:[]),
      {id:'ctxCarryCivilian',label:'CARRY',group:'primary' as const,
       title:'Pick up and carry; use ordinary movement until SET DOWN'}
    ]:[]),
    ...(o.primaryIssued===true&&!o.primaryGrounded&&!o.primaryPlacementQueued?[{id:'ctxPlacePrimary',label:'SET DOWN PRIMARY',group:'advanced' as const,title:'Place issued primary on the ground; recover it explicitly'}]:[]),
    ...(o.secondaryIssued?[{id:'ctxSwitchWeapon',group:(o.primaryIssued===false||o.primaryGrounded)&&o.secondaryHand!=='secondary'?'state' as const:'advanced' as const,
      label:o.secondaryHand==='secondary'?(o.primaryIssued===false?'HOLSTER':o.primaryGrounded?'RECOVER PRIMARY':'SWITCH TO PRIMARY'):(o.primaryIssued===false||o.primaryGrounded?'DRAW WEAPON':'DRAW SIDEARM'),
      title:o.secondaryHand==='secondary'?
        (o.primaryIssued===false?'Plan holstering the issued pistol':'Plan return to primary at this waypoint'):
        'Plan drawing the actual issued pistol at this waypoint'}]:[]),
    {id:'ctxFlash',label:'FLASH ×'+o.flashRemaining,group:'advanced',
      disabled:o.flashRemaining<=0,title:o.flashRemaining>0?'Choose a flash target':'No unqueued flash allowance for selected operator'},
    ...(o.smokeRemaining!==undefined?[{id:'ctxSmoke',label:'SMOKE ×'+o.smokeRemaining,group:'advanced' as const,disabled:o.smokeRemaining<=0,title:o.smokeRemaining>0?'Choose a smoke target':'No unqueued smoke remaining for selected operator'}]:[]),
    ...(o.fragRemaining!==undefined?[{id:'ctxFrag',label:'FRAG ×'+o.fragRemaining,group:'advanced' as const,disabled:o.fragRemaining<=0,title:o.fragRemaining>0?'Choose a game utility target':'No unqueued frag remaining for selected operator'}]:[]),
    ...(o.markersRemaining!==undefined?[{id:'ctxTool-mark-location',label:'MARK LOCATION ×'+o.markersRemaining,group:'advanced' as const,disabled:o.markersRemaining<=0,title:o.markersRemaining>0?'Place a finite annotation at this waypoint':'No unqueued markers remaining for selected operator'}]:[]),
    {id:'ctxSuppress',label:'SUPPRESS',group:'advanced',
      pressed:o.nodeFirePolicy==='suppress',title:'Suppress an area'},
    {id:'ctxFire',label:o.firePolicy==='hold'?'HOLD FIRE':
      o.firePolicy==='return'?'DEFENSIVE':o.firePolicy.toUpperCase(),group:'state',
      pressed:o.firePolicy!=='engage',title:'Cycle engagement mode: Engage, Hold Fire, Defensive (react to recognized active incidents)'},
    {id:'ctxStance',label:o.posture.toUpperCase(),group:'state',
      pressed:o.posture==='crouch',title:'Toggle standing and crouching'},
    {id:'ctxPace',label:o.pace.toUpperCase(),group:'state',
      pressed:o.pace==='run',title:'Toggle walk and run'},
    ...((o.primaryIssued===false||o.primaryGrounded)&&o.secondaryIssued&&o.secondaryHand!=='secondary'?[]:[{id:'ctxReload',label:'RELOAD',group:'state' as const,
      disabled:o.primaryIssued===false&&!o.secondaryIssued||o.secondaryHand==='holstered'||(o.secondaryHand==='secondary'?
        !o.secondaryReloadAvailable:o.primaryGrounded||o.reserve<=0),
      title:o.secondaryHand==='holstered'?'Draw sidearm before reloading':o.secondaryHand==='secondary'?
        o.secondaryReloadAvailable?'Reload from an issued accessible pistol magazine':
        'No accessible pistol magazine with more rounds':
        o.reserve<=0?'No reserve ammunition':'Queue a reload'}]),
    // Contextual fixtures append AFTER the stable primary order.
    ...(o.coveringActions??[]),
    ...(o.nearMovable?[{id:'ctxPush',label:'PUSH',group:'advanced' as const,
      title:'Queue a physical push of nearby light furniture'}]:[]),
    ...(o.nearBreakableGlass?[{id:'ctxBreakGlass',label:'BREAK GLASS',
      group:'advanced' as const,title:'Queue a physical strike against the intact pane'}]:[]),
    ...(o.nearWindow?[{id:'ctxWindow',
      label:o.nearWindowOpen?'CLOSE WINDOW':'OPEN WINDOW',
      group:'advanced' as const,
      title:o.nearWindowOpen?'Queue closing the observed operable window':
        'Queue opening the observed operable window'}]:[]),
    ...(o.node?[{id:'ctxDelete',label:'DELETE POINT',group:'destructive' as const,title:'Remove selected waypoint'}]:[]),
  ];
}
