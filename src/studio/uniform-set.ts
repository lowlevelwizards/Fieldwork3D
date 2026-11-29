/** Apply the same pair suggestion through the actual authorized gear editor.
 * A same-class visual edit preserves placement; class changes use canonical validation. */
import type {RosterState} from '../breach-roster.ts';
import type {LoadoutSlot} from '../equipment-loadouts.ts';
import {pairedUniformFor} from '../operator-uniform-pairing.ts';
import {equipStudioDetailedGear} from './detailed-gear.ts';
export function matchStudioUniform(roster:RosterState,id:string,slot:LoadoutSlot,choice:string):RosterState{
 const member=roster.members.find(m=>m.id===id);
 if(!member||slot!=='top'&&slot!=='legs')return roster;
 const pair=pairedUniformFor(slot==='top'?'top':'trousers',member.wardrobe,member.loadout);
 if(!pair||choice!==pair.id)return roster;
 return equipStudioDetailedGear(roster,id,pair.slot==='top'?'top':'legs','look:'+pair.id);
}
