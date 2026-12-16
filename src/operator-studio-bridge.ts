import {operationsForce} from './operations-campaign-profile.ts';
import type {StudioEntry} from './studio/navigation.ts';
/** Stage 10c: same-origin embedded Operator Studio bridge.
 * Campaign and Quick Play saves remain in the tactical application.
 */
import type {CampaignMode} from './breach-app-mode.ts';
import {validateStudioAppearanceEdits,applyStudioRosterEdits,
  applyStudioCampaignEdits} from './operator-studio-batch-save.ts';
import type {RosterState} from './breach-roster.ts';
import type {CampaignState} from './campaign-state.ts';
import {currentDispatchReference,effectiveDispatchSetup} from './dispatch-campaign-setup.ts';
import type {Session} from './breach-game.ts';
import {validateHistoricalLoadoutProposal}
 from './faction-reference-loadout-generator.ts';
import {applyHistoricalQuickPlayProposal,applyHistoricalCampaignProposal}
 from './faction-reference-loadout-apply.ts';

export type OperatorStudioBridgeHooks={
 getCampaign:()=>CampaignState|null;setCampaign:(value:CampaignState|null)=>void;
 getRoster:()=>RosterState;setRoster:(value:RosterState)=>void;
 getMode:()=>CampaignMode;getSelected:()=>string;
 getCampaignSlot?:()=>string;
 getSession:()=>Session;isReplaying:()=>boolean;
 saveRoster:()=>boolean;saveCampaign:()=>boolean;
 applyQuickRoster:()=>void;onQuickSaved:()=>void;onCampaignSaved:()=>void;
 onVisibilityChange?:()=>void;
};
/** Keep a warm Studio only on menu/home surfaces. During tactical use a
 * hidden iframe retains a second WebGL context and unnecessary GPU memory.
 * Zero delay still gives synchronous reopen a chance to cancel disposal.
 */
export function studioHiddenRetainMs(mode:CampaignMode):number{
 return mode==='menu'||mode==='home'?60_000:0;
}
export function createOperatorStudioBridge(config:OperatorStudioBridgeHooks){
/** Embedded Studio keeps the live mission mounted. The game remains the
 * sole authority for config.getCampaign()/Quick Play writes; the iframe edits a draft. */
let studioMode:'quick'|'campaign'='quick';
let studioSelected='rook';
let studioOverlay:HTMLDivElement|null=null;
let studioFrame:HTMLIFrameElement|null=null;
/** Keep one warm Studio context for short returns; release it after a bounded
 * hidden interval to avoid retaining two WebGL contexts indefinitely on iOS.
 * The iframe never owns tactical simulation or authoritative roster state. */
let studioReady=false,studioOpenEpoch=0,studioInitSentEpoch=-1;
// The menu has no site; editing cannot inherit the last mission's phase.
// A live Quick Play mission remains planning-only for appearance changes.
const canEditQuickAppearance=()=>!config.isReplaying()&&(
 config.getMode()==='menu'||
 (config.getMode()==='quick'&&config.getSession().phase==='planning'));
let studioReleaseTimer:ReturnType<typeof setTimeout>|null=null;
let unified:ReturnType<typeof import('./studio/contextual-host.ts').mountContextualStudio>|null=null;
let unifiedHost:HTMLDivElement|null=null,unifiedOpening=false,unifiedEpoch=0;
const unifiedEnabled=()=>new URLSearchParams(location.search).get('unifiedStudio')!=='0';
function sendStudioInit(force=false){
 if(!studioOverlay||studioOverlay.hidden||
    (!force&&studioInitSentEpoch===studioOpenEpoch))return;
 studioInitSentEpoch=studioOpenEpoch;
 if(!studioFrame?.contentWindow)return;
 const people=studioMode==='campaign'?
  config.getCampaign()?.operators.filter(o=>o.status!=='retired'&&o.status!=='lost')??[]:
  config.getRoster().members;
 studioFrame.contentWindow.postMessage({
  type:'fw-studio-init',mode:studioMode,selected:studioSelected,
  dispatchPilot:studioMode==='campaign'&&config.getCampaign()?.rules?.template==='dispatch'&&
   effectiveDispatchSetup(config.getCampaign()!).equipmentScope!=='global',
  dispatchReferenceId:studioMode==='campaign'&&config.getCampaign()?.rules?.template==='dispatch'?
   currentDispatchReference(config.getCampaign()!):undefined,
  members:people.map(p=>({
   id:p.id,callsign:p.callsign,appearanceSeed:p.appearanceSeed,
   loadout:p.loadout,wardrobe:p.wardrobe,
   weapon:p.weapon,weaponConfiguration:p.weaponConfiguration
  })),
  readonly:studioMode==='campaign'?!!config.getCampaign()?.activeContractId:
   !canEditQuickAppearance(),
  gearEditable:studioMode==='campaign'?!!config.getCampaign()&&
    !operationsForce(config.getCampaign())&&(config.getCampaign()?.rules?.template!=='dispatch'||
    effectiveDispatchSetup(config.getCampaign()!).equipmentScope==='global')&&
   !config.getCampaign()?.activeContractId:
   config.getMode()==='menu'&&!config.isReplaying()
 },location.origin);
}
function closeOperatorStudio(){
 unifiedEpoch++;unifiedOpening=false;
 if(unified){const mounted=unified;unified=null;mounted.dispose();config.onVisibilityChange?.();return;}
 unifiedHost?.remove();unifiedHost=null;
 if(!studioOverlay||studioOverlay.hidden){config.onVisibilityChange?.();return;}
 studioOverlay.hidden=true;config.onVisibilityChange?.();
 studioFrame?.contentWindow?.postMessage({type:'fw-studio-suspend'},location.origin);
 if(studioReleaseTimer!==null)clearTimeout(studioReleaseTimer);
 studioReleaseTimer=setTimeout(()=>{
  studioReleaseTimer=null;
  if(!studioOverlay?.hidden||!studioFrame)return;
  studioFrame.src='about:blank';
  studioReady=false;studioInitSentEpoch=-1;
 },studioHiddenRetainMs(config.getMode()));
}
function openLegacyOperatorStudio(id?:string,requestedMode?:'quick'|'campaign'){
 studioMode=requestedMode??(config.getMode()==='home'||config.getMode()==='mission'?
  'campaign':'quick');
 if(studioMode==='campaign'&&!config.getCampaign())return;
 if(!studioOverlay){
  studioOverlay=document.createElement('div');
  studioOverlay.id='operatorStudioOverlay';studioOverlay.hidden=true;
  studioFrame=document.createElement('iframe');
  studioFrame.title='Fieldwork Operator Studio';
  studioOverlay.append(studioFrame);document.body.append(studioOverlay);
  studioFrame.onload=()=>{
   if(studioOverlay&&!studioOverlay.hidden)sendStudioInit();
  };
 }
 studioSelected=id??(studioMode==='campaign'?config.getCampaign()?.operators[0]?.id:'rook')??'rook';
 if(studioReleaseTimer!==null){
  clearTimeout(studioReleaseTimer);studioReleaseTimer=null;
 }
 studioOpenEpoch++;
 studioOverlay.hidden=false;config.onVisibilityChange?.();
 const url=new URL('./operator-studio.html',location.href);
 url.searchParams.set('embedded','1');url.searchParams.set('mode',studioMode);
 url.searchParams.set('operator',studioSelected);
 // A hidden frame still owns the already compiled rig and GPU resources.
 // Send fresh authoritative roster/readonly state rather than navigate it.
 if(!studioFrame!.getAttribute('src')||
    studioFrame!.getAttribute('src')==='about:blank'){
  studioReady=false;
  studioFrame!.src=url.href;
 }else if(studioReady)sendStudioInit();
}
/** Accept only a currently eligible route; restore its own fallback on failure. */
function tryOpenUnified(id:string|undefined,mode:'quick'|'campaign',entry:StudioEntry,fallback:()=>void):boolean{
 if(!unifiedEnabled())return false;
 if(unified||unifiedOpening)return true;
 const eligible=()=>!config.isReplaying()&&(mode==='campaign'?config.getMode()==='home'&&!!config.getCampaign()&&!config.getCampaign()?.activeContractId:
  config.getMode()==='menu'||config.getMode()==='quick'&&config.getSession().phase==='planning');
 if(!eligible())return false;
 const selected=id??(mode==='campaign'?config.getCampaign()?.operators[0]?.id:config.getSelected())??'rook';
 const openingMode=config.getMode(),openingSlot=config.getCampaignSlot?.();
 const current=()=>eligible()&&config.getMode()===openingMode&&config.getCampaignSlot?.()===openingSlot;
 if(studioOverlay){studioOverlay.hidden=true;if(studioFrame)studioFrame.src='about:blank';studioReady=false;studioInitSentEpoch=-1;}
 if(studioReleaseTimer!==null){clearTimeout(studioReleaseTimer);studioReleaseTimer=null;}
 const epoch=++unifiedEpoch;unifiedOpening=true;config.onVisibilityChange?.();
 void import('./studio/contextual-host.ts').then(({mountContextualStudio})=>{
  if(epoch!==unifiedEpoch)return;
  if(!current()){unifiedOpening=false;config.onVisibilityChange?.();return;}
  const container=document.createElement('div');container.className='fw-contextual-studio-overlay';
  unifiedHost=container;document.body.append(container);
  const cleanup=()=>{container.remove();if(unifiedHost===container){unifiedHost=null;unified=null;unifiedOpening=false;config.onVisibilityChange?.();}};
  try{unified=mountContextualStudio(container,config,mode,selected,cleanup,entry);unifiedOpening=false;}
  catch{cleanup();if(current())fallback();}
 }).catch(()=>{if(epoch===unifiedEpoch){unifiedOpening=false;config.onVisibilityChange?.();if(current())fallback();}});
 return true;
}
function openOperatorStudio(id?:string,requestedMode?:'quick'|'campaign'){
 const mode=requestedMode??(config.getMode()==='home'||config.getMode()==='mission'?'campaign':'quick');
 if(!tryOpenUnified(id,mode,{workspace:'operators'},()=>openLegacyOperatorStudio(id,mode)))openLegacyOperatorStudio(id,mode);
}
document.getElementById('openOperatorStudio')?.addEventListener('click',()=>
 openOperatorStudio(config.getSelected(),'quick'));
window.addEventListener('message',event=>{
 if(!studioFrame?.contentWindow||event.source!==studioFrame.contentWindow||
    event.origin!==location.origin||!event.data||typeof event.data!=='object')return;
 const msg=event.data as {type?:string;id?:unknown;
  wardrobe?:unknown;entries?:unknown;proposal?:unknown};
 if(msg.type==='fw-studio-ready'){
  studioReady=true;sendStudioInit();return;
 }
 if(msg.type==='fw-studio-close'){closeOperatorStudio();return;}
 if(msg.type==='fw-studio-apply-historical'){
  // This is a separate, explicitly authorized equipment transaction.
  // Never route it through the appearance-only batch message.
  const operatorId=typeof msg.id==='string'?msg.id:'';
  const currentCampaign=config.getCampaign();
  let ok=false;
  if(studioMode==='quick'&&config.getMode()==='menu'&&
    !config.isReplaying()){
   const current=config.getRoster();
   const member=current.members.find(x=>x.id===operatorId);
   if(member){
    const proposal=validateHistoricalLoadoutProposal(msg.proposal,member.loadout);
    const next=proposal?applyHistoricalQuickPlayProposal(current,operatorId,proposal):null;
    if(next){
     config.setRoster(next);ok=config.saveRoster();
     if(ok)config.onQuickSaved();
     else config.setRoster(current);
    }
   }
  }else if(studioMode==='campaign'&&currentCampaign&&
   !currentCampaign.activeContractId){
   const member=currentCampaign.operators.find(x=>x.id===operatorId);
   if(member){
    const proposal=validateHistoricalLoadoutProposal(msg.proposal,member.loadout);
    const next=proposal?applyHistoricalCampaignProposal(currentCampaign,operatorId,proposal):null;
    if(next){
     config.setCampaign(next);ok=config.saveCampaign();
     if(ok)config.onCampaignSaved();
     else config.setCampaign(currentCampaign);
    }
   }
  }
  studioFrame.contentWindow.postMessage({
   type:'fw-studio-historical-applied',id:operatorId,ok
  },location.origin);
  if(ok){studioSelected=operatorId;sendStudioInit(true);}
  return;
 }
 const batch=msg.type==='fw-studio-commit-batch';
 if(!batch&&msg.type!=='fw-studio-commit')return;
 const edits=validateStudioAppearanceEdits(batch?msg.entries:
  [{id:msg.id,wardrobe:msg.wardrobe}]);
 let ok=false;
 const currentCampaign=config.getCampaign();
 if(edits&&studioMode==='quick'&&canEditQuickAppearance()){
  const next=applyStudioRosterEdits(config.getRoster(),edits);
  if(next){
   const previous=config.getRoster();config.setRoster(next);
   ok=config.saveRoster();
   if(!ok)config.setRoster(previous);
   else if(config.getMode()==='quick'){
    config.applyQuickRoster();config.onQuickSaved();}
  }
 }else if(edits&&studioMode==='campaign'&&currentCampaign&&!currentCampaign.activeContractId){
  const next=applyStudioCampaignEdits(currentCampaign,edits);
  if(next){
   const previous=currentCampaign;config.setCampaign(next);
   ok=config.saveCampaign();
   if(ok)config.onCampaignSaved();
   else config.setCampaign(previous);
  }
 }
 if(edits?.length)studioSelected=edits[0].id;
 if(batch){
  studioFrame.contentWindow.postMessage({
   type:'fw-studio-batch-saved',ids:edits?.map(e=>e.id)??[],ok
  },location.origin);
 }else{
  studioFrame.contentWindow.postMessage({
   type:'fw-studio-saved',id:msg.id,ok
  },location.origin);
 }
});

 return {open:openOperatorStudio,tryOpenUnified,close:closeOperatorStudio,
   get visible(){return unifiedOpening||!!unifiedHost||!!studioOverlay&&!studioOverlay.hidden;}};
}
