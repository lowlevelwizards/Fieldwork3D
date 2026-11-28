/** Project the original material browser onto a contextual, prevalidated group.
 * Utility cards (auto/match/reroll) are not part of the filterable print library. */
import {browseCamos,type CamoBrowserOptions} from '../operator-material-browser.ts';
import type {HeadwearCamoId} from '../operator-headwear-camo.ts';
import type {AppearanceChoice} from './appearance-model.ts';
export function isStudioPrint(choice:AppearanceChoice):choice is AppearanceChoice&{camo:HeadwearCamoId}{
 return !!choice.camo&&(choice.id===choice.camo||choice.id==='camo:'+choice.camo);
}
export function browseStudioPrintChoices(choices:readonly AppearanceChoice[],options:CamoBrowserOptions={}){
 const prints=new Map(choices.filter(isStudioPrint).map(c=>[c.camo,c]));
 const ordered=browseCamos([...prints.keys()],options);
 return ordered.map(id=>prints.get(id)!);
}
