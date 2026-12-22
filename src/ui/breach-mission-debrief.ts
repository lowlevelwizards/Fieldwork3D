/** Mission debrief and progression presentation. The authoritative debrief
 * scoring and replay archive remain in their established gameplay modules.
 * This renderer owns only the after-action panel's DOM.
 */
import type {CampaignMode} from '../breach-app-mode.ts';
import {debrief,type Session} from '../breach-game.ts';
import {sessionIntelligenceReview} from '../briefing/briefing-after-action.ts';
import type {MissionRecorder} from '../breach-replay.ts';
import {SQUAD_IDENTIFICATION_COLORS,type CampaignState} from '../campaign-state.ts';
import type {DispatchIncidentContext} from '../dispatch-incident-context.ts';
import {buildAfterActionReport} from '../breach-after-action-report.ts';
import type {DebriefPortraitStatus} from '../breach-debrief-pose.ts';
import type {ReplayActorIdentity} from '../breach-replay-manifest.ts';
import type * as THREE from 'three';
import {renderAfterActionWorkspace} from './breach-after-action-controller.ts';
import {buildAfterActionInventoryCloseout}
 from '../breach-after-action-inventory.ts';
import {commandUnlockPurpose,latestCommandUnlocks} from './campaign/command-unlocks.ts';
import {uiButton as button,uiNode as node} from './dom-elements.ts';
import {renderStructuredMissionDetails} from './breach-after-action-mission-details.ts';
type DebriefUi={
 debriefIntelBlock:HTMLElement;debriefIntelText:HTMLElement;
 debriefTitle:HTMLElement;debriefGrade:HTMLElement;
 debriefSurvivors:HTMLElement;debriefAccuracy:HTMLElement;
 debriefObjective:HTMLElement;debriefStats:HTMLElement;
};
const rendered=new WeakMap<HTMLElement,{
 recorder:MissionRecorder;phase:Session['phase'];operationsLogged:number;
 receiptKey:string;campaignMode:string;incidentKey:string
}>();
export function renderMissionDebrief(input:{
 ui:DebriefUi;state:Session;brief:{name:string};
 recorder:MissionRecorder;campaign:CampaignState|null;
 campaignMode:CampaignMode;incident?:DispatchIncidentContext|null;
 operationsLogged:number;reviewCommandUnlock?:(id:string)=>void;
 captureAfterActionModels?:(identities:readonly ReplayActorIdentity[],statuses?:ReadonlyMap<string,DebriefPortraitStatus>)=>ReadonlyMap<string,THREE.Group>;
}):void{
 const {ui,state,brief,recorder,campaign,campaignMode,operationsLogged,incident}=input;
 const incidentKey=incident?incident.campaignId+':'+incident.contractId:'';
 const root=ui.debriefStats.closest<HTMLElement>('.debrief');
 if(root){
   const previous=rendered.get(root);
   const receiptKey=(campaign?.activeContractId?'active:':'settled:')+(campaign?.history.at(-1)?.id??'');
   if(previous&&previous.recorder===recorder&&previous.phase===state.phase&&
     previous.operationsLogged===operationsLogged&&
     previous.receiptKey===receiptKey&&previous.campaignMode===campaignMode&&
     previous.incidentKey===incidentKey)
     return;
   rendered.set(root,{recorder,phase:state.phase,operationsLogged,
     receiptKey,campaignMode,incidentKey});
 }

    ui.debriefIntelBlock.hidden=!state.operationDossier;
    ui.debriefIntelText.textContent=state.operationDossier?
      sessionIntelligenceReview(state):'';
    const stats=debrief(state);
    ui.debriefTitle.textContent=incident?
      'AFTER ACTION · '+incident.title:'DEBRIEF';
    // These values are from authoritative mission assessment, never
    // reconstructed from the (possibly incomplete) replay evidence.
    const outcome=root?.querySelector<HTMLElement>('#afterActionOutcome');
    if(outcome)outcome.textContent=state.phase==='won'?
      'MISSION COMPLETE':stats.operationOutcome.disposition==='withdrawn'?
      'SQUAD WITHDRAWN':'MISSION FAILED';
    const summary=root?.querySelector<HTMLElement>('#afterActionSummary');
    summary?.setAttribute('data-outcome',state.phase==='won'?'complete':'failed');
    const missionName=root?.querySelector<HTMLElement>('#afterActionMissionName');
    if(missionName)missionName.textContent=(incident?.title??brief.name).toUpperCase();
    const missionTime=root?.querySelector<HTMLElement>('#afterActionMissionTime');
    if(missionTime){
      const seconds=Math.max(0,Math.floor(stats.time));
      missionTime.textContent='TIME '+Math.floor(seconds/60)+':'+
        String(seconds%60).padStart(2,'0');
    }
    ui.debriefGrade.textContent=stats.grade+' · '+stats.score;
    ui.debriefSurvivors.textContent=stats.survived+' / '+stats.squad.length;
    ui.debriefAccuracy.textContent=stats.shots>0?stats.accuracy+'%':'—';
    ui.debriefObjective.textContent=stats.objective?
     'OBJECTIVE SECURED':'OBJECTIVE NOT COMPLETED';
    const note=root?.querySelector<HTMLElement>('#afterActionTakeaway');
    if(note){
      const wounded=stats.squad.filter(op=>op.survived&&op.injury>0).length;
      const heavy=stats.squad.filter(op=>op.survived&&op.injury>=2).length;
      const down=stats.squad.filter(op=>!op.survived).length;
      note.textContent=[
        stats.objective?'OBJECTIVE SECURED':'OBJECTIVE UNFINISHED',
        stats.survived+' / '+stats.squad.length+' MOBILE',
        wounded?String(wounded)+' WOUNDED'+(heavy?' · '+heavy+' HEAVY':''):
          'NO SURVIVOR WOUNDS',
        ...(down?[down+' INCAPACITATED']:[]),
        ...(stats.optionalIntel.total?
          [stats.optionalIntel.recovered+' / '+stats.optionalIntel.total+' INTEL RECOVERED']:[])
      ].join(' · ');
    }
    if(note){
      if(note.nextElementSibling?.classList.contains('fw-debrief-unlocked'))note.nextElementSibling.remove();
      const rewards=campaignMode==='mission'&&campaign&&!campaign.activeContractId?latestCommandUnlocks(campaign):[];
      if(rewards.length){
       const panel=node('div','fw-debrief-unlocked');
       for(const reward of rewards){
        panel.append(node('strong','','Unlocked: '+reward.label),node('p','',commandUnlockPurpose(reward)));
        if(input.reviewCommandUnlock)panel.append(button('Review '+reward.label+' in HQ',()=>input.reviewCommandUnlock?.(reward.id)));
       }
       note.after(panel);
      }
    }
    // Keep the historical binding for older tools but retire the enormous
    // text dump; the user-visible report is now structured and interactive.
    ui.debriefStats.textContent=
      'GRADE '+stats.grade+' · SCORE '+stats.score+
      ' · TIME '+stats.time+'s · '+stats.survived+
      ' SURVIVORS · '+stats.shots+' SHOTS'+
      (stats.optionalIntel.total?' · INTEL '+stats.optionalIntel.recovered+
       '/'+stats.optionalIntel.total:'');
    const structured=root?.querySelector<HTMLElement>(
      '#afterActionMissionDetails');
    if(structured)structured.replaceChildren(renderStructuredMissionDetails({
      name:incident?.title??brief.name,stats,recorder,campaign,campaignMode,
      incident,operationsLogged,phase:state.phase
    }));
    const report=root?buildAfterActionReport(recorder):undefined;
    if(root)renderAfterActionWorkspace(root,recorder,{
      report,
      showIntel:!!state.operationDossier,
      operatorColors:new Map((campaign?.operators??[]).map((op,index)=>[
        op.id,op.squadColor??SQUAD_IDENTIFICATION_COLORS[
          index%SQUAD_IDENTIFICATION_COLORS.length]
      ])),
      modelSnapshots:input.captureAfterActionModels?.(
        recorder.manifest?.actors??[],new Map((report?.operators??[]).map(op=>[op.id,op.portraitCondition??op.status]))),
      inventory:buildAfterActionInventoryCloseout({
       session:state,recorder,
       mode:campaignMode==='mission'?'mission':
        campaignMode==='quick'?'quick':'other',
       campaign
      })
    });
}
