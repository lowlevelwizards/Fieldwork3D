/** AD5: compact archetype-specific plans, not scaled-down office grids.
 * Each program chooses real footprint, room relationships and work/public
 * separation. The existing apartment ownership and motel suite compiler
 * remain responsible for private units.
 */
import type {BuildingArchetype} from '../breach-site.ts';
import {blueprintIssues,type Blueprint} from './architectural-program.ts';
import {missingCriticalRoomContacts} from './spatial-program-fit.ts';
type Spec=Omit<Blueprint,'kind'>;
const compact:Record<BuildingArchetype,Spec>={
 house:{family:'side-wing cottage',widths:[126,172,120],depths:[122,145],
  front:{col:1,row:1},cells:[
   ['bedroom','bedroom','bathroom'],
   [null,'living','kitchen']]},
 townhouse:{family:'deep party-wall dwelling',widths:[158,108],depths:[115,126,134],
  front:{col:0,row:2},cells:[
   ['bedroom','bathroom'],['kitchen','dining'],['living',null]]},
 apartment:{family:'single flat with recessed service end',widths:[150,120,115],depths:[128,142],
  front:{col:0,row:1},cells:[
   ['bedroom','bathroom',null],['living','kitchen','closet']]},
 retail:{family:'corner sales floor and rear stock wing',widths:[156,174,115],depths:[136,140],
  front:{col:1,row:1},cells:[
   ['stockroom','sales','storage'],[null,'sales','checkout']]},
 office:{family:'reception-led professional suite',widths:[145,162,116],depths:[129,142],
  front:{col:1,row:1},cells:[
   ['office','meeting','restroom'],[null,'reception','lobby']]},
 garage:{family:'side-by-side workshop and forecourt',widths:[190,145,127],depths:[145,126,120],
  front:{col:0,row:2},cells:[
   ['bay','workshop',null],['bay','parts',null],['waiting','reception','office']]},
 warehouse:{family:'wide receiving hall with recessed dispatch',widths:[190,160,132],depths:[158,132],
  front:{col:0,row:1},cells:[
   ['storage','loading','packing'],['loading','loading',null]]},
 restaurant:{family:'corner dining room and compact kitchen core',widths:[158,160,120],depths:[130,124,116],
  front:{col:0,row:2},cells:[
   ['pantry','kitchen',null],['dining','service','restroom'],['dining','reception',null]]},
 motel:{family:'four rooms on opposing gallery sides',widths:[138,138,138],depths:[158,72,158],
  front:{col:2,row:2},cells:[
   ['guest','guest','laundry'],
   ['hallway','hallway','hallway'],
   ['guest','guest','reception']]},
 utility:{family:'side control room and open equipment hall',widths:[178,146,125],depths:[150,128],
  front:{col:1,row:1},cells:[
   ['equipment','equipment','control'],[null,'service','maintenance']]},
 clinic:{family:'compact clinical core and L-shaped public entry',widths:[152,72,142],depths:[130,125,120],
  front:{col:0,row:2},cells:[
   ['exam','hallway','treatment'],
   ['supply','hallway','restroom'],
   ['waiting','reception',null]]}
};
export function compactArchetypeBlueprint(kind:BuildingArchetype,seed:number):Blueprint|null{
 const spec=compact[kind];
 const mirror=(Math.floor((seed>>>0)/7)%2)===1;
 const plan:Blueprint={kind,family:'AD5 compact / '+spec.family+(mirror?' / mirrored':''),
  widths:mirror?[...spec.widths].reverse():[...spec.widths],
  depths:[...spec.depths],cells:spec.cells.map(row=>mirror?[...row].reverse():[...row]),
  front:{row:spec.front.row,col:mirror?spec.widths.length-1-spec.front.col:spec.front.col}};
 if(blueprintIssues(plan).length||missingCriticalRoomContacts(plan).length)return null;
 return plan;
}
