/** Read-only source and option-projection census. No synthetic option set is
 * claimed to be an actual reachable live context. */
import {readFileSync} from 'node:fs';
import {contextActionChoices} from '../../src/ui/context-actions.ts';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const base={door:false,node:false,flashRemaining:1,posture:'stand',pace:'walk',firePolicy:'engage',reserve:30,magazine:20};
export const CASES=[
 ['ordinary',{}],['waypoint',{node:true}],['depleted',{flashRemaining:0,smokeRemaining:0,fragRemaining:0,markersRemaining:0}],
 ['issued-optional',{smokeRemaining:1,fragRemaining:1,markersRemaining:1,secondaryIssued:true}],
 ['door-closed',{door:true}],['door-open',{door:true,doorOpen:true}],['door-wedged',{door:true,doorWedged:true,availableTools:['unwedge']}],
 ['door-inspection',{door:true,availableTools:['inspect']}],['civilian',{nearCivilian:true}],['civilian-compliant',{nearRestrainableCivilian:true,escortableCivilian:true}],
 ['suspect',{nearRestrainableSuspect:true,nearEscortableSuspect:true}],['casualty',{treatTargetName:'Patient',nearCivilianCasualty:true}],
 ['transport',{carryingCivilian:true}],['fixture',{nearWindow:true,nearMovable:true,powerActions:[{id:'ctxPower:off:fixture',label:'LIGHT OFF',group:'primary'}]}],
 ['mixed-context-stress',{node:true,nearDoor:true,treatTargetName:'Patient',nearCivilian:true,nearRestrainableSuspect:true,escortableCivilian:true,nearMovable:true,nearWindow:true,secondaryIssued:true,smokeRemaining:1,markersRemaining:1}]
];
export function presentationCensus(){
 const html=read('index.html');
 const controls=[...html.matchAll(/<(button|select|input)\b([^>]*?)>/g)].map(m=>{
  const attr=k=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"').exec(m[2])?.[1]??null;
  return {tag:m[1],id:attr('id'),label:attr('aria-label'),hidden:/\bhidden\b/.test(m[2]),disabled:/\bdisabled\b/.test(m[2])};
 });
 const contexts=CASES.map(([id,options])=>{
  const actions=contextActionChoices({...base,...options});
  const counts={primary:0,advanced:0,state:0,destructive:0};
  for(const action of actions)counts[action.group]++;
  return {id,count:actions.length,counts,disabled:actions.filter(a=>a.disabled).length,actions};
 });
 const palette=read('src/ui/tactical-palette-controller.ts'),preview=read('src/ui/tactical-feedback.ts'),frame=read('src/ui/breach-tactical-frame-feedback-controller.ts');
 return {schema:1,staticControls:controls,contexts,sourceWitnesses:{
  advancedCollapsed:palette.includes("choice.group==='advanced'?'primary':choice.group"),
  dockPrimary:palette.includes('buckets.primary;'),
  genericFlashPreview:frame.includes("flashMode?'flash'")&&preview.includes('FLASH · TARGET'),
  typedThrowablePreview:frame.includes("throwableItem==='flashbang'?'flash':throwableItem")&&preview.includes('SMOKE · TARGET')&&preview.includes('FRAG · TARGET'),
  contextualDisclosure:palette.includes('partitionContextActions(nonPersonActions,')&&palette.includes('context-more-toggle'),
 },limitations:['Static markup excludes generated controls.','Option projections exercise actual pure action-choice function but do not establish live eligibility, reachability, or visible layout.']};
}
