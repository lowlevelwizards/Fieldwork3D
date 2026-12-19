import {operationGrade} from './breach-operation-grade.ts';
/** Build 155: compact operation contracts and after-action continuity.
 * Procedural geometry remains authoritative. A briefing contains mission
 * intent and building intelligence, never undiscovered enemy coordinates.
 */
export type OperationKind='clear'|'intel'|'rescue'|'hold'|'capture';
export const OPERATION_KINDS=['clear','intel','rescue','hold','capture'] as const;
/** The one default five-mission selection order used by site, encounter and Session. */
export const missionForSeed=(seed:number):OperationKind=>
 OPERATION_KINDS[(seed>>>0)%OPERATION_KINDS.length];

export const HOLD_OBJECTIVE_SECONDS=7;

export type OperationBrief={
  code:string;name:string;objective:string;condition:string;
  extraction:string;notes:string;
};
export const BRIEFS:Record<OperationKind,OperationBrief>={
  clear:{
    code:'ROOM SWEEP',name:'Clear & Secure',
    objective:'Neutralize active defenders, then locate and secure the mission objective.',
    condition:'All hostile threats neutralized; objective reached.',
    extraction:'Withdraw one or more surviving operators to extraction.',
    notes:'Suspected hostiles. Number and exact positions unconfirmed.',
  },
  intel:{
    code:'DOCUMENT RECOVERY',name:'Recover Intelligence',
    objective:'Search for the intelligence cache and secure its contents.',
    condition:'Reach and collect the physical evidence cache.',
    extraction:'Withdraw a surviving operator with the recovered intelligence.',
    notes:'Avoid unnecessary engagement. Intel location may be approximate.',
  },
  rescue:{
    code:'PERSONNEL EXTRACTION',name:'Rescue & Escort',
    objective:'Locate the missing person, confirm identity, and make contact.',
    condition:'A surviving operator must make contact with the rescue target.',
    extraction:'Escort the person to the extraction point.',
    notes:'Keep an escort alive; losing the escort breaks the formation.',
  },
  hold:{
    code:'DEFENSIVE ACTION',name:'Secure & Hold',
    objective:'Locate and secure the designated defensive position.',
    condition:`Hold for ${HOLD_OBJECTIVE_SECONDS} uncontested seconds. Progress falls when contested or vacated.`,
    extraction:'Withdraw once the hold is secure.',
    notes:'Enemies near the objective interrupt the hold clock.',
  },
  capture:{
    code:'TARGET RECOVERY',name:'Target Capture',
    objective:'Identify the designated target and secure their position.',
    condition:'Target disabled or surrendered; operator secures the body.',
    extraction:'Extract after the target is secured.',
    notes:'Surrendered targets score better than targets incapacitated by gunfire.',
  }
};
export const operationBrief=(kind:OperationKind)=>BRIEFS[kind];
export type OperationAssessment={
  assessmentVersion?:2; performanceProfile?:'detachment'; woundedOperators?:number; civilianTotal?:number; civilianProtected?:number;
  surrenderedTotal?:number; unsecuredSurrenders?:number; evidenceAvailable?:number; weaponsAvailable?:number;
  restrainedSuspectImpacts?:number; careEpisodes?:number; promptCareEpisodes?:number;
  outcome:'success'|'failure';kind:OperationKind;elapsed:number;
  disposition?:import('./breach-operation-outcomes.ts').OperationDisposition;
  evacuatedCasualties?:number;
  recoveredIntel?:number;
  weaponsSecured?:number;
  suspectsRestrained?:number;
  suspectsExtracted?:number;
  personsStabilized?:number;
  casualties:number;teamSize:number;shots:number;hits:number;
  objective:boolean;targetSurrendered?:boolean;extracted:number;
  handover?:boolean;dispatch?:boolean;
  /** Retrospective actual captive condition, never inferred from zero HP. */
  captureOutcome?:string;
  /** Separate from operator casualties and hostile kill credit. */
  civilianInjured?:number;civilianDown?:number;
  civilianPlayerInjured?:number;civilianPlayerDown?:number;
  untreatedHandoverDeaths?:number;civilianNearMisses?:number;handoverUnresolvedThreats?:number;
};
export type OperationScoreComponent={label:string;amount:number};
type OperationScoreSummary={grade:string;score:number;accuracy:number;survived:number};
export function assessOperation(data:OperationAssessment):OperationScoreSummary;
export function assessOperation(data:OperationAssessment,
 explain:true):OperationScoreSummary&{scoreComponents:readonly OperationScoreComponent[]};
export function assessOperation(data:OperationAssessment,explain=false){
 if(data.assessmentVersion===2)return assessOperationV2(data,explain);
 const accuracy=data.shots?
  Math.round(data.hits/data.shots*100):0;
 const survived=Math.max(0,data.teamSize-data.casualties);
 const components:OperationScoreComponent[]=[];
 const withdrawn=data.outcome==='failure'&&data.disposition==='withdrawn';
 let score=data.outcome==='success'?78:withdrawn?42:20;
 components.push({label:data.outcome==='success'?'SUCCESSFUL OPERATION':
   withdrawn?'ORGANIZED WITHDRAWAL':'FAILED OPERATION',amount:score});
 const award=(label:string,amount:number)=>{
  score+=amount;
  if(amount!==0)components.push({label,amount});
 };
 if(data.objective)award('OBJECTIVE COMPLETED',12);
 award('SURVIVING SQUAD',Math.round(12*survived/Math.max(1,data.teamSize)));
 award('SQUAD CASUALTIES',-data.casualties*13);
 // A downed member is still a casualty. Physical evacuation earns separate
 // credit without rewriting medical severity or pretending they can fight.
 if(data.evacuatedCasualties)award('CASUALTIES EVACUATED',
   Math.min(12,Math.max(0,data.evacuatedCasualties)*4));
 if(data.recoveredIntel)award('OPTIONAL INTELLIGENCE RECOVERED',
   Math.min(20,Math.max(0,data.recoveredIntel)*5));
 if(!data.dispatch&&data.weaponsSecured)award('WEAPONS SECURED ('+data.weaponsSecured+')',Math.min(12,data.weaponsSecured*2));
 if(data.suspectsRestrained)award('SUSPECTS RESTRAINED ('+data.suspectsRestrained+')',Math.min(16,data.suspectsRestrained*4));
 if(!data.dispatch&&data.suspectsExtracted)award('SUSPECTS EXTRACTED ('+data.suspectsExtracted+')',Math.min(20,data.suspectsExtracted*6));
 if(data.personsStabilized)award('PERSONS STABILIZED ('+data.personsStabilized+')',Math.min(12,data.personsStabilized*3));
 // Dispatch rewards efficient completion modestly without imposing a deadline.
 if(!data.dispatch&&data.elapsed>180)
  award('TIME MODIFIER',-Math.min(12,Math.floor((data.elapsed-180)/30)));
 if(data.kind==='capture'&&data.targetSurrendered)
  award('TARGET SURRENDERED',8);
 if(data.kind==='capture'&&data.outcome==='success'){
  if(data.captureOutcome==='stabilized')award('CAPTIVE STABILIZED',5);
  else if(data.captureOutcome==='critical')award('CAPTIVE IN CRITICAL CONDITION',-8);
 }
 if(data.kind==='rescue'&&data.extracted===0&&!data.handover)
  award('RESCUE EXTRACTION',-20);
 const civilianHarm=Math.max(0,
  data.civilianPlayerInjured??data.civilianInjured??0)*7+
  Math.max(0,data.civilianPlayerDown??data.civilianDown??0)*18;
 award('ATTRIBUTABLE CIVILIAN HARM',-civilianHarm);
 if(data.dispatch){
  award('UNTREATED HANDOVER FATALITIES',-Math.min(24,Math.max(0,data.untreatedHandoverDeaths??0)*12));
  award('CIVILIAN EXPOSURE TO GUNFIRE',-Math.min(12,Math.max(0,data.civilianNearMisses??0)*2));
 }
 const raw=score;
 score=Math.max(0,Math.min(100,score));
 if(score!==raw)components.push({label:'SCORE LIMIT',amount:score-raw});
 if(data.dispatch&&data.outcome==='success'){
  // Apply after the score cap so efficiency is not erased by other awards.
  award('RESPONSE EFFICIENCY',-Math.min(score,6,Math.max(0,Math.floor((data.elapsed-90)/90))));
   award('INCOMPLETE SCENE SECURITY',-Math.min(score,30,Math.max(0,data.handoverUnresolvedThreats??0)*10));
 }
 const grade=data.outcome==='failure'&&!withdrawn?'F':
  score>=90?'A':score>=78?'B':score>=62?'C':'D';
 const summary={grade,score,accuracy,survived};
 return explain?{...summary,scoreComponents:components}:summary;
}
export type OperationRecord={
  seed:number;kind:OperationKind;outcome:'success'|'failure';
  grade:string;elapsed:number;casualties:number;
};
export const HISTORY_LIMIT=12;
export function parseOperationHistory(text:string|null):OperationRecord[]{
  if(!text)return [];
  try{
    const data:unknown=JSON.parse(text);
    if(!Array.isArray(data))return [];
    return data.filter((a):a is OperationRecord=>
      a&&typeof a==='object'&&
      Number.isFinite(a.seed)&&typeof a.kind==='string'&&
      OPERATION_KINDS.includes(a.kind as OperationKind)&&
      (a.outcome==='success'||a.outcome==='failure')&&
      typeof a.grade==='string'&&Number.isFinite(a.elapsed)&&
      Number.isFinite(a.casualties)).slice(-HISTORY_LIMIT);
  }catch{return [];}
}
export function addOperationRecord(history:readonly OperationRecord[],
 record:OperationRecord):OperationRecord[]{
  return [...history,record].slice(-HISTORY_LIMIT);
}

/** Live v2 grading: bounded categories; legacy reports retain their original grade. */
function assessOperationV2(d:OperationAssessment,explain:boolean){
 const unit=(n:number)=>Math.max(0,Math.min(1,n));
 const factors:{label:string;weight:number;value:number}[]=[];
 const add=(label:string,weight:number,value:number)=>factors.push({label,weight,value:unit(value)});
 const ratio=(n:number,total:number)=>unit(n/Math.max(1,total));
 const withdrawn=d.outcome==='failure'&&d.disposition==='withdrawn';
 const clinical=d.kind==='capture'?d.captureOutcome:undefined;
 const resolution=d.outcome==='success'&&d.objective?1:d.objective?.65:withdrawn?.4:0;
 add(clinical==='critical'?'MISSION RESOLUTION · CAPTIVE CRITICAL':clinical==='stabilized'?'MISSION RESOLUTION · CAPTIVE STABILIZED':clinical==='deceased'?'MISSION RESOLUTION · CAPTIVE DECEASED':'MISSION RESOLUTION',30,resolution*(clinical==='critical'?.70:clinical==='deceased'?.25:1));
 const harm=(d.civilianPlayerInjured??d.civilianInjured??0)*.22+(d.civilianPlayerDown??d.civilianDown??0)*.55+(d.civilianNearMisses??0)*.06;
 if((d.civilianTotal??0)>0||harm>0) add('CIVILIAN SAFETY & CONDUCT',25,.85+.15*ratio(d.civilianProtected??0,d.civilianTotal??0)-harm);
 const unresolved=d.handoverUnresolvedThreats??0,unsecured=d.unsecuredSurrenders??0;
 const custody=(d.surrenderedTotal??0)>0?1-ratio(unsecured,d.surrenderedTotal!):.95;
 add('SCENE SECURITY & CUSTODY',20,custody-Math.min(.8,unresolved*.22)-(d.untreatedHandoverDeaths??0)*.2-Math.min(.7,(d.restrainedSuspectImpacts??0)*.35));
 const size=Math.max(1,d.teamSize);
 add('OPERATOR SAFETY',15,1-(d.casualties*1.15+(d.woundedOperators??0)*.45-(d.evacuatedCasualties??0)*.2)/size);
 const extras=[unit(.78-Math.max(0,d.elapsed-120)/1000)];
 if((d.evidenceAvailable??0)>0)extras.push(ratio(d.recoveredIntel??0,d.evidenceAvailable!));
 if((d.weaponsAvailable??0)>0)extras.push(ratio(d.weaponsSecured??0,d.weaponsAvailable!));
 if((d.careEpisodes??0)>0)extras.push(ratio(d.promptCareEpisodes??0,d.careEpisodes!));
 add('EVIDENCE & EFFICIENCY',10,extras.reduce((a,b)=>a+b,0)/extras.length);
 const total=factors.reduce((n,f)=>n+f.weight,0);
 const scoreComponents=factors.map(f=>({label:f.label,amount:Math.round(100*f.weight*f.value/total)}));
 const raw=scoreComponents.reduce((n,c)=>n+c.amount,0);
 let ceiling=d.outcome==='success'?100:withdrawn?69:54;
 // A routine success can be excellent without being exceptional. S requires
 // a verified positive accomplishment beyond the base mission outcome.
 const exceptional=(d.recoveredIntel??0)>0||(d.surrenderedTotal??0)>=2&&unsecured===0||
  (d.evacuatedCasualties??0)>0||(d.promptCareEpisodes??0)>0&&d.promptCareEpisodes===d.careEpisodes;
 if(!exceptional)ceiling=Math.min(ceiling,96);
 // Detachment policy uses the same assessment/grade engine. Routine clean
 // operations may earn A without optional opportunities; S requires distinct
 // verified accomplishments and a safe return, never manufactured injuries.
 if(d.performanceProfile==='detachment'&&d.outcome==='success'){
  const evidence=(d.recoveredIntel??0)>0;
  const custody=(d.surrenderedTotal??0)>=2&&unsecured===0||d.kind==='capture'&&d.targetSurrendered===true&&clinical!=='critical'&&clinical!=='deceased';
  const civilianRecovery=(d.civilianTotal??0)>0&&(d.civilianProtected??0)===(d.civilianTotal??0)&&harm===0;
  const achievements=Number(evidence)+Number(custody)+Number(civilianRecovery);
  const exceptionalSafety=d.casualties===0&&(d.woundedOperators??0)===0&&harm===0&&unsecured===0&&unresolved===0;
  ceiling=Math.min(ceiling,achievements>=2&&exceptionalSafety?100:achievements>=1?96:93);
  if(d.casualties>0)ceiling=Math.min(ceiling,d.casualties>=size/2?79:89);
 }
 if((d.civilianPlayerDown??0)>0||(d.restrainedSuspectImpacts??0)>0)ceiling=Math.min(ceiling,54);
 if(unresolved>0||clinical==='critical')ceiling=Math.min(ceiling,89);
 if(clinical==='deceased')ceiling=Math.min(ceiling,54);
 const score=Math.round(Math.max(0,Math.min(ceiling,raw)));
 if(Math.abs(score-raw)>.001)scoreComponents.push({label:raw>ceiling?'OUTCOME LIMIT':'ROUNDING',amount:score-raw});
 const grade=operationGrade(score);
 const summary={grade,score,accuracy:d.shots?Math.round(d.hits/d.shots*100):0,survived:Math.max(0,d.teamSize-d.casualties)};
 return explain?{...summary,scoreComponents}:summary;
}
