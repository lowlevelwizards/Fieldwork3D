/** C4: read-only toolbar and authoring affordance eligibility.
 * Actual orders must still be validated by the existing game/domain APIs.
 * Use the same snapshot for disabled styling and click-time guards.
 */
export type TacticalUiActionInput={
  phase:string;replaying:boolean;actorHealth:number|null;
  planCount:number;undoCount:number;redoCount:number;
  flashRemaining:number;targetingArmed:boolean;activeWatchSelected:boolean;
};
export type TacticalUiActionAvailability={
  canAuthor:boolean;back:boolean;clear:boolean;undo:boolean;
  redo:boolean;wait:boolean;flash:boolean;sync:boolean
};
export function tacticalUiActionAvailability(
  input:TacticalUiActionInput
):TacticalUiActionAvailability{
  const canAuthor=input.phase==='planning'&&!input.replaying&&
    input.actorHealth!==null&&input.actorHealth>0;
  return {
    canAuthor,
    back:canAuthor&&(input.targetingArmed||input.activeWatchSelected||
      input.planCount>0),
    clear:canAuthor&&input.planCount>0,
    undo:canAuthor&&input.undoCount>0,
    redo:canAuthor&&input.redoCount>0,
    wait:canAuthor,
    flash:canAuthor&&input.flashRemaining>0,
    sync:canAuthor
  };
}

/** Read-only budget for authoring another utility order. Both limits are
 * live counts; already authored orders reserve capacity until removed.
 * Match planFlash/planDoorFlash without mutating either inventory. */
type UtilityBudgetActor={id:string;flashCharges:number;plan:readonly {kind:string}[]};
export function availableFlashOrders(
 sharedRemaining:number,actors:readonly UtilityBudgetActor[],
 selectedId:string|null|undefined
):number{
 const actor=actors.find(a=>a.id===selectedId);
 if(!actor)return 0;
 const queued=(a:UtilityBudgetActor)=>a.plan.filter(n=>n.kind==='flash').length;
 return Math.max(0,Math.min(
   actor.flashCharges-queued(actor),
   sharedRemaining-actors.reduce((sum,a)=>sum+queued(a),0)));
}
