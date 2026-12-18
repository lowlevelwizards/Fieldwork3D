import {careerNetFunding} from './career-progression-core.ts';
import {GRADE_CONSEQUENCES,type GradedOperation} from './breach-operation-grade.ts';
/** Release C: Department Career discretionary funding, price policy and receipts.
 * Routine support is distinct from paid HQ reserves and condition-based servicing.
 * The legacy quote paths remain for other modes and old reports. */
import type {CampaignState,Contract} from './campaign-state.ts';
import type {ConductReceipt} from './dispatch-operational-assessment.ts';
export const CAREER_STARTING_FUNDS=150;
export const CAREER_GEAR_PRICES:Readonly<Record<string,number>>={
 'head-bump':0,'head-helmet':145,'armor-soft':180,'armor-carrier':460,'rig-light':75,'rig-full':140,'belt-light':20,'belt-standard':35,'belt-battle':85,'belt-padded':100,
 'medical-basic':25,'medical-trauma':110,'utility-light':35,'utility-web-light':55,'utility-ir':180,'utility-camera':250,'utility-breach':160,'utility-pry':90,'utility-cutter':110,'utility-wedge':25,'utility-radio':0,
 'backpack-hydration':0,'nvg:monocular':625,'nvg:dual-tube':1250
};
export const CAREER_WEAPON_PRICES={carbine:460,smg:320,rifle:650,shotgun:240} as const;
export const CAREER_SUPPLY_PRICES:Readonly<Record<string,number>>={ammo:45,medical:55,flash:80,wedges:70,smoke:80,frag:95,'door-charge':100,'chem-light':35};
export const CAREER_SHIELD_PRICES={compact:450,heavy:600} as const;
export const CAREER_ATTACHMENT_PRICES:Readonly<Record<string,number>>={'light-compact':60,'laser-red':145,'laser-green':195,'laser-ir':290,'optic-reflex':140,'optic-magnified':230};
export const CAREER_RECRUIT_PRICE=420;
export const campaignShieldPrices=(c:CampaignState)=>c.dispatchAuthorizations?CAREER_SHIELD_PRICES:undefined;
export type FundingReceipt=Readonly<{version:1|2;allocation:number;conductSupport:number;overhead:number;net:number}>;
export function incidentAllocation(k:Contract){const band=k.dispatchCase?.careerBand??Math.max(0,k.risk-1);const base=[110,130,155,185,220][band]??110;return base+(k.dispatchCase?.pressure?([0,0,15,25,35][band]??0):0);}
export function fundedCareer(c:Pick<CampaignState,'dispatchAuthorizations'>){return !!c.dispatchAuthorizations;}
export function quoteIncidentFunding(c:CampaignState,k:Contract){return fundedCareer(c)?incidentAllocation(k):k.reward;}
export function incidentFundingLabel(c:CampaignState,k:Contract){return quoteIncidentFunding(c,k)+' CR'+(fundedCareer(c)||c.command?' base allocation':'');}
export function projectedCareerFunding(c:CampaignState,k:Contract){
 const allocation=incidentAllocation(k);
 const active=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired').length;
 const overhead=Math.min(allocation-25,20+Math.max(0,active-2)*15);
 return {allocation,overhead,minimum:allocation-overhead,maximum:allocation-overhead+90};
}
export function assessCareerFunding(c:CampaignState,k:Contract,conduct:ConductReceipt|null,performance?:GradedOperation|null):FundingReceipt{
 const {allocation,overhead}=projectedCareerFunding(c,k);
 const conductSupport=!conduct||conduct.seriousHarm?0:performance?GRADE_CONSEQUENCES[performance.grade].bonus:conduct.score>=95?90:conduct.score>=80?60:conduct.score>=65?30:0;
 return {version:performance?2:1,allocation,conductSupport,overhead,net:careerNetFunding(allocation,conductSupport,overhead)};
}
export function validFundingReceipt(v:unknown):v is FundingReceipt{
 if(!v||typeof v!=='object')return false;const a=v as FundingReceipt;
 return Object.keys(a).length===5&&(a.version===1||a.version===2)&&[110,130,155,170,185,210,220,255].includes(a.allocation)&&(a.version===1?[0,30,60,90]:[0,10,30,50,75,90]).includes(a.conductSupport)&&Number.isInteger(a.overhead)&&a.overhead>=20&&a.overhead<=a.allocation-25&&a.net===a.allocation+a.conductSupport-a.overhead;
}
export const careerGearPrice=(c:CampaignState,id:string,legacy:number)=>fundedCareer(c)?CAREER_GEAR_PRICES[id]??legacy:legacy;
export const careerWeaponPrice=(c:CampaignState,id:keyof typeof CAREER_WEAPON_PRICES,legacy:number)=>fundedCareer(c)?CAREER_WEAPON_PRICES[id]:legacy;
export const careerSupplyPrice=(c:CampaignState,id:string,legacy:number)=>fundedCareer(c)?CAREER_SUPPLY_PRICES[id]??legacy:legacy;
