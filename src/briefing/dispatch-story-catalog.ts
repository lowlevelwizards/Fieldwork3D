/** Dispatch writing only: report framing, not world facts or new objectives.
 * Each family reuses the existing incident compatibility gate. A title and
 * report are selected together from a shared semantic premise. */
import {PLAYABLE_REGIONS} from '../playable-region-model.ts';
import type {Contract} from '../campaign-state.ts';
import {briefingRng,mixBriefingSeed} from './briefing-seed.ts';

type Setting={place:string;short:string;contact:string};
const settings:Readonly<Record<string,Setting>>={
 house:{place:'private residence',short:'House',contact:'a resident'},
 townhouse:{place:'townhouse',short:'Townhouse',contact:'a resident'},
 apartment:{place:'apartment',short:'Apartment',contact:'a tenant'},
 motel:{place:'motel',short:'Motel',contact:'a guest'},
 clinic:{place:'clinic',short:'Clinic',contact:'someone associated with the clinic'},
 office:{place:'office',short:'Office',contact:'an office worker'},
 retail:{place:'shop',short:'Shop',contact:'someone associated with the shop'},
 garage:{place:'garage',short:'Garage',contact:'a worker'},
 warehouse:{place:'warehouse',short:'Warehouse',contact:'a worker'},
 restaurant:{place:'restaurant',short:'Restaurant',contact:'someone associated with the restaurant'},
 utility:{place:'utility facility',short:'Utility Site',contact:'a worker'}
};
export const dispatchSetting=(building:string):Setting=>settings[building]??{place:building.replaceAll('-',' '),short:'Property',contact:'a person associated with the site'};
export const dispatchRegionCharacter=(region:string)=>PLAYABLE_REGIONS.find(r=>r.name===region)?.character??null;
type Story={titles:readonly string[];leads:readonly string[];contexts:readonly string[]};
const stories:Readonly<Record<string,Story>>={
 'warrant-service':{
 titles:['The Unanswered Warrant','A Name on the Record','The Outstanding Warrant','Warrant at the {short}'],
 leads:['A warrant inquiry has linked a wanted individual to a {place} in {region}.','Investigators reviewing an outstanding warrant have received a location report: a {place} in {region}.'],
 contexts:['The department has authorized contact with the named subject. The current occupants and their intentions are not established.','The purpose of the response is to secure the wanted individual, not to resolve the wider investigation on site.']},
 'fugitive-lead':{
 titles:['A Place to Disappear','The Latest Sighting','An Unconfirmed Sighting','A Lead at the {short}'],
 leads:['A reported sighting of a wanted individual points to a {place} in {region}.','An inquiry into a fugitive has produced a new location lead at a {place} in {region}.'],
 contexts:['The report establishes a location to check, not a verified account of who is inside. Locate and secure the designated subject.','Investigators want the subject brought into custody. Other people connected with the report remain unidentified.']},
 'organizer-apprehension':{
 titles:['The Middleman','The Person Behind the Inquiry','A Name in the Network','Contact at the {short}'],
 leads:['Case officers have linked a suspected coordinator to a {place} in {region}.','A continuing inquiry has identified a person of interest associated with a {place} in {region}.'],
 contexts:['The department is responding to apprehend the designated subject; the extent of any wider organization is unverified.','The individual is the focus of the assignment. The materials and other people at the property may be unrelated.']},
 'missing-person':{
 titles:['No Word Back','Where They Went','The Last Known Place','Missing from the {short}'],
 leads:['Attempts to reach {contact} have gone unanswered. The missing-person inquiry points to a {place} in {region}.','A missing-person report identifies a {place} in {region} as a location connected to the person.'],
 contexts:['The reason for the loss of contact is unknown. Find the designated person and bring them to safety.','The department has been asked to establish contact and recover the person; their condition is not confirmed.']},
 'welfare-response':{
 titles:['Someone Is Worried','The Unanswered Call','No Reply','Welfare at the {short}'],
 leads:['A welfare concern involving {contact} has been referred to dispatch at a {place} in {region}.','Repeated attempts to check on an individual have led to a welfare assignment at a {place} in {region}.'],
 contexts:['The report does not establish a medical emergency or the cause of the concern. Locate the person and escort them to safety.','The reason for the response is the person’s welfare; the circumstances at the property remain uncertain.']},
 'isolated-employee':{
 titles:['No Word from Work','The Missing Colleague','No Contact from Work','The {short} Worker'],
 leads:['A workplace report concerns an employee associated with a {place} in {region} whose whereabouts are unclear.','A report from a workplace has prompted a search for an employee at a {place} in {region}.'],
 contexts:['The department has been assigned to recover the employee. No reliable account of their present condition is available.','The report concerns one designated person. Other employees are not known to be present.']},
 'witness-recovery':{
 titles:['A Witness to Find','The Quiet Contact','The Witness Lead','Contact at the {short}'],
 leads:['Case officers have requested recovery of a witness reportedly associated with a {place} in {region}.','A sensitive witness contact has been referred to the department at a {place} in {region}.'],
 contexts:['The assignment is to reach and recover the designated witness. The nature of any immediate threat remains unconfirmed.','The witness is important to the inquiry; this response does not establish who else is involved.']},
 'evidence-seizure':{
 titles:['Something on Record','The Evidence Lead','A Trail of Records','Evidence at the {short}'],
 leads:['Investigators believe material relevant to an inquiry may be held at a {place} in {region}.','A case review has identified a {place} in {region} as a possible source of evidence.'],
 contexts:['Recover the material identified in the assignment. Its contents and significance will be assessed after recovery.','The evidence is the reason for the response. The current activities of people at the property remain unknown.']},
 'records-review':{
 titles:['The Paper Trail','A Record to Recover','An Incomplete File','Records at the {short}'],
 leads:['An inquiry has identified a records location at a {place} in {region}.','Investigators have requested a documentation recovery from a {place} in {region}.'],
 contexts:['The assigned material may help resolve outstanding questions; no specific findings have yet been established.','The department is there to recover the designated material, not to make findings about the occupants.']},
 'concealed-cache':{
 titles:['What Was Left Behind','A Hidden Record','The Cache Lead','A Cache at the {short}'],
 leads:['A reported cache has been linked to a {place} in {region}.','Investigators have received a lead concerning material believed to be stored at a {place} in {region}.'],
 contexts:['The designated item is the focus of the assignment. Its present condition is unknown.','The report identifies material to recover, without establishing what else may be at the property.']},
 'equipment-trace':{
 titles:['The Equipment Trail','A Question of Origin','An Unresolved Trace','The {short} Inquiry'],
 leads:['An equipment provenance inquiry has identified a {place} in {region} as a possible records location.','Investigators tracing the origin of equipment have received a lead involving a {place} in {region}.'],
 contexts:['Recover the designated material so investigators can examine it. No particular equipment or additional evidence is guaranteed.','The current response concerns evidence, not a general inventory of the property.']},
 'after-hours-sweep':{
 titles:['Out of Hours','An Irregular Report','After Closing','A Report at the {short}'],
 leads:['A report of irregular activity outside normal business hours concerns a {place} in {region}.','Dispatch has received an after-hours security report involving a {place} in {region}.'],
 contexts:['The report does not establish who remains inside. Secure the assigned site and resolve immediate threats.','The report concerns earlier activity; present occupancy and the reason for it remain uncertain.']},
 'compromised-hideout':{
 titles:['A Place to Hide','An Uncertain Address','The Suspected Hideout','A Lead at the {short}'],
 leads:['Investigators suspect a {place} in {region} has been used as a temporary meeting or staging site.','A report of possible concealed activity points to a {place} in {region}.'],
 contexts:['The department has been asked to establish security at the location. Shared suspects and current activity are unverified.','The report is a lead, not confirmation of what the property is being used for today.']},
 'shipment-security':{
 titles:['The Disputed Shipment','A Shipment in Question','A Question of Custody','Security at the {short}'],
 leads:['A disputed shipment inquiry has placed a {place} in {region} under scrutiny.','Investigators following a shipment report have requested site security at a {place} in {region}.'],
 contexts:['The department is tasked with establishing control of the premises; recovering a shipment is not a separate assignment.','The report explains why the site matters, not what inventory or people will be found inside.']},
 'facility-reclamation':{
 titles:['Who Controls the Site?','A Property in Dispute','Return to the Premises','Control of the {short}'],
 leads:['A dispute over access to a {place} in {region} has been referred for a security response.','The security status of a {place} in {region} is disputed; the department has been asked to assess and secure it.'],
 contexts:['Establish control of the assigned premises. The identities and intentions of current occupants remain uncertain.','The assignment concerns immediate site security, not a final determination of property ownership.']},
 'access-control':{
 titles:['Access Restricted','A Controlled Entrance','The Security Detail','Control at the {short}'],
 leads:['A department assignment calls for temporary access control at a {place} in {region}.','An access assessment has resulted in a temporary security assignment at a {place} in {region}.'],
 contexts:['The team must secure and maintain the designated position. No additional arrivals are assumed.','The purpose is temporary control of the assigned point; the wider circumstances remain unverified.']},
 'perimeter-recovery':{
 titles:['A Contested Place','Regaining Control','The Uncertain Perimeter','Hold at the {short}'],
 leads:['A {place} in {region} has been referred for temporary control following a report of disputed access.','The department has authorized a hold at a {place} in {region} whose security is uncertain.'],
 contexts:['The designated position must remain secure for the required period. Other occupants and their intentions are not confirmed.','The assignment is to regain and maintain control of the marked location, then withdraw.']},
 'site-preservation':{
 titles:['Keep the Site Secure','A Place Worth Preserving','The Preservation Detail','Preserve the {short}'],
 leads:['An inquiry has prompted a temporary protection assignment at a {place} in {region}.','Investigators have requested that the department establish temporary control at a {place} in {region}.'],
 contexts:['Maintaining the assigned position is the purpose of the response; no additional evidence objective is implied.','The team is responsible for the designated hold, not for resolving the inquiry during this operation.']},
 'observation-post':{
 titles:['A Position to Hold','The Observation Detail','Temporary Control','Watch at the {short}'],
 leads:['A {place} in {region} has been assigned as a temporary security position.','The department has selected a position at a {place} in {region} for a controlled hold.'],
 contexts:['Maintain the marked position until the assignment is satisfied. Current opposition is not established by the report.','This is a temporary control assignment; no subsequent event or relief arrival is promised.']}
};
const fill=(text:string,k:Contract,setting:Setting)=>text.replaceAll('a {place}',(/^[aeio]/i.test(setting.place)?'an ':'a ')+setting.place).replaceAll('{place}',setting.place).replaceAll('{short}',setting.short).replaceAll('{contact}',setting.contact).replaceAll('{region}',k.region);
export function composeDispatchStory(k:Contract,recentTitles:readonly string[]=[]){
 const incident=k.dispatchCase?.incidentId,story=incident?stories[incident]:undefined;
 if(!story||!k.dispatchCase)return undefined;
 const setting=dispatchSetting(k.dispatchCase.archetype);
 const salt=[...k.id].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
 const narrativeSeed=mixBriefingSeed(k.seed,salt^0x76f19a53);
 const rand=briefingRng(narrativeSeed);
 const candidates=story.titles.map(t=>fill(t,k,setting));
 const start=Math.floor(rand()*candidates.length);
 const ordered=candidates.slice(start).concat(candidates.slice(0,start));
 const title=ordered.reduce((best,t)=>recentTitles.filter(x=>x===t).length<recentTitles.filter(x=>x===best).length?t:best,ordered[0]);
 const lead=fill(story.leads[Math.floor(rand()*story.leads.length)],k,setting);
 const context=fill(story.contexts[Math.floor(rand()*story.contexts.length)],k,setting);
 return {narrativeSeed,title,lead,context};
}
