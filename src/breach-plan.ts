/** 053: Player-authored instructions are not generated navigation vertices. */
import type {InterruptedDoorPlan} from './breach-door-interruption.ts';
export type Pt={x:number;y:number};
export type PlanKind='tool'|'recover-medical'|'evacuate'|'treat'|'move'|'door'|'wait'|'holdClear'|'look'|'sync'|'pie'|'reload'|'flash'|'interact'|'switch-weapon';
export type MoveMode='advance'|'strafe'|'sprint';
export type FirePolicy='engage'|'hold'|'return'|'focus'|'suppress';
/** Persistent world-facing instruction, independent of any movement route. */
export type AimMode='free'|'fixed'|'track';
/** Only auto-generated doorway-stack attention is superseded by the
 * squad entry clear-sector handoff. User-authored WATCH is never tagged. */
export type AimInstruction={mode:AimMode;angle?:number;point?:Pt;
 source?:'stack'|'look'};
export type PieSide='cw'|'ccw';
export type DoorMethod='open'|'close'|'kick'|'hold';
export type PlanNode={
  id:number;kind:PlanKind;p:Pt;facing?:number;doorId?:string;
  /** Optional discriminator on legacy FLASH-kind utility orders. */
  utilityItem?:import('./breach-utility-kind.ts').ThrowableItem;
  /** Explicit intent for the existing firearm contact order. Legacy means secure. */
  firearmIntent?:'secure'|'equip';
  objectId?:string;pushDirection?:Pt;interaction?:'push'|'open-window'|'close-window'|'break-window'|
    'secure-civilian'|'follow-civilian'|'stop-following-civilian'|'evacuate-civilian'|'approach-civilian'|'down-civilian'|'reassure-civilian'|'unrestrain-civilian'|'restrain-civilian'|'release-civilian'|'release-capture-target'|'challenge-suspect'|'push-suspect'|'restrain-suspect'|'search-suspect'|'retrieve-flashlight'|'secure-firearm'|'escort-suspect'|'approach-suspect'|'stop-escorting-suspect'|
    'place-primary'|'shield-control'|'power-on'|'power-off'|'open-covering'|'close-covering'|'half-covering'|'tilt-covering'|'untilt-covering'|'lock-covering'|'unlock-covering';
  method?:DoorMethod;duration?:number;syncCode?:string;holdOnContact?:boolean;
  postureState?:'stand'|'crouch';paceState?:'walk'|'run';
  moveMode?:MoveMode;pivot?:Pt;pieSide?:PieSide;pieDegrees?:number;arc?:Pt[];
  aimMode?:AimMode;aimPoint?:Pt;lookDistance?:number;aimLabel?:'look'|'watch'|'strafe'|'pie';
  toolMethod?:import('./breach-entry-tools.ts').EntryTool;
  weaponHand?:import('./secondary-switching.ts').WeaponHand;
  patientId?:string;woundId?:number;
  transportMode?:'drag'|'carry';
  /** Authored patient-transport bends, consumed during actual GO traversal. */
  transportPath?:Pt[];
  transportPickup?:boolean;
  transportArmed?:boolean;
  stackDoorId?:string;
  /** The physical threshold for a generated squad-entry clearing handoff.
   * Ordinary authored MOVE/LOOK orders intentionally omit this marker. */
  entryDoorId?:string;
  firePolicyState?:FirePolicy;firePoint?:Pt;fireTargetId?:string;
};
/** Non-route commands share the same undo/redo timeline as waypoint orders. */
export type PlanControlSnapshot={
  posture:'stand'|'crouch';pace:'walk'|'run';firePolicy:FirePolicy;
  suppressPoint:Pt|null;focusTargetId:string|null;haltOnContact:boolean;
  aimInstruction:AimInstruction|null;
};
export type PlanHistory={
  undo:PlanNode[][];redo:PlanNode[][];
  /** Optional for archived/legacy history objects; aligned with undo/redo. */
  undoControls?:PlanControlSnapshot[];redoControls?:PlanControlSnapshot[];
  undoInterruptions?:(InterruptedDoorPlan|null)[];
  redoInterruptions?:(InterruptedDoorPlan|null)[];
};
export const copyNodes=(nodes:PlanNode[]):PlanNode[]=>
  nodes.map(n=>({...n,p:{...n.p},
    pivot:n.pivot?{...n.pivot}:undefined,
    aimPoint:n.aimPoint?{...n.aimPoint}:undefined,
    pushDirection:n.pushDirection?{...n.pushDirection}:undefined,
    firePoint:n.firePoint?{...n.firePoint}:undefined,
    arc:n.arc?.map(p=>({...p})),
    transportPath:n.transportPath?.map(p=>({...p}))}));
export const makeHistory=():PlanHistory=>({undo:[],redo:[],undoControls:[],redoControls:[]});
export function record(history:PlanHistory,prior:PlanNode[]){
  history.undo.push(copyNodes(prior));
  if(history.undo.length>40)history.undo.shift();
  history.redo=[];
}
export function undo(history:PlanHistory,current:PlanNode[]):PlanNode[]|null{
  const before=history.undo.pop();if(!before)return null;
  history.redo.push(copyNodes(current));return before;
}
export function redo(history:PlanHistory,current:PlanNode[]):PlanNode[]|null{
  const after=history.redo.pop();if(!after)return null;
  history.undo.push(copyNodes(current));return after;
}
export const lastPoint=(origin:Pt,nodes:PlanNode[]):Pt=>
  nodes.length?{...nodes[nodes.length-1].p}:{...origin};
export function modifyNode(nodes:PlanNode[],id:number,patch:Partial<PlanNode>){
  const node=nodes.find(n=>n.id===id);
  if(!node)return false;
  if(patch.p)node.p={...patch.p};
  for(const prop of ['facing','kind','doorId','method','duration','syncCode','holdOnContact','moveMode','postureState','paceState','pieSide','aimMode','aimLabel',
    'firePolicyState','fireTargetId','objectId','interaction','pushDirection'] as const){
    const val=patch[prop];
    if(val!==undefined){
      // Values have different property types; assign to the matching key.
      Object.assign(node,{[prop]:val});
    }
  }
  return true;
}
export const targetAngle=(a:Pt,b:Pt)=>Math.atan2(b.y-a.y,b.x-a.x);
export const length=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
/** Preserve the original shallow spread semantics, including enumerable metadata. */
export const copyPoint=(p:Pt):Pt=>({...p});
export const angleDifference=(a:number,b:number)=>
  Math.atan2(Math.sin(b-a),Math.cos(b-a));

/** Running intentionally clears WATCH. Physical actions temporarily own
 * body orientation but leave the player's world-fixed target intact. */
export function clearsWatch(node:Pick<PlanNode,'kind'|'paceState'|'moveMode'>,currentPace:'walk'|'run'):boolean{
 return currentPace==='run'||node.paceState==='run'||node.moveMode==='sprint';
}
/** Whether a node suspends normal attention during physical execution. */
export function interruptsWatch(node:Pick<PlanNode,'kind'|'paceState'|'moveMode'>,
 currentPace:'walk'|'run'):boolean{
 return currentPace==='run'||node.paceState==='run'||
   node.moveMode==='sprint'||
   ['door','tool','interact','flash','reload','treat','recover-medical',
    'evacuate','switch-weapon'].includes(node.kind);
}

/** Shared projected/picking handle. LOOK keeps a heading, never a tracking point. */
export function plannedAimHandle(node:PlanNode):Pt|null{
 if(node.aimMode==='track'&&node.aimPoint)return node.aimPoint;
 if(node.aimLabel!=='look'||node.facing===undefined||node.aimMode==='track')return null;
 const distance=node.lookDistance??40;
 return {x:node.p.x+Math.cos(node.facing)*distance,y:node.p.y+Math.sin(node.facing)*distance};
}
