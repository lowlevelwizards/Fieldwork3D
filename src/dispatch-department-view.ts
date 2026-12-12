import {careerTrustLabel} from './dispatch-career-authorizations.ts';
import {dispatchCareerProgress} from './dispatch-career-profile.ts';
/** D13: read-only, save-compatible Dispatch organization presentation.
 * Reference snapshots represent an authored look, not verified issue dates.
 */
import type {CampaignState} from './campaign-state.ts';
import {dispatchReferenceContext} from './dispatch-content-foundation.ts';
import {factionReference} from './faction-reference-catalog.ts';
import {currentDispatchReference,effectiveDispatchSetup,
 dispatchSetupDisplayLabel,DISPATCH_TIMELINE_CHAPTERS}
 from './dispatch-campaign-setup.ts';
import {initialDispatchDepartment,dispatchStandingTier}
 from './dispatch-department.ts';

export type DispatchDepartmentView=Readonly<{
 preset:string;unit:string;organization:string;period:string;
 standing:number;standingTier:string;responses:number;completed:number;
 scope:string;access:string;economy:string;
 chapterLabel:string;chapterDetail:string;
 chapterProgress:number;chapterGoal:number|null;chapterJustUnlocked:boolean;
}>;
export function dispatchDepartmentView(campaign:CampaignState):DispatchDepartmentView{
 const setup=effectiveDispatchSetup(campaign);
 const career=dispatchCareerProgress(campaign);
 const referenceId=career?'us-police-polo-2020':currentDispatchReference(campaign);
 const reference=factionReference(referenceId);
 const context=dispatchReferenceContext(referenceId);
 const department=campaign.dispatchDepartment??initialDispatchDepartment();
 const completed=campaign.history.length;
 const progressive=setup.timeMode==='progressive';
 const threshold=DISPATCH_TIMELINE_CHAPTERS[1].minimumOperations;
 const newChapter=progressive&&completed>=threshold;
 const chapterProgress=progressive?Math.min(completed,threshold):0;
 const org=context?.organizationId==='russian-omon'?
  'Russian OMON · unit family':'US tactical police · agency-neutral';
 const chapterLabel=career?career.chapter.label:progressive?
  newChapter?'2015 SWAT CHAPTER ACTIVE':'1995 SWAT CHAPTER':
  setup.timeMode==='fixed'?'FIXED REFERENCE PERIOD':'UNRESTRICTED PERIOD';
 const chapterDetail=career?career.chapter.roster+' roster positions · '+career.chapter.deployment+' field positions · permanent milestone authorizations':progressive?
  newChapter?'2015 kit is issued to future recruits. Existing operators keep their owned equipment.':
   'The 2015 authored chapter begins after '+threshold+
   ' completed responses. Existing equipment is retained.':
  setup.timeMode==='fixed'?
   'The chosen reference stays fixed; career development and purchases continue.':
   'Equipment selection is not tied to a progressing calendar.';
 return {
  preset:dispatchSetupDisplayLabel(setup),unit:career?'Verdigris Department · '+career.chapter.label:reference?.name??referenceId,
  organization:org,period:context?String(context.representativeYear):'REFERENCE',
  standing:department.standing,standingTier:campaign.dispatchAuthorizations?careerTrustLabel(campaign.dispatchAuthorizations,department.standing):dispatchStandingTier(department.standing),
  responses:department.responses,completed,
  scope:career?'DEPARTMENT CAREER CATALOG':setup.equipmentScope==='department'?'SELECTED REFERENCE':
   setup.equipmentScope==='dispatch'?'CURATED DISPATCH':'GLOBAL SUPPORTED CATALOG',
  access:setup.unlockMode==='all'?'ALL ELIGIBLE CHOICES':
   setup.unlockMode==='career'?'CAREER AUTHORIZATIONS':
   setup.unlockMode==='historical'?'CURATED REFERENCE ACCESS':'REFERENCE + CAREER',
  economy:setup.economy==='unlimited'?'NO-CHARGE PROCUREMENT':'NORMAL PROCUREMENT',
  chapterLabel,chapterDetail,chapterProgress:career?career.successful:chapterProgress,
  chapterGoal:career?career.next?.successful??null:progressive&&!newChapter?threshold:null,
  chapterJustUnlocked:career?career.chapter.successful>0&&career.chapter.successful===career.successful:progressive&&completed===threshold
 };
}
