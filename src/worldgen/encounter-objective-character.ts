import {encounterRng} from './encounter-rng.ts';
import type {CivilianSpec,EncounterContext} from './encounter-types.ts';
import type {OperationKind} from '../breach-operations.ts';

export type CapturePersona='receptive'|'reserved'|'reluctant';

/** A new neutral character's temperament is saved with the site. The lane
 * cannot change spawn placement, equipment, existing NPCs or old rescues. */
export function chooseRescuePersona(seed:number,mission:OperationKind,
  context:Pick<EncounterContext,'objectiveCharacterVariety'|'operationsPacing'|'careerBand'>):CivilianSpec['persona']|undefined{
 if(mission!=='rescue'||context.objectiveCharacterVariety!==1||
    context.operationsPacing==='opening'||context.careerBand===0)return;
 const roll=encounterRng(seed,1081)();
 return roll<.30?'steady':roll<.70?'cautious':'startled';
}

/** Capture personality affects only the existing completed dialogue choice.
 * It changes no world knowledge, action eligibility or combat statistics. */
export function chooseCapturePersona(seed:number,mission:OperationKind,
 context:Pick<EncounterContext,'objectiveCharacterVariety'|'operationsPacing'|'careerBand'>):CapturePersona|undefined{
 if(mission!=='capture'||context.objectiveCharacterVariety!==1||
    context.operationsPacing==='opening'||context.careerBand===0)return;
 const roll=encounterRng(seed,1082)();
 return roll<.30?'receptive':roll<.70?'reserved':'reluctant';
}
