/** AD4: physical circulation grammars, not just different door weights.
 * A transverse hall joins displaced corridor wings; public hubs support
 * several directly connected departments. All geometry remains orthogonal.
 */
import {blueprintIssues,type Blueprint} from './architectural-program.ts';
import {missingCriticalRoomContacts} from './spatial-program-fit.ts';
import type {BuildingArchetype} from '../breach-site.ts';
type Pattern='offset'|'hub'|'branch';
type Grammar=Omit<Blueprint,'kind'> & {pattern:Pattern};
const grammars:Partial<Record<BuildingArchetype,readonly Grammar[]>>={
 house:[
  {pattern:'offset',family:'offset domestic wings',widths:[150,72,150,72,150],
   depths:[130,125,72,130,124],front:{row:4,col:4},cells:[
    ['bedroom','hallway','bedroom',null,null],
    ['bathroom','hallway','study',null,null],
    [null,'hallway','hallway','hallway',null],
    [null,null,'kitchen','hallway','living'],
    [null,null,'dining','hallway','living']]},
  {pattern:'hub',family:'central family room',widths:[154,162,150],
   depths:[130,152,125],front:{row:2,col:2},cells:[
    ['bedroom','bathroom','bedroom'],
    ['living','living','living'],
    ['kitchen','dining','foyer']]}
 ],
 townhouse:[
  {pattern:'branch',family:'transverse domestic hall',widths:[144,72,144],
   depths:[120,72,126,120],front:{row:3,col:0},cells:[
    ['bedroom','hallway','bathroom'],
    ['hallway','hallway','hallway'],
    ['living','hallway','kitchen'],
    ['living','hallway','dining']]}
 ],
 office:[
  {pattern:'offset',family:'offset office departments',widths:[160,72,154,72,150],
   depths:[130,124,72,130,118],front:{row:4,col:4},cells:[
    ['office','hallway','meeting',null,null],
    ['office','hallway','break',null,null],
    [null,'hallway','hallway','hallway',null],
    [null,null,'cubicles','hallway','restroom'],
    [null,null,'cubicles','hallway','reception']]},
  {pattern:'hub',family:'central reception court',widths:[157,175,151],
   depths:[127,155,127],front:{row:2,col:0},cells:[
    ['office','meeting','office'],
    ['cubicles','lobby','break'],
    ['reception','lobby','restroom']]}
 ],
 clinic:[
  {pattern:'branch',family:'transverse clinical hall',widths:[156,72,156,130],
   depths:[135,72,130,123],front:{row:3,col:0},cells:[
    ['exam','hallway','treatment','supply'],
    ['hallway','hallway','hallway','hallway'],
    ['exam','hallway','staff','restroom'],
    ['waiting','reception','reception',null]]},
 ],
 utility:[
  {pattern:'branch',family:'transverse equipment corridor',widths:[174,72,172],
   depths:[144,72,142,125],front:{row:3,col:1},cells:[
    ['equipment','hallway','storage'],
    ['hallway','hallway','hallway'],
    ['equipment','hallway','maintenance'],
    ['control','hallway','service']]}
 ],
 retail:[
  {pattern:'hub',family:'central showroom and service edge',widths:[158,180,145],
   depths:[132,155,125],front:{row:2,col:1},cells:[
    ['stockroom','sales','office'],
    ['sales','sales','service'],
    ['checkout','sales','restroom']]}
 ],
 restaurant:[
  {pattern:'hub',family:'central dining room with peripheral service',widths:[162,180,146],
   depths:[138,158,128],front:{row:2,col:1},cells:[
    ['pantry','kitchen','service'],
    ['dining','dining','restroom'],
    ['dining','reception','dining']]}
 ]
};
export function circulationBlueprint(kind:BuildingArchetype,seed:number,patternOverride?:Pattern):Blueprint|null{
 const options=grammars[kind];
 if(!options)return null;
 const source=(patternOverride&&options.find(x=>x.pattern===patternOverride))||options[Math.floor((seed>>>0)/5)%options.length];
 const mirror=(Math.imul(seed^0x18bf53,2654435761)>>>0)%2===1;
 const {pattern,family,widths,depths,cells,front}=source;
 const result:Blueprint={kind,family:'circulation '+pattern+' / '+family,
  widths:mirror?[...widths].reverse():[...widths],depths:[...depths],
  cells:cells.map(row=>mirror?[...row].reverse():[...row]),
  front:{row:front.row,col:mirror?widths.length-1-front.col:front.col}};
 if(blueprintIssues(result).length||missingCriticalRoomContacts(result).length)return null;
 return result;
}
/** Prefer public hubs as real circulation junctions instead of routing
 * departments through each other. Private and sensitive spaces are still
 * governed by the existing privacy-aware spanning tree.
 */
export function circulationHubRole(plan:Blueprint):string|undefined{
 if(!plan.family.startsWith('circulation hub /'))return undefined;
 return ({house:'living',office:'lobby',retail:'sales',restaurant:'dining'} as
  Partial<Record<BuildingArchetype,string>>)[plan.kind];
}
