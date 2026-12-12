/** Release A: bounded terminal evidence; no live simulation or legal authority. */
import type {CampaignReport,Contract} from './campaign-state.ts';
export type ConductEvidence=Readonly<{version:1;civilians:number;civilianInjured:number;civilianDown:number;civilianProtected:number;otherSideInjured:number;otherSideDown:number;suspectsRestrained:number;suspectsExtracted:number;unsecuredSurrenders:number;personsStabilized:number;discoveredEvidence:number;recoveredEvidence:number}>;
const evidenceKeys=['civilians','civilianInjured','civilianDown','civilianProtected','otherSideInjured','otherSideDown','suspectsRestrained','suspectsExtracted','unsecuredSurrenders','personsStabilized','discoveredEvidence','recoveredEvidence'] as const;
const count=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=100000;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function validConductEvidence(x:unknown):x is ConductEvidence{
 return object(x)&&x.version===1&&Object.keys(x).length===evidenceKeys.length+1&&evidenceKeys.every(k=>count(x[k]))&&
 (x.civilianInjured as number)+(x.civilianDown as number)<=(x.civilians as number)&&
 (x.civilianProtected as number)<=(x.civilians as number)&&(x.recoveredEvidence as number)<=(x.discoveredEvidence as number);
}
export const CONDUCT_DIMENSIONS=[['resolution',25],['officer-welfare',15],['civilian-safety',25],['force',20],['custody-evidence',10],['timeliness',5]] as const;
type Dimension=typeof CONDUCT_DIMENSIONS[number][0];
export type ConductFactor=Readonly<{id:Dimension;score:number|null;detail:string}>;
export type ConductReceipt=Readonly<{version:1;score:number;requestedDelta:number;seriousHarm:boolean;factors:readonly ConductFactor[]}>;
function aggregate(factors:readonly ConductFactor[],seriousHarm:boolean){
 let sum=0,weight=0;for(const [id,w] of CONDUCT_DIMENSIONS){const score=factors.find(f=>f.id===id)?.score;if(score!=null){sum+=score*w;weight+=w;}}
 const score=Math.round(weight?sum/weight:50),delta=clamp(Math.round((score-55)/5),-18,9);
 return {score:seriousHarm?Math.min(score,54):score,requestedDelta:seriousHarm?Math.min(-8,delta):delta};
}
export function validConductReceipt(x:unknown):x is ConductReceipt{
 if(!object(x)||x.version!==1||Object.keys(x).length!==5||typeof x.seriousHarm!=='boolean'||!Array.isArray(x.factors)||x.factors.length!==CONDUCT_DIMENSIONS.length)return false;
 if(!x.factors.every((f,i)=>object(f)&&Object.keys(f).length===3&&f.id===CONDUCT_DIMENSIONS[i][0]&&(f.score===null||count(f.score)&&f.score<=100)&&typeof f.detail==='string'&&f.detail.length>0&&f.detail.length<=500))return false;
 const expected=aggregate(x.factors as ConductFactor[],x.seriousHarm);return x.score===expected.score&&x.requestedDelta===expected.requestedDelta;
}
const unique=(ids:readonly string[]|undefined)=>new Set(ids??[]);
export function assessDispatchConduct(r:CampaignReport,k:Contract):ConductReceipt|null{
 const e=r.dispatchConductEvidence;if(!validConductEvidence(e))return null;
 const factors:ConductFactor[]=[];
 const add=(id:Dimension,score:number|null,detail:string)=>factors.push({id,score:score===null?null:clamp(Math.round(score),0,100),detail});
 const objective=r.objectiveSecured??r.objective,withdrawal=r.disposition==='withdrawn',unresolved=r.handoverUnresolvedThreats;
 add('resolution',(r.outcome==='success'&&objective?100:objective?75:withdrawal?55:25)-Math.min(40,(unresolved??0)*12),
  (objective?'Objective secured':withdrawal?'Organized withdrawal; objective unresolved':'Objective unresolved')+(unresolved?' · '+unresolved+' unresolved threats':''));
 const participants=unique(r.participatingIds),casualties=unique(r.casualties),dead=unique(r.deceasedIds),left=unique(r.leftBehindIds);
 const cared=new Set([...(r.stabilizedIds??[]),...(r.evacuatedIds??[])]);
 let wound=0,down=0,loss=0,care=0;
 for(const id of participants){const p=r.performance?.find(x=>x.id===id);if((p?.newInjuryStage??0)>0)wound++;
  if(casualties.has(id))down++;if(dead.has(id)||left.has(id))loss++;
  if((casualties.has(id)||(p?.newInjuryStage??0)>0)&&cared.has(id)&&!dead.has(id)&&!left.has(id))care++;}
 add('officer-welfare',participants.size?100-wound*7-down*14-loss*23+Math.min(18,care*6):null,
  participants.size?wound+' newly wounded · '+down+' incapacitated · '+loss+' deceased or left behind · '+care+' stabilized/evacuated':'No participating officer evidence');
 const harm=r.dispatchForce;
 add('civilian-safety',e.civilians?100-Math.min(70,e.civilianInjured*10+e.civilianDown*22):null,
  e.civilians?e.civilianProtected+' protected/secured · '+e.civilianInjured+' injured · '+e.civilianDown+' incapacitated · other-side harm '+e.otherSideInjured+'/'+e.otherSideDown:'No civilians present; not applicable');
 const serious=!!harm&&harm.blueCivilianDown>0;
 add('force',harm&&(harm.blueCivilianInjured||harm.blueCivilianDown||harm.blueCivilianNearMisses)?100-harm.blueCivilianInjured*24-harm.blueCivilianDown*55-(harm.blueCivilianNearMisses??0)*7:null,
  harm?'Squad-attributed civilian injuries '+harm.blueCivilianInjured+' · incapacitations '+harm.blueCivilianDown+' · near misses '+(harm.blueCivilianNearMisses??0)+'; suspect force context not established':'Force evidence unavailable');
 const custody=e.suspectsRestrained+e.suspectsExtracted+e.unsecuredSurrenders;
 add('custody-evidence',custody||e.discoveredEvidence?85-Math.min(55,e.unsecuredSurrenders*15)+Math.min(15,(e.suspectsRestrained+e.recoveredEvidence)*4):null,
  e.suspectsRestrained+' restrained · '+e.suspectsExtracted+' extracted · '+e.unsecuredSurrenders+' unsecured surrenders · '+e.recoveredEvidence+'/'+e.discoveredEvidence+' discovered optional evidence recovered; optional omissions not penalized');
 const urgent=k.responseTiming==='urgent'||k.responseTiming==='immediate',accepted=k.acceptedDay;
 add('timeliness',urgent&&accepted!==undefined?(accepted<=k.deadline?90:20):null,
  urgent&&accepted!==undefined?'Urgent response '+(accepted<=k.deadline?'accepted within window':'accepted after window')+'; field care/danger timing unverified':'No verified urgent response window; field duration informational');
 return {version:1,...aggregate(factors,serious),seriousHarm:serious,factors};
}
export const conductLabel=(id:Dimension)=>({'resolution':'Mission resolution','officer-welfare':'Officer welfare','civilian-safety':'Civilian safety','force':'Use of force evidence','custody-evidence':'Custody & evidence','timeliness':'Response timeliness'}[id]);
