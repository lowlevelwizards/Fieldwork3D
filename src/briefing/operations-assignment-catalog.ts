/** Fictional assignment content for the shared incident/briefing engine.
 * Explicit-only: never sampled by legacy, Dispatch or Quick Play fallback. */
import type {IncidentDefinition} from './briefing-types.ts';
import type {OperationKind} from '../breach-operations.ts';
import type {BuildingArchetype} from '../breach-site.ts';
import type {EncounterPremise} from '../worldgen/encounter-types.ts';
function row(id:string,name:string,kind:OperationKind,buildings:readonly BuildingArchetype[],premises:readonly EncounterPremise[],lead:string,context:string):IncidentDefinition{
 return {id:'ops-'+id,name,missions:[kind],buildings,premises,weight:5,explicitOnly:true,
  ...(kind==='rescue'?{needs:'rescue-target' as const}:kind==='capture'?{needs:'capture-target' as const}:{}),
  leads:[lead],contexts:[context]};
}
export const OPERATIONS_ASSIGNMENTS:readonly IncidentDefinition[]=[
 row('depot','Secure contested depot','clear',['warehouse','garage'],['guarded','defensive','incident'],'Command reports a supply depot is contested.','Establish security at the designated objective; inventory recovery is not part of this order.'),
 row('headquarters','Reclaim field headquarters','clear',['office','house'],['guarded','hideout','defensive'],'A repurposed headquarters has been identified as a contested site.','Secure the facility and withdraw once the objective is complete.'),
 row('outpost','Recover occupied outpost','clear',['utility','garage'],['guarded','defensive'],'A small facility is believed to be occupied by opposition personnel.','The assigned objective is site security, not destruction of infrastructure.'),
 row('records','Recover field records','intel',['office'],['guarded','hideout','after-hours'],'Field records are believed to remain at this address.','Recover the designated intelligence package and extract.'),
 row('manifest','Retrieve supply manifest','intel',['warehouse','garage'],['guarded','after-hours','hideout'],'A reported supply manifest may contain useful intelligence.','Secure the document cache; other cargo is outside the primary objective.'),
 row('communications','Recover communications material','intel',['utility','office'],['guarded','after-hours','hideout'],'Communications records have been reported at this facility.','Collect the intelligence package; no equipment destruction is required.'),
 row('liaison','Recover isolated liaison','rescue',['house','motel'],['incident','hideout','disturbance'],'Contact with a liaison has been interrupted.','Locate the designated person and escort them to extraction.'),
 row('aid-worker','Evacuate stranded aid worker','rescue',['clinic','office'],['incident','disturbance','routine'],'A stranded aid worker has been reported at this property.','Confirm identity and escort the person to safety.'),
 row('observer','Recover missing observer','rescue',['house','utility'],['incident','hideout','guarded'],'A missing observer is believed to be at this location.','Locate and escort the designated person; their exact location is not confirmed.'),
 row('observation','Secure observation post','hold',['house','utility'],['guarded','defensive'],'Command has designated a temporary observation position.','Secure the marked position for the required hold period, then withdraw.'),
 row('logistics','Retain logistics facility','hold',['garage','warehouse'],['guarded','defensive'],'A logistics location needs a short security commitment.','Secure and hold the designated position; no persistent garrison is simulated.'),
 row('officer','Secure designated opposing officer','capture',['office','house'],['guarded','hideout'],'A designated opposing officer is believed to be present.','Locate and secure the designated target using the existing capture objective.'),
 row('courier','Apprehend intelligence courier','capture',['motel','retail'],['guarded','hideout','incident'],'Reports connect a designated courier to this location.','Secure the designated target and extract once the objective is complete.')
];
