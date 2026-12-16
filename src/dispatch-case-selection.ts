/** D8.2: deterministic Dispatch-only authored incident offers.
 * The campaign keeps its existing seed, mission, region, risk and economy.
 * A recently repeated case is less likely, never forbidden or rerolled.
 */
import type {Contract} from './campaign-state.ts';
import {DISPATCH_D8_INCIDENT_IDS,dispatchIncidentDefinition,
 type DispatchCaseV1} from './dispatch-case-contract.ts';

import {selectCampaignAssignment} from './campaign-assignment-selection.ts';

/** A distinct salted decision lane; archived and active contracts never reroll. */
export function assignDispatchCase(contract:Contract,
 recentIds:readonly string[]=[]):Contract{
 if(contract.dispatchCase)return contract;
 const {definition:selected,archetype}=selectCampaignAssignment(contract,DISPATCH_D8_INCIDENT_IDS.map(id=>dispatchIncidentDefinition(id)!),recentIds);
 const dispatchCase:DispatchCaseV1={version:1,incidentId:selected.id,archetype};
 return {...contract,dispatchCase};
}
