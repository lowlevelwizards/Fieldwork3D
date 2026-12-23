import {orderPlanningMap} from './ui/campaign/cases-summary.ts';
import {mapSizeLabel} from './map-size.ts';
import {operationalLinkReason,operationalLinkLabel,continuationReceiptLabel} from './operations-continuity.ts';
import {careerPersonnelName} from './campaign-personnel-archive.ts';
import {commandReceiptLabel,commandFundingRange} from './career-command-policy.ts';
import {quoteIncidentFunding,incidentFundingLabel,projectedCareerFunding} from './dispatch-career-economy.ts';
import type {CatalogViewState} from './ui/campaign/visual-catalog.ts';
import {createCareerSupply} from './ui/campaign/supply.ts';
import {createCampaignWorkspaceRegistry,recordCampaignMeasure,campaignPerfEnabled,type CampaignWorkspaceId} from './ui/campaign/workspace-lifecycle.ts';
import {campaignNavIcon} from './ui/campaign/section-switcher.ts';
import {committedCampaignOrder} from './ui/campaign/committed-order.ts';
import {createCareerWorkspace} from './ui/campaign/career.ts';
import {openOperationReport,createOrganizationRecords,type OperationRecordState} from './ui/campaign/career-records.ts';
import {createCaseIntelligence} from './ui/campaign/case-intelligence.ts';
import {assignmentHistoricalReports} from './campaign-intelligence.ts';
import {createCareerCases} from './ui/campaign/cases.ts';
import {createCareerTeam} from './ui/campaign/team.ts';
import {createCareerHeadquarters,createOperationsHeadquarters,type HeadquartersActions} from './ui/campaign/headquarters.ts';
import {createDutyCalendar,createOperationReturn} from './ui/campaign/headquarters-details.ts';
import {CAREER_CASE_BANDS} from './dispatch-career-case-band.ts';
import {secondaryRoundTotal} from './secondary-equipment.ts';
import {calendarProjection,responseScheduleLabel,responseWindowView,responsePriority,responseTiming,responseIsDeferred,responseIsActionable,responseIsQueued,canReopenResponse} from './dispatch-response-calendar.ts';
import {campaignDutyPolicy,personnelReadiness,canDeployPersonnel,readinessLabel,followUpAvailable,rosterCapacity,campaignDeploymentCapacity} from './campaign-personnel-readiness.ts';
import {gearOfferings} from './campaign-gear-economy.ts';
import {recommendedDeploymentStrength,deploymentFlashReservation} from './campaign-deployment-readiness.ts';
import {memberCarriedPayload} from './equipment-carried-burden.ts';
import {quoteCampaignKitApplication} from './campaign-state.ts';
import {carriedEquipmentSummary} from './equipment-carried-burden.ts';
import {quoteCampaignSupplyPurchase} from './campaign-state.ts';
import type {SupplyOfferKey} from './equipment-supply-offers.ts';
import {createEquipmentReadinessPanel} from './ui/equipment-readiness-panel.ts';
import {equipmentReadiness} from './equipment-readiness.ts';
import {rearCarrierMount} from './operator-equipment-assembly.ts';
import {resolvedWardrobe} from './operator-wardrobe-data.ts';
import {quoteUnifiedPreparation} from './equipment-unified-preparation.ts';
import {uiNode as node,uiButton as button} from './ui/dom-elements.ts';
/** Campaign screens. Render only on navigation and state changes, never per frame. */
import {SQUAD_IDENTIFICATION_COLORS,type CampaignState,type CampaignOperator,type Contract}
 from './campaign-state.ts';
import {isOperationsCareer,operationsForce,OPERATIONS_FORCES} from './operations-campaign-profile.ts';
import type {CampaignSlot} from './campaign-save-slots.ts';
import type {CampaignCreationDraft} from './campaign-creation.ts';
import {effectiveCampaignRules} from './campaign-rules.ts';
import {isDispatchPilot,mayChooseCampaignContent}
 from './dispatch-campaign-eligibility.ts';
import {campaignIncidentView} from './dispatch-incident-view.ts';
import {publicNarrativeFacts} from './briefing/dispatch-narrative.ts';
import {operationsMissionBrief} from './briefing/operations-mission-brief.ts';
import {dispatchCaseDossier} from './dispatch-case-dossier.ts';
import {graphLocationLabel,graphSourceNarrative} from './dispatch-campaign-graph.ts';
import {focusCampaignDetail} from './ui/campaign/focused-detail.ts';
import {createCampaignPortraits} from './ui/campaign/operator-portraits.ts';
import {createCampaignQuickKit,campaignQuickWeaponLabel,type QuickKitFocus} from './ui/campaign/quick-kit.ts';
import {dispatchCaseCloseout} from './dispatch-case-closeout.ts';
import {historicalDispatchIncident} from './dispatch-incident-context.ts';
import {initialDispatchDepartment,dispatchStandingTier}
 from './dispatch-department.ts';
import {renderCampaignCreator} from './ui/campaign-creator.ts';
import {renderDispatchCampaignCreator} from './ui/dispatch-campaign-creator.ts';
import {effectiveDispatchSetup,currentDispatchReference,
 type DispatchCampaignDraft} from './dispatch-campaign-setup.ts';
import {factionReference} from './faction-reference-catalog.ts';
import {dispatchDepartmentView} from './dispatch-department-view.ts';
import {catalogWeaponOfferings,catalogWeaponIssueOptions,ownedCatalogWeaponName}
 from './campaign-weapon-procurement.ts';
import {SKILL_NAMES,campaignRecruitCost,campaignRecruitBlock,campaignRecruitCandidate,
 armorRepairCost,weaponServiceCost,campaignKitWeaponAvailable,campaignCatalogPresetIssueChoices}
 from './campaign-state.ts';
import {initialArmorIntegrity} from './equipment-armor.ts';
import {equipmentGameplaySummary,equipmentRoleHint} from './equipment-gameplay-role.ts';
import {sharedService} from './campaign-history.ts';
import {personnelProfile,personnelCompetencies,personnelStatus,personnelMedicalCompetency} from './campaign-personnel.ts';
import {LOADOUT_SLOTS,itemsForSlot,itemDefinition} from './equipment-catalog.ts';
import {totalEquipmentMass,hasIssuedPrimary,
 type LoadoutSlot} from './equipment-loadouts.ts';
import type {EquipmentPreviewFocus,EquipmentThumbnailTarget} from './equipment-preview.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {carryCapacityReport} from './equipment-carry-placement.ts';
import {WeaponWorkbenchPreview,type WeaponWorkbenchViewState}
 from './equipment-weapon-workbench.ts';
import type {WorkbenchSocket} from './equipment-weapon-workbench-layout.ts';
import {WEAPON_ATTACHMENT_SLOTS,WEAPON_ATTACHMENTS,resolveWeaponAssembly,initialWeaponConfiguration,readWeaponConfiguration,
 weaponAttachmentAllowed,type WeaponAttachmentSlot} from './equipment-weapon-assemblies.ts';
import {FAMILY_PART_SLOTS,FAMILY_PARTS,
 compatibleFamilyPart,matchingFamilyPreset,proposeFamilyPartChange,type FamilyPartSlot}
 from './equipment-weapon-families.ts';
import {campaignAttachmentPrice} from './equipment-weapon-inventory.ts';
import {stageMagazines,magazinePlacementSummary,magazineSpace,
 type MagazineLocation} from './equipment-magazine-placement.ts';
import {kitMedicalSupplies,medicalSupplyCount} from './equipment-medical-supplies.ts';
import {promptFieldworkText,confirmFieldworkAction,showFieldworkNotice}
 from './ui/fieldwork-controls.ts';
import {createWeaponPresetBrowser} from './ui/weapon-preset-browser.ts';
import {createCampaignGearPicker} from './ui/campaign-gear-picker.ts';
import {createEquipmentWorkspace} from './ui/equipment-workspace.ts';
import {fieldworkSelect} from './ui/fieldwork-select.ts';
import './ui/campaign-outfitter-gallery.css';
import {attachCarryGearChangePreview} from './ui/carry-gear-change-controls.ts';
import {CarryKitUndoHistory,captureCarryUndo,type CarryUndoSnapshot} from './equipment-carry-undo.ts';
import {quoteCarryGearChange} from './equipment-carry-gear-change.ts';
import {quoteOneMagazineMove} from './equipment-magazine-transfer.ts';
import {quoteCarryLayoutCopy} from './equipment-carry-layout-copy.ts';
import type {CarryGearSlot} from './equipment-carry-gear-change.ts';
import {createFieldGadgetEditor} from './ui/field-gadget-editor.ts';
import {createLoadoutSquadRail} from './ui/loadout-squad-rail.ts';
import {FIELD_ITEMS,fieldQuantity,initialFieldInventory,type FieldInventory} from './equipment-field-inventory.ts';
import {quoteCampaignSquadRefill,quoteCampaignOperatorRefill}
 from './equipment-campaign-squad-refill.ts';
import {FieldInventoryUndoHistory} from './equipment-field-undo.ts';
import {recoveredEvidenceSummary} from './breach-optional-intel.ts';
import {campaignIntelBalance,contractObjectiveIntel,contractThreatIntel,campaignSquadPresent} from './campaign-state.ts';
import {operatorLightFitted} from './equipment-weapon-light-operations.ts';
import {nvgMounted} from './equipment-night-vision.ts';
import {operationEnvironmentLabel} from './equipment-operation-environment.ts';
import {contractEnvironment} from './campaign-assignment-policy.ts';
import {campaignEnemyContext} from './campaign-rules.ts';
import {projectOperationsSummary} from './ui/campaign/operations-summary.ts';
import {projectDispatchDuty} from './ui/campaign/dispatch-duty.ts';
import {projectCareerReturn} from './ui/campaign/career-return-summary.ts';
import './campaign-style.css';
import './ui/campaign-uxr-workspaces.css';
import {buildQuickLoadoutGroups,loadoutGroupForSlot,QUICK_LOADOUT_GROUPS,
 type QuickLoadoutGroup} from './ui/quick-loadout-groups.ts';
const utilityRefillText=(q:{secondary?:{wanted:number;issued:number};utilities?:Partial<Record<'smoke'|'frag'|'door-charge'|'chem-light',{wanted:number;issued:number}>>})=>['smoke','frag','door-charge','chem-light'].map(item=>{const n=q.utilities?.[item as 'smoke'|'frag'|'door-charge'|'chem-light'];return n?.wanted?' · '+n.issued+' / '+n.wanted+' '+item.toUpperCase():'';}).join('')+(q.secondary?.wanted?' · '+q.secondary.issued+' / '+q.secondary.wanted+' SIDEARM RDS':'');
import {OPENING_READINESS,openingReadinessLabel,recommendedOpeningReadiness,compatibleOpeningReadiness,type OpeningReadinessSelection,type OpeningReadiness} from './deployment-weapon-readiness.ts';

export type CampaignHandlers={
 carryMode?:'unified';
 newCampaign:()=>void;continueCampaign:()=>void;quickPlay:()=>void;training:()=>void;
 newSandbox:()=>void;continueSandbox:()=>void;
 newDispatch:()=>void;continueDispatch:()=>void;
 newOperations?:()=>void;continueOperations?:()=>void;exportOperations?:()=>void;
 createSandbox:(draft:CampaignCreationDraft)=>Promise<boolean|null>;
 createDispatch:(draft:DispatchCampaignDraft)=>Promise<boolean|null>;
 exportDispatch:()=>void;
 exportSandbox:()=>void;showMenu:()=>void;
 openReplayLibrary:()=>void;openMenuStudio:()=>void;
 openCampaignReplay?:(id:string)=>void;
 chooseContract:(id:string,openingReadiness?:OpeningReadinessSelection)=>void;resumeContract:()=>void;
 reconContract:(id:string)=>void;
 researchThreat?:(id:string)=>void;
 buyAmmo:()=>void;buyMedical:()=>void;buyFlash:()=>void;
 buyWedges:()=>void;buyCuffs:()=>void;buySmoke?:()=>void;buyFrag?:()=>void;buyCharge?:()=>void;buyMarker?:()=>void;
 resupply:(id:string)=>void;resupplyMedical:(id:string)=>void;
 resupplySquad:()=>void;resupplyField:(id:string)=>void;
 treat:(id:string)=>void;standDown?:()=>void;recoveryBreak?:()=>void;
 deferResponse?:(id:string)=>void;recallResponse?:(id:string)=>void;transferResponse?:(id:string)=>void;reopenResponse?:(id:string)=>void;
 recruit:(choice?:number)=>void;recruitAndAssign?:(choice?:number)=>void;assignSlot:(slot:number,id:string)=>void;removeDeploymentMember?:(id:string)=>void;
 enableGearEconomy?:()=>void;buyGearStock?:(id:string)=>void;
 buyCatalogWeapon:(presetId:string)=>void;
 requestRequisition?:(kind:'weapon'|'gear',id:string)=>void;
 cancelRequisition?:(id:number)=>void;
 declineContinuation?:(id:string)=>void;
 serviceSquad?:()=>void;
 equipCatalogWeapon:(id:string,serialId:string)=>void;
 purchaseEquipCatalogWeapon?:(id:string,presetId:string)=>void;
 serviceShield?:(id:string)=>void;
 equipShield?:(id:string,model:import('./equipment-shields.ts').ShieldModel|null)=>void;
 equipNightVision?:(id:string,model:import('./equipment-loadouts.ts').NightVisionModel|null)=>void;
 equipSecondary?:(id:string,model:import('./weapons/geometry/glock-family-silhouettes.ts').GlockAppearanceId|null)=>void;
 equipSecondaryRecipe?:(id:string,recipe:import('./arsenal/glock-saved-builds.ts').GlockRecipe)=>void;
 setPrimaryRounds?:(id:string,total:number)=>void;
 setSecondaryRounds?:(id:string,total:number)=>void;
 setMedicalQuantities?:(id:string,desired:import('./equipment-medical-supplies.ts').FieldMedicalSupplies)=>void;
 equipGear:(id:string,slot:LoadoutSlot,itemId:string)=>void;
 equipCarryGear:(id:string,slot:CarryGearSlot,itemId:string)=>void;
 undoCarryGear:(id:string,expected:CarryUndoSnapshot,before:CarryUndoSnapshot)=>void;
 equipFieldInventory:(id:string,inventory:FieldInventory)=>void;
 copyFieldInventory:(sourceId:string,targetId:string)=>void;
 copyCarryLayout:(sourceId:string,targetId:string)=>void;
 setWardrobe:(id:string,look:WardrobeOptions)=>void;
 openStudio:(id:string)=>void;
 tryStudioEquipment?:(id:string,fallback:()=>void)=>boolean;
 openArsenal:(id:string)=>void;
 equipAttachment:(id:string,slot:WeaponAttachmentSlot,partId:string,acquire:boolean)=>void;
 equipWeaponPreset:(id:string,presetId:string)=>void;
 equipWeaponFamilyPart:(id:string,slot:FamilyPartSlot,partId:string)=>void;
 moveMagazine:(id:string,magazineId:string,location:MagazineLocation)=>void;
 repairArmor:(id:string)=>void;serviceWeapon:(id:string)=>void;
 saveKitPreset:(id:string,name:string)=>void;
 applyRoleRecipe?:(id:string,role:import('./equipment-role-recipes.ts').EquipmentRoleRecipe)=>void;
 applyKitPreset:(id:string,presetId:string)=>void;
 deleteKitPreset:(presetId:string)=>void;
 renameOperator:(id:string,callsign:string)=>void;
 setOperatorColor:(id:string,color:string)=>void;
 cycleAppearance:(id:string)=>void;
 exportSave:()=>void;importSave:(raw:string,slot:CampaignSlot)=>void;retire:(id:string)=>void;
};
export class CampaignScreen{
 readonly root=node('section','campaign-screen');
 private readonly handlers:CampaignHandlers;
 private currentSlot:CampaignSlot='legacy';
 /** One-shot presentation intent, never persisted and never used on resume/import. */
 private introduceNewDispatch=false;
 private lastEntry={legacy:false,sandbox:false,dispatch:false,active:'legacy' as CampaignSlot,saves:{} as Partial<Record<CampaignSlot,CampaignState|null>>};
 private armoryOperatorId:string|null=null;
 private homeTab:CampaignWorkspaceId='overview';
 private homeNavigate:((tab:CampaignWorkspaceId)=>void)|null=null;
 private selectedSquadOperatorId:string|null=null;
 private selectedCaseId:string|null=null;
 private readonly workspaceScroll=new Map<string,{root:number;grid:number}>();
 private readonly operatorSections=new Map<string,string>();
 private readonly portraits=createCampaignPortraits();
 private displayedCampaignId:string|null=null;
 private selectedSupplyIndex=0;
 private selectedProcurementPreset='';
 private readonly armoryCatalogState:CatalogViewState={filter:'available',query:'',category:'all',page:0,selected:''};
 private careerWorkspace='records';
 private selectedRecordId:string|null=null;
 private readonly operationRecordState:OperationRecordState={selected:null,filter:'all',query:'',page:0};
 private lastPresentedReturn:string|null=null;
 /** Keeps the selected case available while preparing squad or supplies. */
 private preparationContractId:string|null=null;
 private preparationCampaignId:string|null=null;
 private preparationKitOperatorId:string|null=null;
 private preparationKitFocus:QuickKitFocus|undefined;
 private preparationReturnLabel='RETURN TO CONTRACTS';
 private briefingDraft:{campaignId:string;contractId:string;opening:OpeningReadinessSelection;scroll:number;postureOpen:boolean;intelOpen:boolean}|null=null;
 private refreshBriefing:{campaignId:string;contractId:string;returnLabel:string}|null=null;
 private closeCareerBriefing:(()=>void)|null=null;
 private readonly equipmentWorkspace=createEquipmentWorkspace();
 private get preview(){return this.equipmentWorkspace.preview;}
 private workbench:WeaponWorkbenchPreview|null=null;
 private weaponView=false;
 /** Temporary UI preference only; no Campaign save mutation. */
 private readonly expandedClassicWeaponControls=new Set<string>();
 /** UI-only disclosure preference, retained when supplies or treatment refreshes home. */
 private readonly expandedOperatorCare=new Set<string>();
 /** Preserve which operator rows are expanded across in-place campaign actions. */
 private readonly expandedOperatorTools=new Set<string>();
 private selectedMount:WeaponAttachmentSlot='optic';
 private selectedWorkbenchSocket:WorkbenchSocket|null=null;
 private lastArmoryRenderedId:string|null=null;
 private activeKitGroup:QuickLoadoutGroup='weapon';
 /** Presentation-only armory workspace; no changes to authoritative kit. */
 private activeKitWorkspace:'equipment'|'physical'|'readiness'='equipment';
 private preparingCarry=false;
 private activeBenchSlot:LoadoutSlot='primary';
 private previewDocked=false;
 private showKitPresets=false;
 private readonly fieldUndo=new FieldInventoryUndoHistory();
 private readonly carryUndo=new CarryKitUndoHistory();
 /** Focus after authorized one-piece placement, never persisted. */
 private pendingKitFocusLabel:string|null=null;
 /** Snapshot of successfully rendered Campaign equipment; never a pending draft. */
 private lastRenderedKit:{
  operatorId:string;slots:Record<LoadoutSlot,string>;weapon:string;
  mass:number;mobility:number
 }|null=null;
 private readonly operatorViewAngles=new Map<string,number>();
 private inspectionWeaponVisible=true;
 /** Keep orbit/zoom only across small cosmetic swaps; refit a new core. */
 private readonly weaponWorkbenchViews=new Map<string,{
  core:string;view:WeaponWorkbenchViewState
 }>();
 private workbenchCore:string|null=null;
 private workbenchVisualKey:string|null=null;
 private disposeGallery(){
  this.equipmentWorkspace.beginRender();
  this.portraits.cancel();
 }
 private disposePreview(){
  if(this.preview&&this.lastArmoryRenderedId)
   this.operatorViewAngles.set(this.lastArmoryRenderedId,this.preview.getAzimuth());
  this.equipmentWorkspace.releasePreview();
  if(this.workbench&&this.lastArmoryRenderedId&&this.workbenchCore){
   const view=this.workbench.getViewState();
   if(view)this.weaponWorkbenchViews.set(this.lastArmoryRenderedId,{
    core:this.workbenchCore,view
   });
  }
  this.workbench?.dispose();this.workbench=null;
  this.workbenchCore=null;this.workbenchVisualKey=null;}
 constructor(handlers:CampaignHandlers){
  this.handlers=handlers;
  this.root.setAttribute('aria-label','Fieldwork campaign');
  this.root.hidden=true;
  document.body.append(this.root);
 }
 hide(){this.disposeGallery();this.closeCareerBriefing?.();this.disposePreview();this.root.hidden=true;this.armoryOperatorId=null;}
 entry(hasSave:boolean,sandboxHasSave=false,active:CampaignSlot='legacy',dispatchHasSave=false,
  initialPane:'main'|'new'='main',
  savedCampaigns:Partial<Record<CampaignSlot,CampaignState|null>>={}){
  this.lastEntry={legacy:hasSave,sandbox:sandboxHasSave,dispatch:dispatchHasSave,active,saves:savedCampaigns};
  this.armoryOperatorId=null;this.homeNavigate=null;this.disposeGallery();this.disposePreview();
  this.root.hidden=false;this.root.replaceChildren();
  const slots:[
   CampaignSlot,string,boolean,()=>void
  ][]=[
   ['legacy','CLASSIC CAMPAIGN',hasSave,this.handlers.continueCampaign],
   ['sandbox','CLASSIC SANDBOX',sandboxHasSave,this.handlers.continueSandbox],
   ['dispatch','DISPATCH CAMPAIGN',dispatchHasSave,this.handlers.continueDispatch],
   ['operations','OPERATIONS CAMPAIGN',!!savedCampaigns.operations,()=>this.handlers.continueOperations?.()]
  ];
  const available=slots.filter(([, ,saved])=>saved);
  // Favor the actual active slot, not the historically first (legacy) handler.
  const selected=available.find(([slot])=>slot===active)??available[0];
  const selectedCampaign=selected?savedCampaigns[selected[0]]:null;
  const main=node('main','campaign-shell campaign-landing');
  main.setAttribute('aria-label','Fieldwork main menu');
  const subpage=node('section','campaign-shell campaign-landing campaign-landing-subpage');
  subpage.setAttribute('aria-label','Menu details');
  subpage.hidden=true;
  // Escape reverses local menu navigation without leaving the current game.
  subpage.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   const back=subpage.querySelector<HTMLButtonElement>('.campaign-landing-back');
   if(!back)return;
   event.preventDefault();back.click();
  });
  const showSubpage=(title:string,lead:string,trigger:HTMLElement,
   populate:(target:HTMLElement)=>void)=>{
   const back=button('BACK',()=>{subpage.hidden=true;main.hidden=false;
    trigger.focus({preventScroll:true});},'campaign-landing-back');
   const head=node('header','campaign-landing-subhead');
   head.append(back,node('h2','',title),node('p','',lead));
   const content=node('div','campaign-landing-subcontent');
   populate(content);
   subpage.replaceChildren(head,content);
   main.hidden=true;subpage.hidden=false;
   back.focus({preventScroll:true});
  };
  const option=(title:string,detail:string,action:()=>void)=>{
   const item=button('',action,'campaign-landing-option');
   item.append(node('strong','',title),node('span','',detail));
   item.setAttribute('aria-label',title+' — '+detail);
   return item;
  };
  const openNew=(trigger:HTMLElement)=>showSubpage('NEW CAMPAIGN',
   'Choose a setting, then configure the experience.',trigger,target=>{
    target.append(
     option('DISPATCH','Lead a tactical response unit and build its service history',
      this.handlers.newDispatch),
     ...(this.handlers.newOperations?[option('OPERATIONS','Lead a persistent military detachment through connected assignments',()=>this.handlers.newOperations?.())]:[]),
     option('CLASSIC CAMPAIGN','Original persistent Field Operations',
      this.handlers.newCampaign),
     option('CLASSIC SANDBOX','Original campaign with configurable mission rules',
      this.handlers.newSandbox));
   });
  const openSwitch=(trigger:HTMLElement)=>showSubpage('SWITCH CAMPAIGN',
   'Choose an existing local campaign. Nothing will be overwritten.',trigger,target=>{
    for(const [slot,label,saved,action] of slots){
     if(!saved)continue;
     target.append(option(label+(slot===active?' · ACTIVE':''),
      'Continue this saved campaign',action));
    }
   });
  const openTools=(trigger:HTMLElement)=>showSubpage('MORE',
   'Save management and development utilities.',trigger,target=>{
    const saves=node('details','campaign-landing-saves');
    saves.append(node('summary','','DATA & SAVES'));
    saves.append(node('p','campaign-note',
     'Import to a specific campaign slot. Existing saves are protected by confirmation.'));
    for(const [slot,label] of [
     ['legacy','CLASSIC CAMPAIGN'],['sandbox','CLASSIC SANDBOX'],
     ['dispatch','DISPATCH CAMPAIGN'],['operations','OPERATIONS CAMPAIGN']
    ] as const){
     saves.append(node('p','campaign-note','IMPORT TO '+label));
     saves.append(this.importPicker(slot));
     if(slot==='operations'&&savedCampaigns.operations&&this.handlers.exportOperations)saves.append(button('EXPORT OPERATIONS',this.handlers.exportOperations));
    }
    const labs=node('details','campaign-landing-labs');
    labs.append(node('summary','','DEVELOPER LABS'));
    const links=node('div','campaign-landing-lab-links');
    for(const [name,href] of [
     ['OPERATOR LAB','./operator-lab.html'],
     ['MAP LAB','./map-lab.html'],
     ['ENEMY AI LAB','./enemy-ai-lab.html'],
     ['EFFECTS LAB','./breach-visual-lab.html'],
     ['ASSET LAB','./asset-lab.html'],
     ['VEHICLE LAB','./vehicle-lab.html'],
     ['STREET LAB','./street-lab.html'],
     ['BRIEFING LAB','./briefing-lab.html'],
     ['POSE WORKBENCH','./pose-workbench.html']
    ]){
     const link=node('a','',name);link.href=href;links.append(link);
    }
    labs.append(links);target.append(saves,labs);
   });
  const hero=node('header','campaign-landing-hero');
  const plan=node('div','campaign-landing-plan');
  plan.setAttribute('aria-hidden','true');
  // Quiet architectural texture, not a pretend tactical route or mission intel.
  plan.innerHTML=[
   '<svg viewBox="0 0 540 340" xmlns="http://www.w3.org/2000/svg" fill="none">',
   '<defs><pattern id="fw-landing-grid" width="24" height="24" patternUnits="userSpaceOnUse">',
   '<path d="M24 0H0V24" stroke="#8aa69a" stroke-opacity=".1" stroke-width=".7"/></pattern></defs>',
   '<rect width="540" height="340" fill="url(#fw-landing-grid)"/>',
   '<g transform="translate(83 24) rotate(-7 196 145)" stroke-linecap="square">',
   '<path d="M58 28H384V265H58Z" fill="#879c87" fill-opacity=".045" stroke="#718b7c" stroke-width="6"/>',
   '<path d="M190 28V113M190 154V265M58 137H120M160 137H315M355 137H384M287 28V89M287 119V137M286 137V213M286 246V265" stroke="#809d8d" stroke-width="4"/>',
   '<path d="M58 80H126V137M190 210H286M286 81H384" stroke="#607d72" stroke-width="3"/>',
   '<path d="M58 176V214M58 231V265M348 265H376" stroke="#b1bdac" stroke-width="5"/>',
   '<path d="M190 112A42 42 0 0 1 232 154M315 137A40 40 0 0 1 355 177" stroke="#9cad91" stroke-opacity=".5" stroke-width="1.5"/>',
   '</g></svg>'
  ].join('');
  const copy=node('div','campaign-landing-copy');
  copy.append(node('h1','','FIELDWORK'),
   node('div','campaign-landing-subtitle','FIELD OPERATIONS'),
   node('p','campaign-landing-intro',
    'Plan your approach. Adapt to contact. Make every decision count.'));
  const more=button('MORE',()=>openTools(more),'campaign-landing-more');
  hero.append(plan,copy,more);
  const actions=node('nav','campaign-landing-actions');
  actions.setAttribute('aria-label','Play Fieldwork');
  const resume=node('div','campaign-landing-resume');
  let creationLauncher:HTMLButtonElement|null=null;
  const primary=button('',selected?selected[3]:()=>openNew(primary),
   'campaign-landing-card campaign-landing-primary');
  primary.append(node('span','campaign-landing-eyebrow',
   selected?'ACTIVE CAMPAIGN · '+selected[1]:'BEGIN FIELD OPERATIONS'),
   node('strong','',selected?'CONTINUE':'NEW CAMPAIGN'),
   node('span','campaign-landing-card-detail',
    selectedCampaign?'Day '+selectedCampaign.day+' · '+selectedCampaign.funds+' CR':
    selected?'Open your Operations Room':'Choose a campaign experience'));
  if(selectedCampaign){
   const recovering=selectedCampaign.operators.filter(o=>
    selectedCampaign.squadIds.includes(o.id)&&o.recoveryDays>0).length;
   if(selectedCampaign.activeContractId)
    primary.append(node('span','campaign-landing-status',
     'Deployment in progress'));
   else if(recovering)
    primary.append(node('span','campaign-landing-status is-warning',
     recovering+' assigned operator'+(recovering===1?'':'s')+' recovering'));
  }
  primary.setAttribute('aria-label',selected?
   'Continue '+selected[1]:'Create a new campaign');
  resume.append(primary);
  if(!selected)creationLauncher=primary;
  if(available.length>1){
   const switchButton=button('SWITCH',()=>openSwitch(switchButton),
    'campaign-landing-switch');
   switchButton.setAttribute('aria-label','Switch saved campaign');
   resume.append(switchButton);
  }
  const choices=node('div','campaign-landing-choices');
  if(selected){
   const create=option('NEW CAMPAIGN','Choose an experience',()=>openNew(create));
   create.classList.add('campaign-landing-card','campaign-landing-quick');
   creationLauncher=create;choices.append(create);
  }
  const quick=option('QUICK PLAY','Create a standalone operation',this.handlers.quickPlay);
  // Preserve the canonical control name for screen readers and browser tools.
  // Its visible subtitle still explains the action in the layout.
  quick.setAttribute('aria-label','QUICK PLAY');
  quick.classList.add('campaign-landing-card','campaign-landing-quick');
  choices.append(quick);
  const training=option('TRAINING','Killhouse · Range · Tactical trials',
   this.handlers.training);
  training.classList.add('campaign-landing-training');
  actions.append(resume,choices,training);
  const utility=node('nav','campaign-landing-utility');
  utility.setAttribute('aria-label','Creative tools and replays');
  const arsenal=node('a','campaign-landing-link','ARSENAL');
  arsenal.href='./arsenal.html';
  utility.append(arsenal,
   button('OPERATOR STUDIO',this.handlers.openMenuStudio,'campaign-landing-link'),
   button('REPLAYS',this.handlers.openReplayLibrary,'campaign-landing-link'));
  main.append(hero,actions,utility);
  this.root.append(main,subpage);
  if(initialPane==='new'&&creationLauncher)openNew(creationLauncher);
 }
 dispatchCreator(){
  this.disposePreview();this.armoryOperatorId=null;
  this.root.hidden=false;
  renderDispatchCampaignCreator(this.root,{
   hasDispatch:this.lastEntry.dispatch,
   onCancel:()=>this.entry(this.lastEntry.legacy,this.lastEntry.sandbox,
    this.lastEntry.active,this.lastEntry.dispatch,'new',this.lastEntry.saves),
   onExport:this.handlers.exportDispatch,
   onCreate:async draft=>{
    this.introduceNewDispatch=true;
    try{return await this.handlers.createDispatch(draft);}
    finally{this.introduceNewDispatch=false;}
   }
  });
 }
 creator(){
  this.disposePreview();this.armoryOperatorId=null;
  this.root.hidden=false;
  renderCampaignCreator(this.root,{
   hasSandbox:this.lastEntry.sandbox,
   onCancel:()=>this.entry(this.lastEntry.legacy,this.lastEntry.sandbox,this.lastEntry.active,this.lastEntry.dispatch,'new',this.lastEntry.saves),
   onExportSandbox:this.handlers.exportSandbox,
   onCreate:this.handlers.createSandbox
  });
 }
 /** Committed operator identities share a bounded real-model portrait cache. */
 private campaignTeamRail(c:CampaignState,onSelect?:(id:string|null)=>void){
  const rail=node('div','campaign-assignment-slots campaign-uxr-squad-grid campaign-ce-team-rail');
  for(let i=0;i<c.squadIds.length;i++){
   const p=c.operators.find(o=>o.id===c.squadIds[i]);
   const tile=node('div','campaign-uxr-slot');
   const content=onSelect?button('',()=>onSelect(p?.id??null),'campaign-uxr-slot-main'):
    node('div','campaign-uxr-slot-main');
   const unavailable=!p||p.status==='retired'||p.status==='lost';
   const status=unavailable?(p?.status==='lost'?(p.confirmedDeathOperationId?'DECEASED':'MISSING'):p?.status.toUpperCase()??'UNASSIGNED'):
    readinessLabel(p,campaignDutyPolicy(c));
   if(onSelect)content.setAttribute('aria-label',p?'Review '+p.callsign:'Review empty squad slot');
   content.dataset.readiness=unavailable?'unavailable':personnelReadiness(p!,campaignDutyPolicy(c))==='restricted'?'restricted':p?.recoveryDays?'recovering':'ready';
   const top=node('div','campaign-uxr-slot-top');
   top.append(node('span','','0'+(i+1)),
    node('span',unavailable||p?.recoveryDays?'campaign-uxr-slot-recovering':'',status));
   const avatar=node('div','campaign-uxr-slot-avatar');
   avatar.setAttribute('aria-hidden','true');
   if(p){
    const color=SQUAD_IDENTIFICATION_COLORS[Math.max(0,c.operators.indexOf(p))%SQUAD_IDENTIFICATION_COLORS.length];
    avatar.style.setProperty('--uxr-operator-color',p.squadColor??color);
    avatar.dataset.campaignPortrait=p.id;
    avatar.textContent=p.callsign.slice(0,2);
   }else avatar.textContent='+';
   content.append(top,avatar,node('strong','',p?.callsign??'EMPTY'));
   tile.append(content);rail.append(tile);
  }
  return rail;
 }
 private dispatchIntroduction(c:CampaignState){
  this.disposeGallery();this.disposePreview();this.armoryOperatorId=null;
  this.homeTab='overview';this.preparationContractId=null;
  this.selectedSquadOperatorId=null;this.selectedCaseId=null;
  this.root.hidden=false;this.root.replaceChildren();this.root.scrollTop=0;
  const main=node('main','campaign-shell campaign-creator');
  const identity=dispatchDepartmentView(c);
  const header=node('header');
  header.classList.add('campaign-duty-header');
  header.append(node('small','','FIELDWORK / DISPATCH · DAY '+c.day),
   node('h1','','MEET YOUR TEAM'));
  main.append(header,node('p','',identity.unit+' · '+identity.period+' REFERENCE'),
   node('p','','Meet your response team. Bring your people home.'));
  const form=node('section','campaign-creator-review');
  form.append(this.campaignTeamRail(c));
  const lead=projectOperationsSummary(c).leadCase;
  if(lead){
   const dossier=dispatchCaseDossier(c,lead);
   form.append(node('h2','','YOUR FIRST ASSIGNMENT'),
    node('h3','',campaignIncidentView(c,lead).title),
    node('p','',dossier?.lead??campaignIncidentView(c,lead).description));
  }
  main.append(form);
  const actions=node('div','campaign-creator-actions');
  actions.append(button(lead?'REVIEW FIRST ASSIGNMENT':'REPORT FOR DUTY',()=>{
    this.home(c,'dispatch');
    if(lead){
     this.root.querySelector<HTMLButtonElement>('.campaign-overview-primary-action')?.focus({preventScroll:true});
     this.reviewContract(lead,c,'RETURN TO HQ');
    }
   },'campaign-primary'),button('OPEN HEADQUARTERS',()=>this.home(c,'dispatch')));
  main.classList.add('campaign-intro-compact');
  main.append(actions);
  this.root.append(main);
  this.portraits.paint(this.root,c);
  main.querySelector<HTMLButtonElement>('.campaign-primary')?.focus({preventScroll:true});
 }
 /** A completed tactical return reveals career consequences once, not on cold resume. */
 showCareerDevelopments(c:CampaignState){
  if(!isDispatchPilot(c)||c.activeContractId||!c.history.length)return;
  const key=c.id+':'+c.history.at(-1)!.id;
  if(this.lastPresentedReturn===key)return;
  if(c.dispatchCareerProfile&&!this.root.hidden&&this.displayedCampaignId===c.id)this.homeNavigate?.('overview');
  const latest=this.root.querySelector<HTMLDetailsElement>('.campaign-duty-return');
  if(latest){this.lastPresentedReturn=key;latest.open=true;}
 }
 home(c:CampaignState,slot?:CampaignSlot){
  this.closeCareerBriefing?.();
  const renderStarted=performance.now();
  const sameCampaign=this.displayedCampaignId===c.id&&(!slot||slot===this.currentSlot);
  if(!sameCampaign){
   this.displayedCampaignId=c.id;this.homeTab='overview';
   this.workspaceScroll.clear();this.operatorSections.clear();
   Object.assign(this.armoryCatalogState,{filter:'available',query:'',category:'all',page:0,selected:''});this.careerWorkspace='records';this.briefingDraft=null;
   this.selectedSquadOperatorId=null;this.selectedCaseId=null;
   Object.assign(this.operationRecordState,{selected:null,filter:'all',query:'',page:0});
   this.selectedSupplyIndex=0;this.selectedRecordId=null;this.selectedProcurementPreset='';
   this.armoryOperatorId=null;this.preparingCarry=false;
  }
  if(this.introduceNewDispatch&&slot==='dispatch'&&isDispatchPilot(c)){
   this.introduceNewDispatch=false;this.currentSlot=slot;
   this.dispatchIntroduction(c);return;
  }
  // Preserve the user's place when a purchase or treatment refreshes this view.
  // Opening the campaign from a menu, briefing or loadout still starts at the top.
  const wasInOperations=sameCampaign&&!this.root.hidden&&
   !!this.root.querySelector('.campaign-tabs');
  const restoreScroll=wasInOperations?this.root.scrollTop:0;
  const restoreGrid=wasInOperations?this.root.querySelector<HTMLElement>('.campaign-grid')?.scrollTop??0:0;
  const priorWorkspace=this.root.querySelector<HTMLElement>('.campaign-tab[aria-selected="true"]')?.id.slice('campaign-tab-'.length);
  if(wasInOperations&&priorWorkspace)this.workspaceScroll.set(priorWorkspace,{root:restoreScroll,grid:restoreGrid});
  // The selected portrait and an open inspector are distinct. Preserve the
  // actual open inspector only during a same-campaign Team refresh.
  const priorInspector=wasInOperations&&priorWorkspace==='personnel'?
   this.root.querySelector<HTMLElement>('#campaign-panel-personnel .cxr-team-inspector-host:not([hidden]) .cxr-team-inspector'):null;
  const restoreInspector=priorInspector?.dataset.operatorId;
  const detailScroll=new Map<string,number>();
  if(wasInOperations)for(const detail of this.root.querySelectorAll<HTMLDetailsElement>('details[data-campaign-detail][open]')){
   const body=detail.querySelector<HTMLElement>(':scope > dialog > .campaign-focused-body');
   if(body)detailScroll.set(detail.dataset.campaignDetail??'',body.scrollTop);
  }
  // Capture open, keyed disclosures before the DOM is replaced. This is UI
  // state only: supply, squad and treatment actions never mutate the save.
  const previousWorkspaceDetails=wasInOperations?
   new Set(Array.from(this.root.querySelectorAll<HTMLDetailsElement>(
    'details[data-campaign-detail]')).map(el=>el.dataset.campaignDetail??'')):new Set<string>();
  const openWorkspaceDetails=wasInOperations?
   new Set(Array.from(this.root.querySelectorAll<HTMLDetailsElement>(
    'details[data-campaign-detail][open]')).map(el=>el.dataset.campaignDetail??'')):new Set<string>();
  const focusedControl=wasInOperations&&this.root.contains(document.activeElement)?
   document.activeElement as HTMLElement:null;
  const focusedLabel=focusedControl?.getAttribute('aria-label');
  if(this.preparationCampaignId!==c.id||c.activeContractId||(slot&&slot!==this.currentSlot)){
   this.preparationContractId=null;this.preparationCampaignId=null;
  }
  if(slot)this.currentSlot=slot;
  if(this.armoryOperatorId){
   const target=c.operators.find(x=>x.id===this.armoryOperatorId&&x.status!=='lost'&&x.status!=='retired');
   if(target){this.armory(c,target.id);return;}
   this.armoryOperatorId=null;
  }
  this.disposeGallery();this.disposePreview();
  this.lastArmoryRenderedId=null;
  // Only Department Career uses the incremental shell in this rollout.
  const retainedShell=sameCampaign&&wasInOperations&&c.dispatchCareerProfile?this.root.querySelector<HTMLElement>(':scope > .campaign-release-c'):null;
  this.root.hidden=false;if(!retainedShell)this.root.replaceChildren();
  // UXR-01 theme study: query-only visual trial, never a saved campaign setting.
  const trial=new URLSearchParams(window.location.search).get('uxTheme');
  this.root.dataset.fwTheme=trial==='cold'||trial==='ledger'?trial:'industrial';
  const main=retainedShell??node('main','campaign-shell campaign-wide');
  const sharedOperationsWorkspaces=isOperationsCareer(c);
  main.classList.toggle('campaign-shared-workspaces',sharedOperationsWorkspaces);
  const sharedCareerNavigation=!!c.dispatchCareerProfile||sharedOperationsWorkspaces;
  main.classList.toggle('campaign-compact-home',sharedCareerNavigation);
  const priorTop=retainedShell?.querySelector<HTMLElement>(':scope > .campaign-head');
  const priorNav=retainedShell?.querySelector<HTMLElement>(':scope > .campaign-tabs');
  const top=node('div','campaign-head');
  const title=node('div','campaign-heading');
  if(!sharedCareerNavigation)title.append(node('div','campaign-eyebrow','FIELDWORK / VERDIGRIS'));
  const dispatchTitles={overview:'HEADQUARTERS',personnel:'TEAM',contracts:'CASES',logistics:'SUPPLY',chronicle:'CAREER'} as const;
  const operationsTitles={overview:'HEADQUARTERS',personnel:'TEAM',contracts:'ORDERS',logistics:'SUPPLY',chronicle:'RECORDS'} as const;
  const screenTitle=node('h1','',sharedCareerNavigation?operationsTitles[this.homeTab]:isDispatchPilot(c)?dispatchTitles[this.homeTab]:'OPERATIONS ROOM');
  title.append(screenTitle);
  const rules=effectiveCampaignRules(c).mission;
  // Keep persistent setting and department metadata available without making
  // players read it above every campaign action on a phone.
  const campaignContext=node('details','campaign-context');
  campaignContext.dataset.campaignDetail='campaign-context';
  campaignContext.append(node('summary','',
   (this.currentSlot==='dispatch'?'DISPATCH':
    this.currentSlot==='operations'?'OPERATIONS':this.currentSlot==='sandbox'?'SANDBOX':'FIELD OPERATIONS')+
   ' · '+(isDispatchPilot(c)?dispatchDepartmentView(c).preset.replace(/^Dispatch /i,''):c.name??'Original Campaign')));
  campaignContext.append(node('p','campaign-home-identity',
   (this.currentSlot==='dispatch'?
    factionReference(currentDispatchReference(c))?.name??'Dispatch':
    this.currentSlot==='operations'?(operationsForce(c)?OPERATIONS_FORCES[operationsForce(c)!].label:'Light Infantry Detachment'):this.currentSlot==='sandbox'?'Sandbox Campaign':'Field Operations')));
  if(isDispatchPilot(c)){
   const identity=dispatchDepartmentView(c);
   campaignContext.append(node('p','campaign-home-identity',
    identity.preset+' · '+identity.period+' REFERENCE · '+identity.standingTier+
    ' '+identity.standing+'/100'));
  }
  if(sharedCareerNavigation){
   const identity=isDispatchPilot(c)?dispatchDepartmentView(c).unit:c.name??'Operations';
   const switchCampaign=button('',this.handlers.showMenu,'cxr-campaign-switch');
   switchCampaign.setAttribute('aria-label','Switch campaign · '+identity);
   switchCampaign.append(node('span','',identity),node('span','cxr-campaign-caret','⌄'));
   title.prepend(switchCampaign);
  }else if(isDispatchPilot(c)){
   const contextLabel=campaignContext.querySelector('summary')?.textContent??'DISPATCH';
   title.append(node('div','campaign-context-label',contextLabel));
  }else title.append(campaignContext);
  const campaignMenuNav=node('nav','campaign-home-nav');
  if(sharedCareerNavigation){
   const menu=node('details','cxr-campaign-menu');
   const trigger=node('summary','','Menu');
   trigger.setAttribute('aria-label','Open campaign menu');
   menu.append(trigger);
   focusCampaignDetail(menu,isDispatchPilot(c)?'Department & saves':'Unit & saves','sheet',body=>{
    const info=node('div','cxr-menu-identity');
    for(const entry of campaignContext.querySelectorAll('.campaign-home-identity'))info.append(entry);
    const {utilities}=buildFooter();
    // The main sheet owns save actions directly rather than opening another sheet.
    body.append(info,button('Main menu',this.handlers.showMenu));
    const saveActions=utilities.querySelector('.campaign-overview-utility-content');
    if(saveActions)body.append(saveActions);
   });
   campaignMenuNav.append(menu);
  }else{
   const menuButton=button('MENU',this.handlers.showMenu);
   menuButton.setAttribute('aria-label','Open campaign menu');
   campaignMenuNav.append(menuButton);
  }
  const resources=node('div','campaign-funds');
  resources.append(node('span','campaign-day',(sharedCareerNavigation?'Day ':'DAY ')+c.day));
  if(sharedCareerNavigation)resources.append(node('span','cxr-resource-divider','·'));
  resources.append(node('span','campaign-credits',c.funds+' CR'));
  if(isDispatchPilot(c)&&!sharedCareerNavigation)
   resources.append(node('span','campaign-standing',
    'STANDING '+(c.dispatchDepartment?.standing??50)+'/100'));
  top.append(title,resources,campaignMenuNav);
  if(priorTop){
   // Keep the tab shell; replace snapshot-dependent campaign status and menu.
   const oldTitle=priorTop.querySelector('.campaign-heading');
   const oldResources=priorTop.querySelector('.campaign-funds');
   oldTitle?.replaceWith(title);oldResources?.replaceWith(resources);
   if(sharedCareerNavigation)priorTop.querySelector('.campaign-home-nav')?.replaceWith(campaignMenuNav);
  }else main.append(top);
  const grid=retainedShell?.querySelector<HTMLElement>(':scope > .campaign-grid')??node('div','campaign-grid');
  grid.replaceChildren();
  const dispatchHQ=isDispatchPilot(c);
  const accepted=sharedCareerNavigation?committedCampaignOrder(c):c.contracts.find(k=>k.id===c.activeContractId);
  const validOperators=c.operators.filter(p=>p.status!=='retired'&&p.status!=='lost');
  let selectOperator=(id:string)=>{this.selectedSquadOperatorId=id;};
  let careerView:ReturnType<typeof createCareerWorkspace>|null=null;
  const openCareerRecord=(id:string)=>{
   if(sharedCareerNavigation){
    const report=c.history.find(r=>r.id===id);if(!report)return;
    if(this.homeTab==='chronicle'&&careerView){careerView.openRecord(id);return;}
    openOperationReport(this.root,c,report,{back:this.homeTab==='personnel'?'Profile':'HQ',replay:this.handlers.openCampaignReplay,
     personnel:person=>{this.operatorSections.set(person,'personnel');activateTab('personnel');selectOperator(person);this.root.querySelector<HTMLButtonElement>('#operator-'+person+'-personnel-tab')?.click();}});
    return;
   }
   this.selectedRecordId=id;this.operationRecordState.selected=id;this.careerWorkspace='records';activateTab('chronicle');if(careerView)careerView.openRecord(id);else Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-report-id]')).find(el=>el.dataset.reportId===id)?.click();
  };
  const sharedCareerTeam=!!c.dispatchCareerProfile||isOperationsCareer(c);
  main.classList.toggle('campaign-shared-team',sharedCareerTeam);
  const buildPersonnel=()=>{
  if(sharedCareerTeam){
   const focus=pending?this.preparationKitFocus:undefined;this.preparationKitFocus=undefined;
   const team=createCareerTeam(c,{handlers:this.handlers,selected:this.selectedSquadOperatorId,restoreInspector,quickKit:pending?this.preparationKitOperatorId:null,quickKitFocus:focus,onSelect:id=>{this.selectedSquadOperatorId=id;if(id!==this.preparationKitOperatorId)this.preparationKitOperatorId=null;},paint:scope=>this.portraits.paint(scope??this.root,c),sections:this.operatorSections,openRecord:openCareerRecord,openLoadout:id=>{const legacy=()=>{this.armoryOperatorId=id;this.home(c);};if(!this.handlers.tryStudioEquipment?.(id,legacy))legacy();}});
   selectOperator=team.select;return team.root;
  }
  const personnel=node('section','campaign-section');
  personnel.append(node('h2','','PERSONNEL'));
  const personnelWorkspace=node('div','campaign-personnel-workspace');
  const deployment=node('div','campaign-assignment');
  const deploymentHeading=node('div','campaign-assignment-heading');
  const headingCopy=node('div');
  headingCopy.append(node('h2','','DEPLOYMENT TEAM'),
   node('p','',(isDispatchPilot(c)||isOperationsCareer(c))?c.squadIds.length+' / '+campaignDeploymentCapacity(c)+' assigned · adjust before deployment':'Select personnel for your next mission.'));
  const readyAssigned=c.squadIds.filter(id=>{
   const o=c.operators.find(p=>p.id===id);
   return o&&canDeployPersonnel(o,campaignDutyPolicy(c));
  }).length;
  const readinessCount=node('span','campaign-assignment-count',
   readyAssigned+' / '+c.squadIds.length+' READY'+(c.squadIds.some(id=>{const p=c.operators.find(o=>o.id===id);return p&&personnelReadiness(p,campaignDutyPolicy(c))==='restricted';})?' · RESTRICTED INCLUDED':''));
  deploymentHeading.append(headingCopy,readinessCount);
  deployment.append(deploymentHeading);
  const slotList=node('div','campaign-assignment-slots campaign-uxr-squad-grid');
  const assignmentPicker=node('div','campaign-uxr-assignment-picker');
  const slotDialog=node('dialog','campaign-focused-detail campaign-slot-dialog');
  slotDialog.setAttribute('aria-label','Change assignment');
  const closeSlotPicker=()=>{assignmentPicker.hidden=true;if(slotDialog.open)slotDialog.close();};
  slotDialog.addEventListener('cancel',e=>{e.preventDefault();closeSlotPicker();});
  assignmentPicker.hidden=true;
  const selectedId=validOperators.find(p=>p.id===this.selectedSquadOperatorId)?.id
   ??validOperators.find(p=>c.squadIds.includes(p.id))?.id
   ??validOperators[0]?.id??'';
  this.selectedSquadOperatorId=selectedId||null;
  selectOperator=(id:string)=>{
   if(!validOperators.some(p=>p.id===id))return;
   this.selectedSquadOperatorId=id;
   for(const card of roster.querySelectorAll<HTMLElement>('.campaign-person')){
    const active=card.dataset.operatorId===id;
    card.hidden=!active;
    if(active){
     const details=card.querySelector<HTMLDetailsElement>('.campaign-person-expand');
     if(details)details.open=true;
    }
   }
   for(const tile of slotList.querySelectorAll<HTMLElement>('.campaign-uxr-slot')){
    const selected=tile.dataset.operatorId===id;
    tile.dataset.selected=String(selected);
    tile.querySelector('button.campaign-uxr-slot-main')?.setAttribute('aria-pressed',String(selected));
   }
   for(const tile of reserveRail.querySelectorAll<HTMLElement>('.campaign-uxr-reserve'))
    tile.dataset.selected=String(tile.dataset.operatorId===id);
   if(this.root.isConnected)this.portraits.paint(this.root,c);
  };
  const showSlotPicker=(slot:number)=>{
   if(c.activeContractId)return;
   assignmentPicker.replaceChildren();
   assignmentPicker.hidden=false;
   const header=node('div','campaign-uxr-picker-heading');
   header.append(node('strong','',slot===c.squadIds.length?'ADD OPERATOR':'REPLACE SLOT 0'+(slot+1)),
    button('CLOSE',closeSlotPicker,'campaign-uxr-picker-close'));
   assignmentPicker.append(header);
   const options=node('div','campaign-uxr-picker-options');
   const adding=slot===c.squadIds.length;
   const candidates=validOperators.filter(p=>!adding||!c.squadIds.includes(p.id)).sort((a,b)=>
    Number(!canDeployPersonnel(a,campaignDutyPolicy(c)))-Number(!canDeployPersonnel(b,campaignDutyPolicy(c)))||
    Number(personnelReadiness(a,campaignDutyPolicy(c))==='restricted')-Number(personnelReadiness(b,campaignDutyPolicy(c))==='restricted')||
    a.callsign.localeCompare(b.callsign));
   for(const p of candidates){
    const state=personnelReadiness(p,campaignDutyPolicy(c))!=='fit'?readinessLabel(p,campaignDutyPolicy(c)):
     c.squadIds.includes(p.id)?'CURRENTLY ASSIGNED':'READY';
    const choice=button(p.callsign+' · '+state+' · '+p.missions+' OPS',()=>{
     closeSlotPicker();
     this.handlers.assignSlot(slot,p.id);
    },'campaign-uxr-picker-choice');
    choice.disabled=p.id===c.squadIds[slot]||slot===c.squadIds.length&&c.squadIds.includes(p.id)||!canDeployPersonnel(p,campaignDutyPolicy(c));
    choice.setAttribute('aria-label','Assign '+p.callsign+' to slot '+(slot+1)+
     (personnelReadiness(p,campaignDutyPolicy(c))!=='fit'?' · '+readinessLabel(p,campaignDutyPolicy(c)):''));
    options.append(choice);
   }
   if(adding){
    if(!candidates.length)options.append(node('p','campaign-note','No reserve operators. Recruit a new teammate below.'));
    if(this.handlers.recruitAndAssign){
     const block=campaignRecruitBlock(c);
     const price=campaignRecruitCost(c)===0||effectiveDispatchSetup(c).economy==='unlimited'?'NO CHARGE':campaignRecruitCost(c)+' CR';
     const recruit=button('RECRUIT & ADD · '+price,()=>{closeSlotPicker();this.handlers.recruitAndAssign?.();},'campaign-primary');
     recruit.disabled=!!block;
     if(block){options.append(node('p','campaign-note',block),recruit);}
     else{options.append(node('p','campaign-note',campaignRecruitCandidate(c).callsign+' · joins your deployment team'),recruit);}
    }
   }else if((isDispatchPilot(c)||isOperationsCareer(c))&&this.handlers.removeDeploymentMember&&c.squadIds.length>1){
    options.append(button('REMOVE FROM TEAM',()=>{closeSlotPicker();this.handlers.removeDeploymentMember?.(c.squadIds[slot]);}));
   }
   assignmentPicker.append(options);
   if((isDispatchPilot(c)||isOperationsCareer(c))&&!slotDialog.open)slotDialog.showModal();
  };
  for(let slot=0;slot<c.squadIds.length;slot++){
   const operator=validOperators.find(p=>p.id===c.squadIds[slot]);
   const occupant=c.operators.find(p=>p.id===c.squadIds[slot]);
   const tile=node('div','campaign-uxr-slot');
   tile.dataset.operatorId=operator?.id??'';
   tile.dataset.selected=String(operator?.id===selectedId);
   const inspect=button('',()=>{
    if(operator)selectOperator(operator.id);
    else showSlotPicker(slot);
   },'campaign-uxr-slot-main');
   inspect.setAttribute('aria-label',operator?
    'Inspect '+operator.callsign+' · squad slot '+(slot+1):
    occupant?'Replace unavailable '+occupant.callsign+' in squad slot '+(slot+1):
     'Choose operator for empty squad slot '+(slot+1));
   const top=node('div','campaign-uxr-slot-top');
   const unavailable=occupant?.status==='lost'||occupant?.status==='retired';
   const slotStatus=unavailable?(occupant!.status==='lost'?(occupant!.confirmedDeathOperationId?'DECEASED':'MISSING'):'RETIRED'):!operator?'EMPTY':
    readinessLabel(operator,campaignDutyPolicy(c));
   inspect.dataset.readiness=!operator||unavailable?'unavailable':personnelReadiness(operator,campaignDutyPolicy(c))==='restricted'?'restricted':operator.recoveryDays?'recovering':'ready';
   inspect.setAttribute('aria-pressed',String(!!operator&&operator.id===selectedId));
   top.append(node('span','','0'+(slot+1)),
    node('span',unavailable||operator?.recoveryDays?'campaign-uxr-slot-recovering':'',slotStatus));
   // Same committed operator image as introduction and HQ.
   const avatar=node('div','campaign-uxr-slot-avatar');
   avatar.setAttribute('aria-hidden','true');
   if(operator){
    const paletteIndex=c.operators.findIndex(p=>p.id===operator.id);
    avatar.style.setProperty('--uxr-operator-color',operator.squadColor??
     SQUAD_IDENTIFICATION_COLORS[Math.max(0,paletteIndex)%SQUAD_IDENTIFICATION_COLORS.length]);
    avatar.dataset.campaignPortrait=operator.id;
    avatar.textContent=operator.callsign.slice(0,2);
   }else avatar.textContent='+';
   inspect.append(top,avatar,node('strong','',occupant?.callsign??'UNASSIGNED'),
    node('small','',operator?campaignQuickWeaponLabel(c,operator):'SELECT OPERATOR'));
   const change=button('CHANGE',()=>showSlotPicker(slot),'campaign-uxr-slot-change');
   change.disabled=!!c.activeContractId;
   change.setAttribute('aria-label','Change squad slot '+(slot+1));
   tile.append(inspect,change);slotList.append(tile);
  }
  if(isDispatchPilot(c)||isOperationsCareer(c)){
   const add=button('+ ADD OPERATOR · '+c.squadIds.length+'/'+campaignDeploymentCapacity(c),()=>showSlotPicker(c.squadIds.length),'campaign-uxr-add-operator');
   add.disabled=!!c.activeContractId||c.squadIds.length>=campaignDeploymentCapacity(c);
   if(c.squadIds.length>=campaignDeploymentCapacity(c))add.textContent='TEAM FULL · '+campaignDeploymentCapacity(c)+'/'+campaignDeploymentCapacity(c);
   slotDialog.append(assignmentPicker);deployment.append(slotList,add,slotDialog);
  }
  else deployment.append(slotList,assignmentPicker);
  personnelWorkspace.append(deployment);
  const rosterPanel=node('section','campaign-personnel-roster-panel');
  const activeOperators=c.operators.filter(p=>
   p.status!=='retired'&&p.status!=='lost').sort((a,b)=>{
    const ai=c.squadIds.indexOf(a.id),bi=c.squadIds.indexOf(b.id);
    return (ai<0?99:ai)-(bi<0?99:bi);
   });
  const rosterHeading=node('div','campaign-roster-heading');
  rosterHeading.append(node('h2','','OPERATOR DETAIL'),
   node('span','campaign-roster-count',
    activeOperators.length+' OPERATOR'+(activeOperators.length===1?'':'S')));
  rosterPanel.append(rosterHeading);
  const reserveRail=node('div','campaign-uxr-reserves');
  const reserves=activeOperators.filter(p=>!c.squadIds.includes(p.id));
  const reserveHeading=node('div','campaign-uxr-reserve-heading');
  reserveHeading.append(node('strong','','RESERVES'),
   node('span','',reserves.length+' AVAILABLE ON ROSTER'));
  reserveRail.append(reserveHeading);
  const reserveTiles=node('div','campaign-uxr-reserve-tiles');
  for(const p of reserves){
   const reserve=button('',()=>{
    const route=reserveRail.closest<HTMLDetailsElement>('.campaign-personnel-reserve-route');
    if(route)route.open=false;
    selectOperator(p.id);
   },'campaign-uxr-reserve');
   reserve.dataset.operatorId=p.id;
   reserve.dataset.selected=String(p.id===selectedId);
   reserve.setAttribute('aria-label','Inspect reserve '+p.callsign+
    (' · '+readinessLabel(p,campaignDutyPolicy(c))));
   const reserveAvatar=node('span','campaign-uxr-reserve-avatar',p.callsign.slice(0,2).toUpperCase());
   reserveAvatar.dataset.campaignPortrait=p.id;
   reserve.append(reserveAvatar,
    node('strong','',p.callsign),
    node('small','',readinessLabel(p,campaignDutyPolicy(c))));
   reserveTiles.append(reserve);
  }
  reserveRail.append(reserveTiles);
  if(!isDispatchPilot(c))rosterPanel.append(reserveRail);
  const roster=node('div','campaign-roster campaign-uxr-inspector');
  if(!activeOperators.length)roster.append(node('p','campaign-note',
   'No active operators. Recruit personnel to prepare your next deployment.'));
  const buildOperatorCard=(p:CampaignOperator)=>{
   const card=node('article','campaign-person');
   card.dataset.operatorId=p.id;
   card.hidden=p.id!==this.selectedSquadOperatorId;
   if(isDispatchPilot(c)){
    const model=node('div','campaign-selected-model',p.callsign.slice(0,2));
    model.dataset.campaignPortrait=p.id;model.dataset.campaignPortraitFrame='full';
    model.setAttribute('aria-hidden','true');card.append(model);
   }
   const tools=node('details','campaign-person-expand');
   tools.open=this.expandedOperatorTools.has(p.id)||p.id===selectedId;
   tools.addEventListener('toggle',()=>{
    if(tools.open)this.expandedOperatorTools.add(p.id);
    else this.expandedOperatorTools.delete(p.id);
   });
   const summary=node('summary','campaign-person-summary');
   summary.setAttribute('aria-label','Manage '+p.callsign+' operator record and equipment');
   const identity=node('span','campaign-person-head');
   const monogram=node('span','campaign-person-avatar',p.callsign.slice(0,2).toUpperCase());
   monogram.setAttribute('aria-hidden','true');
   const copy=node('span','campaign-person-identity');
   copy.append(node('strong','',p.serviceName??p.callsign),node('span','',p.serviceName&&p.callsign!==p.serviceName.split(' ').at(-1)?p.callsign+' · '+p.background:p.background));
   const status=node('span','campaign-person-state'+(personnelReadiness(p,campaignDutyPolicy(c))!=='fit'?' is-recovering':''),
    personnelReadiness(p,campaignDutyPolicy(c))!=='fit'?readinessLabel(p,campaignDutyPolicy(c)):
     c.squadIds.includes(p.id)?'ASSIGNED':'RESERVE');
   identity.append(monogram,copy,status);
   const performance=node('span','campaign-person-performance');
   if(!isDispatchPilot(c))performance.append(node('span','','HANDLING '+Math.round(p.skills.handling*100)+'/100'));
   performance.append(node('span','',p.missions+' OPS'),node('span','',p.trait));
   summary.append(identity,performance);tools.append(summary);card.append(tools);
   const personal=personnelProfile(p);
   const competency=personnelCompetencies(p)[0]!;
   const personalSummary=personal.disposition+' · '+personal.experience;
   const qualification=competency.label+' · '+competency.level;
   const details=node('details','campaign-dossier');
   details.append(node('summary','','DOSSIER / SKILLS'));
   details.append(node('p','campaign-note','BACKGROUND · '+p.background),
    node('p','campaign-note',personalSummary),node('p','campaign-note','STRENGTH · '+qualification));
   const medical=personnelMedicalCompetency(p);
   details.append(node('p','campaign-note','FIELD CARE · '+medical.level+' · '+medical.episodes+' credited treatments'+(medical.proficiency?' · '+Math.round(medical.proficiency*12)+'% faster application':'')));
   details.append(node('p','campaign-note','SPECIAL APTITUDE · '+p.trait));
   for(const distinction of p.distinctions.slice(-4)){
    details.append(node('p','campaign-distinction','✦ '+distinction));
   }
   for(const skill of SKILL_NAMES){
    const label=skill.replace(/([A-Z])/g,' $1').toUpperCase();
    const line=node('div','campaign-skill');
    line.append(node('span','',label),node('span','',Math.round(p.skills[skill]*100)+'/100'));
    const bar=node('div','campaign-skill-track');
    const fill=node('div','campaign-skill-fill');
    fill.style.width=Math.round(p.skills[skill]*100)+'%';bar.append(fill);
    details.append(line,bar);
   }
   const history=c.journal.filter(e=>e.operatorId===p.id).slice(-12).reverse();
   for(const e of history)details.append(node('p','campaign-note',
    'DAY '+e.day+' · '+e.detail));
   const colleagues=sharedService(c,p.id).slice(0,2);
   for(const friend of colleagues){
    const person=c.operators.find(x=>x.id===friend.id);
    details.append(node('p','campaign-note',
     (person?.serviceName??person?.callsign??friend.id)+' · '+friend.count+' shared operations'+(friend.rescues?' · '+friend.rescues+' verified recovery'+(friend.rescues===1?'':' events'):'')+(person?' · '+personnelStatus(person,campaignDutyPolicy(c)):'')));
   }
   const profile=button('VIEW PROFILE',()=>{
    const overlay=node('div','campaign-operator-profile-backdrop');
    const panel=node('section','campaign-operator-profile fw-sheet');
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-modal','true');
    const heading=node('h2','',(p.serviceName??p.callsign)+' / SERVICE DOSSIER');
    heading.id='campaign-operator-profile-heading';
    panel.setAttribute('aria-labelledby',heading.id);
    const dismiss=()=>{
     overlay.remove();
     if(profile.isConnected)profile.focus({preventScroll:true});
    };
    const close=button('CLOSE',dismiss,'campaign-operator-profile-close');
    const header=node('header','campaign-operator-profile-header');
    header.append(heading,close);
    const stats=node('div','campaign-operator-profile-stats');
    for(const [label,value] of [
     ['STATUS',personnelReadiness(p,campaignDutyPolicy(c))!=='fit'?readinessLabel(p,campaignDutyPolicy(c)):
      c.squadIds.includes(p.id)?'ASSIGNED':'RESERVE'],
     ['PRIMARY',hasIssuedPrimary(p.loadout)?p.weapon.toUpperCase():'NO LONG GUN'],
     ['OPERATIONS',String(p.missions)]
    ] as const){
     const cell=node('div','campaign-operator-profile-stat');
     cell.append(node('small','',label),node('strong','',value));
     stats.append(cell);
    }
    details.open=true;
    panel.append(header,stats,details);
    const actions=node('div','campaign-operator-profile-actions');
    const loadout=button('OPEN LOADOUT',()=>{
     overlay.remove();const legacy=()=>{this.armoryOperatorId=p.id;this.home(c);};
     if(!this.handlers.tryStudioEquipment?.(p.id,legacy))legacy();
    },'campaign-primary');
    const look=button('OPERATOR STUDIO',()=>{
     overlay.remove();this.handlers.openStudio(p.id);
    });
    look.disabled=!!c.activeContractId;
    if(!isDispatchPilot(c)){actions.append(loadout,look);panel.append(actions);}
    else{
     const model=node('div','campaign-dossier-model',p.callsign.slice(0,2));
     model.dataset.campaignPortrait=p.id;model.dataset.campaignPortraitFrame='full';
     stats.remove();panel.insertBefore(model,details);
    }
    overlay.append(panel);this.root.append(overlay);
    if(isDispatchPilot(c))this.portraits.paint(overlay,c);
    overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss();});
    overlay.addEventListener('keydown',e=>{
     if(e.key==='Escape'){e.preventDefault();dismiss();return;}
     if(e.key!=='Tab')return;
     const items=Array.from(panel.querySelectorAll<HTMLElement>(
      'button:not(:disabled),summary')).filter(el=>el.getClientRects().length>0);
     const first=items[0],last=items[items.length-1];
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    });
    close.focus({preventScroll:true});
   },'campaign-person-profile');
   profile.setAttribute('aria-label','View '+p.callsign+' service dossier');
   const actions=node('div','campaign-person-actions');
   const care=node('details','campaign-person-care');
   care.open=this.expandedOperatorCare.has(p.id);
   care.addEventListener('toggle',()=>{
    if(care.open)this.expandedOperatorCare.add(p.id);
    else this.expandedOperatorCare.delete(p.id);
   });
   care.append(node('summary','','PERSONNEL ACTIONS'));
   const careActions=node('div','campaign-person-care-actions');
   if(c.rules?.template==='dispatch'&&p.aftercare){
    const summary=node('p','campaign-note',readinessLabel(p)+' · '+p.aftercare.category.replaceAll('-',' ').toUpperCase()+(p.recoveryDays?' · '+p.recoveryDays+'/'+p.aftercare.initialDays+' DAYS REMAINING':''));
    careActions.append(summary);
    if(personnelReadiness(p)==='restricted'&&p.recoveryDays)careActions.append(node('p','campaign-note','Temporary field limitation: reduced movement, aim and health, with slower reloads. Further injury may extend recovery.'));
    if(p.aftercare.lasting)careActions.append(node('p','campaign-note','Lasting injury · 8% handling skill reduction in the field.'));
    if(followUpAvailable(p)){
     const rehab=button('FOLLOW-UP CARE · 90 CR · −1 DAY',()=>this.handlers.treat(p.id));rehab.disabled=!!c.activeContractId||c.funds<90&&effectiveDispatchSetup(c).economy!=='unlimited';careActions.append(rehab);
    }else if(p.aftercare.followUpUsed&&p.recoveryDays>0)careActions.append(node('p','campaign-note','Follow-up completed · remaining time must pass naturally.'));
   }
   const loadoutButton=button(isDispatchPilot(c)?'EDIT IN OPERATOR STUDIO ›':'EDIT FULL LOADOUT ›',()=>{
    const legacy=()=>{this.armoryOperatorId=p.id;this.home(c);};
    if(!this.handlers.tryStudioEquipment?.(p.id,legacy))legacy();
   },'campaign-primary');
   loadoutButton.setAttribute('aria-label','Open '+p.callsign+' loadout');
   loadoutButton.disabled=!!c.activeContractId;
   actions.append(loadoutButton);
   const look=button('APPEARANCE',()=>this.handlers.openStudio(p.id));
   look.disabled=!!c.activeContractId;
   look.setAttribute('aria-label','Edit '+p.callsign+' appearance in Operator Studio');
   if(!isDispatchPilot(c))actions.append(look);
   if(p.recoveryDays>0&&c.rules?.template!=='dispatch'){
    const treat=button(
     'TREAT · '+p.recoveryDays+' → '+Math.max(0,p.recoveryDays-2)+' DAYS',
     ()=>this.handlers.treat(p.id));
    treat.setAttribute('aria-label','Treat '+p.callsign);
    treat.disabled=!!c.activeContractId||c.supplies.medical<1;
    if(treat.disabled)treat.title=c.activeContractId?
     'Finish the current deployment before treatment':
     'Buy medical kits in Logistics to treat this operator';
    careActions.append(treat);
   }
   if(!c.squadIds.includes(p.id)&&
    c.operators.filter(o=>o.status==='available'||o.status==='reserve').length>(c.rules?.template==='dispatch'?1:4))
   {
    const retire=button('RETIRE',()=>this.handlers.retire(p.id));
    retire.setAttribute('aria-label','Retire '+p.callsign);
    careActions.append(retire);
   }
   care.append(careActions);
   if(isDispatchPilot(c)){
    const equipment=node('div','campaign-operator-equipment');
    equipment.append(createCampaignQuickKit(c,p,{...this.handlers,paintAssets:scope=>this.portraits.paint(scope??this.root,c)}));
    const treatment=careActions.querySelector<HTMLButtonElement>('[aria-label="Treat '+p.callsign+'"]');
    if(treatment)equipment.append(treatment);
    care.querySelector('summary')!.textContent='PERSONNEL ACTIONS';
    tools.append(equipment,actions);
    if(careActions.childElementCount)tools.append(care);
    const skillGlance=node('div','campaign-skill-glance');
    skillGlance.setAttribute('aria-label','Operator skills');
    skillGlance.append(node('h3','','SKILLS'));
    for(const skill of SKILL_NAMES){
     const value=Math.round(p.skills[skill]*100);
     const metric=node('div','campaign-skill-metric');
     const line=node('div','campaign-skill');line.append(node('span','',skill.replace(/([A-Z])/g,' $1').toUpperCase()),node('span','',String(value)));
     const bar=node('div','campaign-skill-track');const fill=node('div','campaign-skill-fill');fill.style.width=value+'%';bar.append(fill);
     metric.append(line,bar);skillGlance.append(metric);
    }
    const glance=node('div','campaign-person-visual-summary');
    const model=card.querySelector<HTMLElement>('.campaign-selected-model');
    if(model)glance.append(model);
    glance.append(skillGlance);
    const visualDetails=node('details','campaign-person-visual-detail');
    visualDetails.dataset.campaignDetail='operator-visual:'+p.id;
    visualDetails.append(node('summary','','OPERATOR MODEL & SKILLS'),glance);
    tools.append(visualDetails);
    {
     const record=node('details','campaign-inline-service');
     record.dataset.campaignDetail='operator-service:'+p.id;
     record.append(node('summary','','SERVICE HISTORY · '+p.missions+' OPERATIONS'),
      node('p','campaign-note','JOINED DAY '+p.joinedDay+' · '+p.successful+' COMPLETED RESPONSES'),
      node('p','campaign-note',p.background+' · '+personalSummary),
      node('p','campaign-note','STRENGTH · '+qualification));
     for(const report of c.history.filter(r=>r.participatingIds.includes(p.id)).slice(-8).reverse()){
      const job=c.contracts.find(k=>k.id===report.contractId);
      const row=node('div','campaign-note','DAY '+report.day+' · '+(job?campaignIncidentView(c,job).title:'Recorded response')+' · '+report.outcome.toUpperCase());
      if(report.replayId&&this.handlers.openCampaignReplay)row.append(button('WATCH',()=>this.handlers.openCampaignReplay?.(report.replayId!)));
      record.append(row);
     }
     for(const distinction of p.distinctions.slice(-4))record.append(node('p','campaign-distinction','✦ '+distinction));
     for(const e of history)record.append(node('p','campaign-note','DAY '+e.day+' · '+e.detail));
     for(const friend of colleagues){
      const person=c.operators.find(x=>x.id===friend.id);
      record.append(node('p','campaign-note',(person?.serviceName??person?.callsign??friend.id)+' · '+friend.count+' shared operations'+(friend.rescues?' · '+friend.rescues+' verified recovery'+(friend.rescues===1?'':' events'):'')+(person?' · '+personnelStatus(person,campaignDutyPolicy(c)):'')));
     }
     tools.append(record);
    }
    tools.classList.add('campaign-person-integrated');
    summary.setAttribute('aria-label','Manage '+p.callsign+' operator record and equipment');
    const slot=c.squadIds.indexOf(p.id);
    if(slot>=0){
     const change=button('REASSIGN SLOT',()=>showSlotPicker(slot));
     change.disabled=!!c.activeContractId;actions.append(change);
     if(this.handlers.removeDeploymentMember&&c.squadIds.length>1){
      const remove=button('REMOVE FROM TEAM',()=>this.handlers.removeDeploymentMember?.(p.id));remove.disabled=!!c.activeContractId;careActions.append(remove);
      if(!care.isConnected&&!tools.contains(care))tools.append(care);
     }
    }
    if(this.handlers.removeDeploymentMember&&c.squadIds.length<campaignDeploymentCapacity(c)&&slot<0&&canDeployPersonnel(p,campaignDutyPolicy(c))){
     const add=button('ADD TO TEAM',()=>this.handlers.assignSlot(c.squadIds.length,p.id));add.disabled=!!c.activeContractId;actions.append(add);
    }
    {
     const detailRail=node('div','campaign-person-detail-rail');
     for(const detail of Array.from(tools.children))
      if(detail instanceof HTMLDetailsElement&&detail!==tools)detailRail.append(detail);
     if(detailRail.childElementCount)tools.append(detailRail);
    }
   }else{
    // The same preparation projection is useful outside Dispatch, too.
    care.querySelector('summary')!.textContent='PERSONNEL ACTIONS';
    tools.append(createCampaignQuickKit(c,p,{...this.handlers,paintAssets:scope=>this.portraits.paint(scope??this.root,c)}),actions,profile);
    if(careActions.querySelector('button'))tools.append(care);
   }
   return card;
  };
  for(const p of activeOperators)roster.append(buildOperatorCard(p));
  rosterPanel.append(roster);
  personnelWorkspace.append(rosterPanel);
  personnel.append(personnelWorkspace);
  const recruitCost=campaignRecruitCost(c);
  const recruit=button('RECRUIT OPERATOR · '+
   (recruitCost===0||isDispatchPilot(c)&&effectiveDispatchSetup(c).economy==='unlimited'?
    'NO CHARGE':recruitCost+' CR'),this.handlers.recruit);
  const recruitBlock=campaignRecruitBlock(c);
  recruit.disabled=!!recruitBlock;
  const recruitment=node('div','campaign-recruitment-candidate');
  if(isOperationsCareer(c))recruitment.append(node('p','campaign-note',activeOperators.length+' / '+rosterCapacity(c)+' ACTIVE PERSONNEL · '+campaignDeploymentCapacity(c)+' MAX FIELD TEAM'));
  if(isDispatchPilot(c))recruitment.append(node('p','campaign-note',activeOperators.length+' / '+rosterCapacity(c)+' CURRENT ROSTER · '+campaignDeploymentCapacity(c)+' MAX FIELD TEAM · temporary medical cover slots available up to 12 personnel'));
  if(recruitBlock)recruitment.append(node('p','campaign-note',recruitBlock));
  else{
   const candidate=campaignRecruitCandidate(c);
   recruitment.append(node('strong','',candidate.serviceName??candidate.callsign),
    node('p','campaign-note',candidate.background+' · '+personnelProfile(candidate).disposition));
  }
  recruitment.append(recruit);
  if(isDispatchPilot(c)){
   const personnelDetail=node('details','campaign-personnel-reserve-route');
   personnelDetail.dataset.campaignDetail='recruitment';
    personnelDetail.append(node('summary','','RESERVES & RECRUITMENT · '+reserves.length),reserveRail,recruitment);
   focusCampaignDetail(personnelDetail,'RESERVES & RECRUITMENT');
   personnelDetail.addEventListener('toggle',()=>{if(personnelDetail.open)this.portraits.paint(this.root,c);});
   personnel.append(personnelDetail);
   if(activeOperators.some(o=>o.recoveryDays>0)&&this.handlers.standDown){
    const recover=button('STAND DOWN · ADVANCE ONE DAY',this.handlers.standDown,'campaign-primary');
    recover.disabled=!!c.activeContractId;
    personnel.append(recover);
   }
  }else{
   personnel.append(recruitment);
   if(isOperationsCareer(c)&&this.handlers.standDown){
    const recover=button('STAND DOWN · ADVANCE ONE DAY',this.handlers.standDown,'campaign-primary');
    recover.disabled=!!c.activeContractId;personnel.append(recover);
   }
  }
  const notice=node('p','campaign-note',c.history.length?
   'LAST OPERATION: '+c.history[c.history.length-1].grade+' · '+c.history[c.history.length-1].outcome.toUpperCase():
   'No operations completed. Select your first contract.');
  if(!isDispatchPilot(c))personnel.append(notice);
  return personnel;
  };
  const buildLogistics=()=>{
  if(c.dispatchCareerProfile||sharedOperationsWorkspaces)return createCareerSupply(c,this.handlers,{state:this.armoryCatalogState,paint:()=>this.portraits.paint(this.root,c)});
  const logistics=node('section','campaign-section');
  logistics.append(node('h2','','SUPPLIES & LOGISTICS'));
  const logisticsWorkspace=node('div','campaign-logistics-workspace');
  const supplyPanel=node('section','campaign-logistics-supply-panel');
  supplyPanel.append(node('h2','','RESERVE SUPPLIES'));
  // UXR-06: four current resource selectors; restraints are universal, not stock.
  const squadQuote=quoteCampaignSquadRefill(c,this.handlers.carryMode);
  const stock=node('div','campaign-logistics-stats campaign-uxr-stock');
  const stockButtons:HTMLButtonElement[]=[];
  let selectStock:(index:number)=>void;
  const supplyFacts=[
   [c.supplies.ammo,'ROUNDS'],
   [c.supplies.medical,'MEDICAL KITS'],
   [c.supplies.flash,'FLASHBANGS'],
   [c.supplies.wedges,'DOOR WEDGES'],
   ...(FIELD_ITEMS.smoke.usable?[[c.supplies.smoke??0,'SMOKE GRENADES'] as const]:[]),
   ...(FIELD_ITEMS.frag.usable?[[c.supplies.frag??0,'FRAG GRENADES'] as const]:[]),
   ...(FIELD_ITEMS['door-charge'].usable?[[c.supplies['door-charge']??0,'DOOR CHARGES'] as const]:[]),
   ...(FIELD_ITEMS['chem-light'].usable?[[c.supplies['chem-light']??0,'CHEMLIGHTS'] as const]:[])
  ] as const;
  for(let i=0;i<supplyFacts.length;i++){
   const [count,label]=supplyFacts[i];
   const fact=button('',()=>selectStock(i),'campaign-logistics-stat campaign-uxr-stock-button');
   const needed=label==='ROUNDS'?squadQuote.roundsWanted+(squadQuote.secondary?.wanted??0):
    label==='MEDICAL KITS'?squadQuote.medicalWanted:
    label==='DOOR WEDGES'?squadQuote.wedgesWanted:label==='SMOKE GRENADES'?squadQuote.utilities?.smoke.wanted??0:label==='FRAG GRENADES'?squadQuote.utilities?.frag.wanted??0:label==='DOOR CHARGES'?squadQuote.utilities?.['door-charge'].wanted??0:label==='CHEMLIGHTS'?squadQuote.utilities?.['chem-light'].wanted??0:0;
   if(needed>count)fact.classList.add('is-low');
   fact.setAttribute('aria-label','Select '+label+' · '+count+' in HQ stock');
   if(isDispatchPilot(c)){
    const asset=node('span','campaign-supply-asset');
    asset.dataset.campaignAsset=['ammo','medical','flash','wedges','flash','flash','flash','flash'][i];
    asset.setAttribute('aria-hidden','true');fact.append(asset);
   }
   fact.append(node('strong','',String(count)),node('span','',label));
   stockButtons.push(fact);stock.append(fact);

  }
  supplyPanel.append(stock);
   supplyPanel.append(createEquipmentReadinessPanel(c.squadIds.flatMap(id=>{const member=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');return member?[member]:[];}),{light:'unknown'},c.supplies.flash,this.handlers.carryMode));
  const squadReplenish=node('section','campaign-squad-refill');
  squadReplenish.append(node('h3','','SQUAD REFILL · LIVE HQ STOCK'));
  const refillSummary=node('p','campaign-squad-refill-summary',
   squadQuote.roundsIssued+' / '+squadQuote.roundsWanted+' ROUNDS · '+
   squadQuote.medicalIssued+' / '+squadQuote.medicalWanted+' MEDICAL PACKS · '+
   squadQuote.wedgesIssued+' / '+squadQuote.wedgesWanted+' WEDGES'+utilityRefillText(squadQuote)+
   (squadQuote.partial?' · PARTIAL / CARRY LIMITED':''));
  if(!squadQuote.roundsWanted&&!squadQuote.secondary?.wanted&&!squadQuote.medicalWanted&&!squadQuote.wedgesWanted&&!squadQuote.utilities?.smoke.wanted&&!squadQuote.utilities?.frag.wanted&&!squadQuote.utilities?.['door-charge'].wanted&&!squadQuote.utilities?.['chem-light'].wanted){
   squadReplenish.classList.add('campaign-refill-satisfied');
   refillSummary.textContent='Squad supplied · no refill needed';
  }
  squadReplenish.append(refillSummary);
  const rows=node('div','campaign-squad-refill-lines');
  for(const line of squadQuote.lines){
   const chip=node('div','campaign-squad-refill-line');
   chip.append(node('strong','',line.name.toUpperCase()),
    node('span','',
     line.roundsIssued+' / '+line.roundsWanted+' RDS · '+
     line.medicalIssued+' / '+line.medicalWanted+' MED PACKS · '+
     line.wedgesIssued+' / '+line.wedgesWanted+' WEDGES'+utilityRefillText(line)+
     (line.roundsShort?' · '+line.roundsShort+' RDS SHORT':'')+
     (line.blockedByCarry?' · NOT ENOUGH CARRY SPACE':'')));
   rows.append(chip);
  }
  const refillBreakdown=node('details','campaign-uxr-refill-breakdown');
  refillBreakdown.dataset.campaignDetail='refill-breakdown';
  refillBreakdown.append(node('summary','','OPERATOR ALLOCATION DETAILS'),rows);
  squadReplenish.append(refillBreakdown);
  const squadRefill=button('ISSUE SUPPLIES · '+
   squadQuote.cost.ammo+' RDS · '+squadQuote.cost.medical+' MED',
   this.handlers.resupplySquad,'campaign-primary');
  squadRefill.setAttribute('aria-label',
   'Refill squad using '+squadQuote.cost.ammo+' HQ rounds, '+
   squadQuote.cost.medical+' medical packs, '+squadQuote.cost.wedges+
   ' door wedges');
  squadRefill.disabled=!squadQuote.available||!squadQuote.changed;
  if(squadRefill.disabled)squadRefill.title=squadQuote.reason??
   'All assigned operators are supplied or HQ reserves are empty';
  squadReplenish.append(squadRefill);
  refillBreakdown.append(node('p','campaign-muted',
   'Items come from finite HQ stock. Carry-limited gear stays in HQ.'));
  supplyPanel.append(node('h3','campaign-logistics-buy-heading',
   'REPLENISH RESERVES'));
  const purchases=node('div','campaign-purchases campaign-uxr-purchase-panel');
  const purchaseItems:HTMLElement[]=[];
  const offers:[SupplyOfferKey,(()=>void)|undefined][]=[
   ['ammo',this.handlers.buyAmmo],['medical',this.handlers.buyMedical],['flash',this.handlers.buyFlash],['wedges',this.handlers.buyWedges],
   ...(FIELD_ITEMS.smoke.usable?[['smoke',this.handlers.buySmoke] as [SupplyOfferKey,(()=>void)|undefined]]:[]),
   ...(FIELD_ITEMS.frag.usable?[['frag',this.handlers.buyFrag] as [SupplyOfferKey,(()=>void)|undefined]]:[]),
   ...(FIELD_ITEMS['door-charge'].usable?[['door-charge',this.handlers.buyCharge] as [SupplyOfferKey,(()=>void)|undefined]]:[]),
   ...(FIELD_ITEMS['chem-light'].usable?[['chem-light',this.handlers.buyMarker] as [SupplyOfferKey,(()=>void)|undefined]]:[])
  ];
  for(const [key,action] of offers){
   const q=quoteCampaignSupplyPurchase(c,key),price=q.cost===0?'NO CHARGE':q.cost+' CR';
   const item=node('div','campaign-supply-offer');
   const desc=node('div','campaign-supply-offer-title');
   desc.append(node('strong','',q.name),node('span','',price));
   const buy=button('BUY',action??(()=>{}));
   buy.setAttribute('aria-label','Buy '+q.name+' for '+price);
   buy.disabled=!action||!q.ok;
   if(buy.disabled){const why=q.reason??'Purchase unavailable';buy.title=why;buy.setAttribute('aria-description',why);}
   item.append(desc,buy);purchases.append(item);purchaseItems.push(item);
  }
  selectStock=(index:number)=>{
   const requested=Math.max(0,Math.min(stockButtons.length-1,index));
   const choice=stockButtons[requested]?.hidden?Math.max(0,stockButtons.findIndex(b=>!b.hidden)):requested;
   this.selectedSupplyIndex=choice;
   for(let i=0;i<stockButtons.length;i++){
    stockButtons[i].setAttribute('aria-pressed',String(i===choice));
    purchaseItems[i].hidden=i!==choice;
   }
  };
  selectStock(this.selectedSupplyIndex);
  if(c.rules?.template==='dispatch'&&!c.equipmentEconomy){
   const routine=node('details','campaign-uxr-refill-breakdown');
   routine.dataset.campaignDetail='stock-management';
   routine.append(node('summary','','OPTIONAL STOCK MANAGEMENT'),purchases,squadReplenish);
   supplyPanel.append(node('p','campaign-note','Department issue, routine repairs and medical supplies are restored automatically between deployments. Recovery time still applies.'),routine);
  }else supplyPanel.append(purchases,squadReplenish);
  logisticsWorkspace.append(supplyPanel);
  const inventory=node('div','campaign-armory');
  inventory.append(node('h2','','FIELD ARMORY'));
  const gear=node('details','campaign-uxr-refill-breakdown');gear.dataset.campaignDetail='reusable-gear';
  gear.append(node('summary','','REUSABLE EQUIPMENT · '+(c.equipmentEconomy?'HQ STOCK':'LEGACY ISSUE')));
  if(!c.equipmentEconomy){
   gear.append(node('p','campaign-note','Enable paid equipment ownership. Existing issued gear is retained; returned equipment can be reissued without charge. Standard Dispatch will use finite reserves and manual repairs.'));
   const enable=button('ENABLE EQUIPMENT ECONOMY',()=>this.handlers.enableGearEconomy?.());enable.disabled=!!c.activeContractId||!this.handlers.enableGearEconomy;gear.append(enable);
  }else{
   gear.append(node('p','campaign-note',c.funds+' CR AVAILABLE · '+c.equipmentEconomy.spent+' CR REUSABLE GEAR PURCHASES'));
   const budget=node('div','campaign-gear-budget');
   const available=c.contracts.filter(k=>k.status==='available').map(k=>quoteIncidentFunding(c,k));
   const ammoCost=quoteCampaignSupplyPurchase(c,'ammo').cost,medicalCost=quoteCampaignSupplyPurchase(c,'medical').cost;
   const rounds=squadQuote.roundsWanted+(squadQuote.secondary?.wanted??0);
   const reserveCost=Math.ceil(Math.max(0,rounds-c.supplies.ammo)/60)*ammoCost+Math.max(0,squadQuote.medicalWanted-c.supplies.medical)*medicalCost;
   budget.append(node('strong','',reserveCost+' CR estimated ammo & medical shortfall'),node('small','',available.length?'Available assignments · '+Math.min(...available)+'–'+Math.max(...available)+' CR reward on success':'No available assignment reward'),node('small','','Equipment acquisitions are optional; keep a reserve for upkeep.'));
   gear.append(budget);
   const search=node('input','campaign-gear-search');search.type='search';search.placeholder='Search equipment';search.setAttribute('aria-label','Search reusable equipment');
   const rows=node('div','campaign-gear-stock-list');const offers=gearOfferings(c);
   const draw=()=>{rows.replaceChildren();for(const q of offers.filter(q=>(q.eligible||c.dispatchCareerProfile)&&q.name.toLowerCase().includes(search.value.toLowerCase())).slice(0,50)){
    const row=node('div','campaign-gear-stock-offer');const label=node('div','campaign-supply-offer-title');label.append(node('strong','',q.name),node('small','',q.stock+' HQ · '+q.issued+' ISSUED · '+q.price+' CR'+(q.condition!==undefined?' · BEST CONDITION '+q.condition:'')+(!q.eligible&&q.authorization?' · '+q.authorization:'')));
    const buy=button('BUY',()=>this.handlers.buyGearStock?.(q.id));buy.disabled=!q.eligible||!!c.activeContractId||!this.handlers.buyGearStock||q.stock>=64||q.price>c.funds;buy.setAttribute('aria-label','Buy '+q.name+' for '+q.price+' CR');row.append(label,buy);rows.append(row);
   }};search.addEventListener('input',draw);draw();gear.append(search,rows);
  }
  inventory.append(gear);
  const offerings=catalogWeaponOfferings(c);
   const chooser=node('select','campaign-procurement-model');
   chooser.setAttribute('aria-label','Choose catalog weapon to purchase');
   for(const quote of offerings){
    const option=node('option','',quote.name+(quote.canPurchase?'':' · UNAVAILABLE'));
    option.value=quote.presetId;chooser.append(option);
   }
   const selected=offerings.find(q=>q.presetId===this.selectedProcurementPreset)??offerings.find(q=>q.canPurchase)??offerings[0];
   if(selected)chooser.value=selected.presetId;
   const detail=node('div','campaign-procurement-selection');
   const renderProcurement=()=>{
    const quote=offerings.find(q=>q.presetId===chooser.value);
    detail.replaceChildren();if(!quote)return;
    this.selectedProcurementPreset=quote.presetId;
    const row=node('div','campaign-procurement-item');
    const heading=node('div','campaign-procurement-heading');
    heading.append(node('strong','',quote.name),node('small','',quote.priceLabel));
    const metrics=node('small','campaign-procurement-metrics',
     quote.stock+' SPARE IN ARMORY · '+quote.issued+' ISSUED');
    const eligibility=node('details','campaign-procurement-eligibility');
    eligibility.dataset.campaignDetail='weapon:'+quote.presetId;
    const eligibilitySummary=node('summary','',
     quote.canPurchase?'PURCHASE ELIGIBILITY':'UNAVAILABLE · VIEW REQUIREMENTS');
    eligibilitySummary.setAttribute('aria-label',
     (quote.canPurchase?'Purchase eligibility':'Purchase restrictions')+' for '+quote.name);
    eligibility.append(eligibilitySummary);
    const status=node('p','campaign-procurement-status',quote.authorization);
    const reasonId='campaign-procurement-reason-'+quote.presetId;
    status.id=reasonId;eligibility.append(status);
    const buy=button('PURCHASE '+quote.name,()=>this.handlers.buyCatalogWeapon(quote.presetId));
    buy.disabled=!quote.canPurchase;
    buy.title=quote.authorization;buy.setAttribute('aria-describedby',reasonId);
    if(isDispatchPilot(c)){
     const model=node('div','campaign-procurement-model-image');model.dataset.campaignAsset='weapon:'+quote.presetId;
     model.setAttribute('aria-hidden','true');row.append(model);
    }
    row.append(heading,metrics,buy,eligibility);detail.append(row);
   };
   chooser.addEventListener('change',renderProcurement);
   renderProcurement();
   if(isDispatchPilot(c)){
    const families=node('div','campaign-procurement-families');
    const choices=node('div','campaign-procurement-choices');
    const pager=node('div','campaign-procurement-pager');
    let group=selected?.weapon??offerings[0]?.weapon??'carbine';
    let page=0;
    let authorizedOnly=!!c.dispatchCareerProfile;
    if(authorizedOnly&&!offerings.some(q=>q.weapon===group&&q.status!=='milestone-locked'))group=offerings.find(q=>q.status!=='milestone-locked')?.weapon??group;
    const draw=()=>{
     families.replaceChildren();choices.replaceChildren();pager.replaceChildren();
     if(c.dispatchCareerProfile){const filter=button(authorizedOnly?'AUTHORIZED':'ALL MODELS',()=>{authorizedOnly=!authorizedOnly;page=0;draw();});filter.setAttribute('aria-label','Toggle authorized or all weapon models');filter.setAttribute('aria-pressed',String(authorizedOnly));families.append(filter);}
     const groups=[...new Set(offerings.map(q=>q.weapon))];
     for(const kind of groups){
      const tab=button(kind.toUpperCase(),()=>{group=kind;page=0;draw();});
      tab.setAttribute('aria-pressed',String(kind===group));families.append(tab);
     }
     const list=offerings.filter(q=>q.weapon===group&&(!authorizedOnly||q.status!=='milestone-locked'));
     if(!list.length)choices.append(node('p','campaign-note','No authorized models in this category. Switch to all models to see upcoming unlocks.'));
     const count=Math.max(1,Math.ceil(list.length/4));page=Math.min(page,count-1);
     for(const q of list.slice(page*4,page*4+4)){
      const item=button('',()=>{
       chooser.value=q.presetId;renderProcurement();draw();
      },'campaign-procurement-choice');
      const model=node('span','campaign-procurement-choice-image');model.dataset.campaignAsset='weapon:'+q.presetId;
      model.setAttribute('aria-hidden','true');
      item.append(model,node('strong','',q.name),node('small','',q.canPurchase?q.priceLabel:q.status==='milestone-locked'?q.authorization:'RESTRICTED'));
      item.setAttribute('aria-pressed',String(q.presetId===chooser.value));
      choices.append(item);
     }
     if(count>1){
      const prev=button('‹',()=>{page--;draw();});prev.disabled=page===0;prev.setAttribute('aria-label','Previous weapon models');
      const next=button('›',()=>{page++;draw();});next.disabled=page===count-1;next.setAttribute('aria-label','Next weapon models');
      pager.append(prev,node('span','',String(page+1)+' / '+count),next);
     }
     if(inventory.isConnected)this.portraits.paint(this.root,c);
    };
    if(selected)page=Math.max(0,Math.floor(offerings.filter(q=>q.weapon===group).findIndex(q=>q.presetId===selected.presetId)/4));
    chooser.hidden=true;inventory.append(chooser,families,choices,pager,detail);draw();
   }else inventory.append(chooser,detail);
   const procurement=node('details','campaign-uxr-procurement');
   procurement.dataset.campaignDetail='weapon-procurement';
   procurement.append(node('summary','',c.dispatchCareerProfile?'Open armory & equipment catalog':'WEAPON PROCUREMENT · '+catalogWeaponOfferings(c).length+' MODELS'),inventory);
   logisticsWorkspace.append(procurement);
   if(isDispatchPilot(c)){
    focusCampaignDetail(procurement,'ARMORY & PROCUREMENT');
    procurement.addEventListener('toggle',()=>{if(procurement.open)requestAnimationFrame(()=>this.portraits.paint(this.root,c));});
    focusCampaignDetail(refillBreakdown,'OPERATOR ALLOCATION','sheet');
   }
  logistics.append(logisticsWorkspace);
  return logistics;
  };
  const buildCases=()=>{
  if(c.dispatchCareerProfile||sharedOperationsWorkspaces)return createCareerCases(c,{
   review:job=>{this.selectedCaseId=job.id;this.reviewContract(job,c);},standDown:this.handlers.standDown,
   resume:this.handlers.resumeContract,team:()=>activateTab('personnel'),supply:()=>activateTab('logistics'),reopen:this.handlers.reopenResponse,
   record:openCareerRecord,
   selected:this.selectedCaseId
  });
  const jobs=node('section','campaign-section');
  jobs.append(node('h2','',isOperationsCareer(c)?'AVAILABLE ORDERS':isDispatchPilot(c)?'OPEN ASSIGNMENTS':'AVAILABLE CONTRACTS'));
  const pressure=Object.entries(c.regionalPressure).filter(([,value])=>value!==0);
  if(pressure.length)jobs.append(node('p','campaign-note',
   'REGIONAL PRESSURE: '+pressure.map(([region,n])=>
    region+' '+(n>0?'+'+n:n)).join(' · ')));
  if(accepted){
   jobs.append(node('p','campaign-note','Deployment committed: '+campaignIncidentView(c,accepted).title+' / '+accepted.region));
   jobs.append(node('p','campaign-note','Continuing after reopening starts the same contract at planning.'));
   jobs.append(button('CONTINUE DEPLOYMENT',this.handlers.resumeContract,'campaign-primary'));
  }else{
   const openContracts=c.contracts.filter(k=>
    k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day);
   if(!openContracts.length){
    const empty=node('div','campaign-contract-empty');
    empty.append(node('strong','','NO ACTIVE CASES'),
     node('p','campaign-note',
      'No assignments are currently available. You can review the squad, supplies, or service history.'));
    const links=node('div','campaign-contract-empty-actions');
    links.append(
     button('REVIEW SQUAD',()=>activateTab('personnel')),
     button('CHECK SUPPLIES',()=>activateTab('logistics')));
    empty.append(links);jobs.append(empty);
   }else{
    const sorted=[...openContracts].sort((a,b)=>isDispatchPilot(c)?responsePriority(a,b,c.day):
     a.deadline-b.deadline||a.id.localeCompare(b.id));
    // UXR-05: one active case, explicit navigation and a direct case index.
    // All cards stay mounted to preserve intel disclosures; only one is visible.
    const selectedCase=sorted.findIndex(k=>k.id===this.selectedCaseId);
    let current=selectedCase<0?0:selectedCase;
    const browser=node('section','campaign-uxr-case-browser');
    const browseHead=node('div','campaign-uxr-case-heading');
    const caseIndex=node('span','campaign-uxr-case-position');
    caseIndex.setAttribute('aria-live','polite');
    const prev=button('PREV',()=>selectCase(current-1),'campaign-uxr-case-prev');
    const next=button('NEXT',()=>selectCase(current+1),'campaign-uxr-case-next');
    browseHead.append(prev,caseIndex,next);
    const board=node('div','campaign-contract-board campaign-uxr-case-pages');
    const pages=sorted.map(k=>this.contract(k,c));
    for(const page of pages)board.append(page);
    const indexRail=node('div','campaign-uxr-case-index');
    indexRail.setAttribute('aria-label','Select a case directly');
    const selectors=sorted.map((k,i)=>{
     const title=campaignIncidentView(c,k).title;
     const buttonItem=button(String(i+1).padStart(2,'0')+' · '+title,
      ()=>selectCase(i),'campaign-uxr-case-index-item');
     buttonItem.setAttribute('aria-label','Select case '+(i+1)+' of '+sorted.length+' · '+title);
     indexRail.append(buttonItem);
     return buttonItem;
    });
    function showCase(index:number){
     current=Math.max(0,Math.min(sorted.length-1,index));
     for(let i=0;i<pages.length;i++)pages[i].hidden=i!==current;
     for(let i=0;i<selectors.length;i++)
      selectors[i].setAttribute('aria-current',i===current?'true':'false');
     caseIndex.textContent='CASE '+(current+1)+' / '+sorted.length;
     prev.disabled=current===0;next.disabled=current===sorted.length-1;
    }
    // Persist selection without mutating a save. Updated in the listener,
    // rather than by the projection or case contents.
    const selectCase=(index:number)=>{
     showCase(index);
     this.selectedCaseId=sorted[current].id;
    };
    let initialTouch:{x:number;y:number}|null=null;
    board.addEventListener('touchstart',event=>{
     const touch=event.touches[0];
     if(touch&&event.touches.length===1)
      initialTouch={x:touch.clientX,y:touch.clientY};
    },{passive:true});
    board.addEventListener('touchend',event=>{
     if(isDispatchPilot(c)){initialTouch=null;return;}
     if(!initialTouch)return;
     const touch=event.changedTouches[0];
     const deltaX=touch.clientX-initialTouch.x;
     const deltaY=touch.clientY-initialTouch.y;
     if(Math.abs(deltaX)>55&&Math.abs(deltaX)>Math.abs(deltaY)*1.45)
      selectCase(current+(deltaX<0?1:-1));
     initialTouch=null;
    },{passive:true});
    showCase(current);
    this.selectedCaseId=sorted[current].id;
    if(isDispatchPilot(c)){
     browser.classList.add('campaign-case-browser-compact','campaign-incident-list');
     board.classList.add('campaign-incident-cards');
     // The incident cards themselves are the selector. Keep the existing
     // contract intel and review callbacks, not a second copy of each case.
     pages.forEach((page,i)=>{page.dataset.caseId=sorted[i].id;page.hidden=false;});
     const caseSummary=node('p','campaign-contract-board-summary',sorted.length+' OPEN · INTEL '+campaignIntelBalance(c));
     caseSummary.setAttribute('aria-live','polite');
     browser.append(caseSummary,board);
    }else browser.append(node('p','campaign-contract-board-summary',
     (isDispatchPilot(c)?'UNANALYZED EVIDENCE ':operationsForce(c)?'RECON SUPPORT ':'INTEL ')+campaignIntelBalance(c)+' · EARLIEST DEADLINE FIRST'),browseHead,board,indexRail);
    jobs.append(browser);
   }
  }
  // Investigation links remain in the assignment dossier and career record;
  // the decorative city schematic and duplicate graph list are not primary UI.
  if(dispatchHQ){
   const caseDetails=Array.from(jobs.querySelectorAll<HTMLDetailsElement>('.campaign-contract-intelligence'));
   for(const detail of caseDetails){
    detail.classList.add('campaign-inline-intel');
    detail.addEventListener('toggle',()=>{
     if(!detail.open)return;
     for(const other of caseDetails)if(other!==detail)other.open=false;
     this.selectedCaseId=detail.closest<HTMLElement>('[data-case-id]')?.dataset.caseId??this.selectedCaseId;
    });
   }
  }
  return jobs;
  };
  const buildCareer=()=>{
  if(c.dispatchCareerProfile||sharedOperationsWorkspaces){
   careerView=createCareerWorkspace(c,{section:this.careerWorkspace,onSection:id=>{this.careerWorkspace=id;},records:this.operationRecordState,supply:()=>openDepartmentRoute('logistics','weapon-procurement'),personnel:()=>activateTab('personnel'),cases:()=>activateTab('contracts'),paint:()=>this.portraits.paint(this.root,c),replay:this.handlers.openCampaignReplay,inspectPerson:id=>{this.operatorSections.set(id,'personnel');activateTab('personnel');selectOperator(id);this.root.querySelector<HTMLButtonElement>('#operator-'+id+'-personnel-tab')?.click();}});return careerView.root;
  }
  let serviceRecord:HTMLElement|null=null;
  if(isDispatchPilot(c)){
   const dept=c.dispatchDepartment??initialDispatchDepartment();
   const record=node('details','campaign-section campaign-dispatch-service');
   record.dataset.campaignDetail='service-record';
   record.append(node('summary','','DEPARTMENT SERVICE RECORD · '+dept.standing+'/100'));
   record.append(node('p','campaign-note',
    'OPERATIONAL STANDING · '+dept.standing+' / 100 · '+
    dispatchStandingTier(dept.standing)));
   record.append(node('p','campaign-note',
    'RESPONSES '+dept.responses+' · COMPLETED '+dept.successful+
    ' · DOCUMENTED REVIEWS '+dept.reviewed+' · HARM INCIDENTS '+
    dept.harmResponses));
   record.append(node('p','campaign-note',
    'RECORDED SURRENDERS '+dept.surrenders+
    ' · SUPPLEMENTAL OPERATING SUPPORT '+dept.operatingSupport+' CR'));
   if(dept.recognitions.length)record.append(node('p','campaign-note',
    'SERVICE RECOGNITIONS · '+dept.recognitions.join(' · ')));
   if(!c.dispatchDepartment)record.append(node('p','campaign-note',
    'PRE-D11 DISPATCH SAVE · service tracking begins after the next resolved operation.'));
   record.append(node('p','campaign-note',
    'Standing reflects operational results, not a legal finding. '+
    'Unreviewed incidents are not counted as civilian-harm-free.'));
   serviceRecord=record;
  }
  const chronicle=node('section','campaign-section campaign-chronicle');
  if(isDispatchPilot(c)){
   const dept=c.dispatchDepartment??initialDispatchDepartment();
   const standing=node('section','campaign-career-standing');
   const heading=node('div','campaign-career-standing-heading');
   heading.append(node('span','','DEPARTMENT STANDING'),node('strong','',dept.standing+'/100'));
   const track=node('div','campaign-career-standing-track');const progress=node('span');progress.style.width=dept.standing+'%';track.append(progress);
   const lastReceipt=c.history.at(-1)?.dispatchCareer;
   const tier=node('p','campaign-note',dispatchStandingTier(dept.standing));
   if(lastReceipt){const delta=lastReceipt.standingDelta;
    const change=node('span','campaign-standing-change',(delta>0?'+':'')+delta+' LAST RESPONSE');
    change.dataset.direction=delta<0?'down':delta>0?'up':'steady';tier.append(change);}
   standing.append(heading,track,tier);
   chronicle.append(standing);
   const glance=node('div','campaign-service-glance');
   const openInvestigations=new Set(c.contracts.filter(k=>k.graph&&
    (k.status==='accepted'||k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day)).map(k=>k.graph!.rootId)).size;
   for(const [label,value] of [
    ['RESPONSES COMPLETED',dept.successful+' / '+dept.responses],
    ['DOCUMENTED REVIEWS',String(dept.reviewed)],
    ['RECORDED SURRENDERS',String(dept.surrenders)],
    ['OPEN INVESTIGATIONS',String(openInvestigations)]
   ]){
    const cell=node('div');cell.append(node('small','',label),node('strong','',value));glance.append(cell);
   }
   chronicle.append(glance);
   if(dept.recognitions.length){
    const honors=node('section','campaign-career-honors');
    honors.append(node('h3','','DEPARTMENT RECOGNITION'));
    for(const recognition of dept.recognitions)honors.append(node('span','campaign-distinction',recognition));
    chronicle.append(honors);
   }
   chronicle.append(node('h2','','RESPONSE HISTORY'));
  }else chronicle.append(node('h2','','UNIT CHRONICLE'));
  {
  if(c.history.length===0)chronicle.append(node('p','campaign-note',
   'First shift · no completed responses recorded yet.'));
  const recentReports=c.history.slice(-8).reverse();
  const operationBoard=node('div','campaign-operation-board campaign-uxr-record-index');
  const renderOperation=(report:(typeof c.history)[number])=>{
   const contract=c.contracts.find(k=>k.id===report.contractId);
   const incident=historicalDispatchIncident(c,report);
   const fallback=isDispatchPilot(c)?
    'UNCLASSIFIED DISPATCH OPERATION · '+report.contractId.toUpperCase():'Operation';
   const article=node('article','campaign-operation-record');
   const heading=node('div','campaign-operation-record-heading');
   const identity=node('div','campaign-operation-record-identity');
   identity.append(node('small','','DAY '+report.day),
    node('strong','',incident?.title??(contract?
     campaignIncidentView(c,contract).title:fallback)));
   heading.append(identity,node('span','campaign-operation-outcome',report.outcome.toUpperCase()));
   article.append(heading);
   const facts=node('div','campaign-operation-facts');
   facts.append(node('span','','GRADE '+report.grade),
    node('span','',report.participatingIds.length+' OPERATORS'));
   article.append(facts);
   if(report.commandReceipt)article.append(node('p','campaign-note',commandReceiptLabel(report.commandReceipt)));
   if(report.continuationOrder)article.append(node('p','campaign-note',continuationReceiptLabel(report.continuationOrder)));
   if(report.routineAllocation&&(report.routineAllocation.ammo||report.routineAllocation.medical||report.routineAllocation.sample))article.append(node('p','campaign-note','STANDARD REPLENISHMENT · '+report.routineAllocation.ammo+' rounds · '+report.routineAllocation.medical+' medical packs'+(report.routineAllocation.sample?' · '+report.routineAllocation.sample:'')));
   if(report.replayId&&this.handlers.openCampaignReplay)article.append(button('WATCH REPLAY',
    ()=>this.handlers.openCampaignReplay?.(report.replayId!),'campaign-landing-link'));
   if(report.recoveredEvidence?.length)article.append(node('p','campaign-note',
    'RECOVERED EVIDENCE · '+recoveredEvidenceSummary(report.recoveredEvidence)));
   // Technical references and after-action evidence remain accessible
   // without forcing eight separate expanded report bodies into the log.
   const recordDetail=node('details','campaign-operation-detail');
   recordDetail.dataset.campaignDetail='operation:'+report.id;
   const recordSummary=node('summary','','OPERATION DETAILS');
   recordSummary.setAttribute('aria-label',
    'Operation details: '+(incident?.title??(contract?
     campaignIncidentView(c,contract).title:fallback))+' · DAY '+report.day);
   recordDetail.append(recordSummary);
   const involved=report.participatingIds.map(id=>
    careerPersonnelName(c,id));
   recordDetail.append(node('p','campaign-operation-participants',
    'PARTICIPATING · '+(involved.join(' · ')||'NONE RECORDED')));
   // Internal contract ID remains available to developer diagnostics.
   if(incident&&(report.dispatchForce||report.dispatchCareer)){
    const detail=node('details','campaign-operation-evidence');
    detail.append(node('summary','','AFTER-ACTION RECORD'));
    if(report.dispatchForce)detail.append(node('p','campaign-note',
     (report.dispatchForce.blueCivilianInjured+report.dispatchForce.blueCivilianDown>0?
      'CIVILIAN HARM RECORDED':'NO SQUAD CIVILIAN HARM RECORDED')+
      ' · '+report.dispatchForce.surrenders+' SURRENDERS'+
       (report.dispatchForce.blueCivilianNearMisses?' · '+report.dispatchForce.blueCivilianNearMisses+' NEAR MISSES':'')));
    if(report.dispatchCareer)detail.append(node('p','campaign-note',
     'STANDING '+(report.dispatchCareer.standingDelta>0?'+':'')+
     report.dispatchCareer.standingDelta+' → '+report.dispatchCareer.standingAfter+
     ' · SUPPORT +'+report.dispatchCareer.operatingSupport+' CR'));
    recordDetail.append(detail);
   }
   article.append(recordDetail);
   return article;
  };
  // UXR-07: chronological scan lives in compact rows. Only one complete
  // authoritative report is inspected; old history remains lazy below.
  const inspected=node('section','campaign-uxr-record-inspector');
  if(recentReports.length){
   const selected=c.history.find(report=>report.id===this.selectedRecordId);
   const initial=selected?recentReports.findIndex(report=>report.id===selected.id):-1;
   let current=initial<0?0:initial;
   const recordButtons:HTMLButtonElement[]=[];
   const inspect=(index:number)=>{
    current=index;
    const report=recentReports[current];
    if(!report)return;
    this.selectedRecordId=report.id;
    for(let i=0;i<recordButtons.length;i++)
     recordButtons[i].setAttribute('aria-current',i===current?'true':'false');
    inspected.replaceChildren(renderOperation(report));
   };
   for(let i=0;i<recentReports.length;i++){
    const report=recentReports[i];
    const contract=c.contracts.find(k=>k.id===report.contractId);
    const incident=historicalDispatchIncident(c,report);
    const title=incident?.title??(contract?
     campaignIncidentView(c,contract).title:'Operation');
    // Read-only selection uses the shared button helper and report projection.
    const record=button('',()=>inspect(i),'campaign-uxr-record-row');
    record.append(node('span','campaign-uxr-record-day','DAY '+report.day),
     node('span','campaign-uxr-record-title',title),
     node('span','campaign-uxr-record-result',
      report.outcome.toUpperCase()+' · '+report.grade));
    record.setAttribute('aria-label','Inspect day '+report.day+' · '+title+
     ' · '+report.outcome+' · grade '+report.grade);
    record.dataset.reportId=report.id;
   recordButtons.push(record);operationBoard.append(record);
   }
   chronicle.append(node('p','campaign-operation-count',
    'LATEST '+recentReports.length+' OF '+c.history.length+' RECORDED OPERATION'+
    (c.history.length===1?'':'S')),operationBoard,inspected);
   inspect(current);
   if(isDispatchPilot(c))operationBoard.classList.add('campaign-career-rail');
  }
  if(c.history.length>recentReports.length){
   const older=node('details','campaign-operation-more');
   older.dataset.campaignDetail='more-history';
   older.append(node('summary','',
    'VIEW '+(c.history.length-recentReports.length)+' EARLIER OPERATION'+
    (c.history.length-recentReports.length===1?'':'S')));
   const olderBoard=node('div','campaign-operation-board');
   older.append(olderBoard);
   // Build older cards only when requested. Large campaigns keep a light first view.
   older.addEventListener('toggle',()=>{
    if(!older.open||olderBoard.childElementCount)return;
    for(const report of c.history.slice(0,-8).reverse())
     olderBoard.append(renderOperation(report));
   });
   chronicle.append(older);
   if(isDispatchPilot(c))focusCampaignDetail(older,'EARLIER OPERATIONS');
  }
  }
  if(isDispatchPilot(c)){
   const investigation=node('details','campaign-investigation-route');
   investigation.append(node('summary','','INVESTIGATIONS'));
   const roots=c.contracts.filter(k=>k.graph?.nodeId==='opening'&&
    (k.status!=='available'&&k.status!=='accepted'||k.deadline<c.day||
     c.contracts.some(other=>other.id!==k.id&&other.graph?.rootId===k.id)));
   if(!roots.length)investigation.append(node('p','campaign-note','Connected case history appears when responses are resolved or new leads are discovered.'));
   for(const root of roots){
    const cases=c.contracts.filter(k=>k.graph?.rootId===root.id);
    const group=node('details','campaign-investigation-group');
    group.append(node('summary','',campaignIncidentView(c,root).title+
     (cases.length>1?' · '+cases.length+' REVEALED RESPONSES':'')));
    for(const k of cases){
     const row=node('article','campaign-investigation-entry');
     const status=k.responseClosure||responseIsDeferred(k,c.day)?responseScheduleLabel(k,c.day):k.status==='available'&&k.deadline<c.day?'EXPIRED':k.status.toUpperCase();
     row.append(node('strong','',campaignIncidentView(c,k).title),
      node('p','campaign-note',status+' · '+k.region));
     for(const source of k.graph?.sources??[]){
      const parent=cases.find(p=>p.id===source.contractId);
      row.append(node('p','campaign-note',(parent?campaignIncidentView(c,parent).title:'Earlier response')+
       ' — '+graphSourceNarrative(k,source,c.history.find(r=>r.contractId===source.contractId),false)));
     }
     if(this.handlers.reopenResponse&&canReopenResponse(c,k))row.append(button('REOPEN PLANNED FOLLOW-UP · 2 DAY WINDOW',()=>this.handlers.reopenResponse?.(k.id)));
     group.append(row);
    }
    investigation.append(group);
   }
   if(roots.length){
    chronicle.append(investigation);
    focusCampaignDetail(investigation,'INVESTIGATION HISTORY');
   }
   // Recent linked operations are optional, compact, and derived from real reports.
   const linked=c.contracts.filter(k=>k.followUpOf&&
    c.history.some(report=>report.contractId===k.id)).slice(-8).reverse();
   if(linked.length){
    const trail=node('details','campaign-case-history');
    trail.dataset.campaignDetail='related-cases';
    trail.append(node('summary','',
     'RELATED CASE HISTORY · '+linked.length+' RECENT OPERATION'+
     (linked.length===1?'':'S')));
    for(const operation of linked){
     const dossier=dispatchCaseDossier(c,operation);
     const report=c.history.find(row=>row.contractId===operation.id);
     const prior=dossier?.related.at(-1);
     if(operation.continuity){trail.append(node('p','campaign-note','DAY '+(report?.day??'?')+' · '+campaignIncidentView(c,operation).title+' · '+operationalLinkLabel(operation.continuity)+' · '+operationalLinkReason(operation.continuity)));continue;}
     trail.append(node('p','campaign-note',
      'DAY '+(report?.day??'?')+' · '+campaignIncidentView(c,operation).title+
      ' · '+(report?.outcome.toUpperCase()??'OUTCOME UNRECORDED')+
      ' · PRIOR: '+(prior?.title??'RECORD UNAVAILABLE')+
      ' ('+(prior?.outcome.toUpperCase()??'UNKNOWN')+')'));
    }
    chronicle.append(trail);
   }
   // A read-only comparison of reported leads and settled outcome evidence.
   // Closed by default: the primary eight-operation log stays compact.
   const closeouts=c.history.slice(-4).reverse()
    .map(report=>dispatchCaseCloseout(c,report))
    .filter((entry):entry is NonNullable<typeof entry>=>!!entry);
   if(closeouts.length){
    const notes=node('details','campaign-case-history');
    notes.dataset.campaignDetail='closeout-notes';
    notes.append(node('summary','',
     'OPERATION CLOSEOUT NOTES · '+closeouts.length+' RECENT'));
    for(const entry of closeouts){
     const item=node('div','campaign-case-closeout');
     item.append(node('strong','',
      'DAY '+entry.day+' · '+entry.title));
     item.append(node('p','campaign-note',
      'REPORTED / UNCONFIRMED · '+entry.reported));
     item.append(node('p','campaign-note',
      'RECORDED OUTCOME · '+entry.recorded));
     for(const line of entry.story.slice(1))item.append(node('p','campaign-note',line));
     item.append(node('p','campaign-note',
      'FORCE EVIDENCE · '+entry.forceEvidence));
     item.append(node('p','campaign-note',
      'CASE RELATIONSHIP · '+entry.relationship));
     notes.append(item);
    }
    chronicle.append(notes);
   }
   const awarded=c.history.slice(-8).flatMap(h=>
    h.dispatchCareer?.recognitions.map(name=>({
     id:h.id,name,day:h.day
    }))??[]);
   for(const earned of awarded.slice(-3).reverse())
    chronicle.append(node('p','campaign-note',
     'DAY '+earned.day+' · UNIT RECOGNITION: '+earned.name));
  }
  const organizationRecords=createOrganizationRecords(c);
  if(organizationRecords)chronicle.append(organizationRecords);
  const highlights=c.journal.filter(e=>
   ['wounded','first-deployment','first-success','objective','intel','down','distinction',
    'operator-missing','operator-recovered','casualty-evacuated','operator-deceased',
    'return-to-duty','restricted-duty','medical-unavailable','lasting-injury','medical-follow-up']
    .includes(e.kind)).slice(-6).reverse();
  if(highlights.length){
   const timeline=node('details','campaign-career-timeline');
   timeline.dataset.campaignDetail='personnel-milestones';
   timeline.append(node('summary','',
    'PERSONNEL MILESTONES · '+highlights.length+' RECENT · DAY '+highlights[0].day));
   const entries=node('div','campaign-career-events');
   for(const event of highlights){
    const person=c.operators.find(o=>o.id===event.operatorId);
    const item=node('article','campaign-career-event');
    item.dataset.kind=event.kind;
    const date=node('span','campaign-career-day','DAY '+event.day);
    const body=node('div','campaign-career-content');
    body.append(node('strong','',person?.callsign??event.operatorId),
     node('p','',event.detail));
    item.append(date,body);entries.append(item);
   }
   timeline.append(entries);chronicle.append(timeline);
  }
  const retirees=c.operators.filter(o=>
   o.status==='retired'||o.status==='lost');
  if(retirees.length||c.personnelArchive?.length){
   const archive=node('section','campaign-career-archive');
   archive.append(node('h3','','SERVICE ARCHIVE'));
   for(const operator of retirees){
    const record=node('article','campaign-archive-record');
    record.dataset.status=operator.status;
    const identity=node('div','campaign-archive-identity');
    const portrait=node('span','campaign-uxr-reserve-avatar',operator.callsign.slice(0,2));portrait.dataset.campaignPortrait=operator.id;
    identity.append(portrait,node('strong','',operator.serviceName??operator.callsign),
     node('span','',operator.confirmedDeathOperationId?'DECEASED · DAY '+operator.confirmedDeathDay:
      operator.missingSinceOperationId&&operator.status==='lost'?'MISSING · FATE UNCONFIRMED':operator.status.toUpperCase()));
    const metrics=node('div','campaign-archive-metrics');
    metrics.append(node('span','',operator.missions+' DEPLOYMENTS'),
     node('span','',operator.successful+' SUCCESSES'));
    record.append(identity,metrics);
    const history=node('details','campaign-inline-service');history.append(node('summary','','SERVICE RECORD'),
     node('p','campaign-note',operator.background+' · '+personnelProfile(operator).experience));
    for(const link of sharedService(c,operator.id).slice(0,3)){
     const teammate=c.operators.find(p=>p.id===link.id);
     history.append(node('p','campaign-note',(teammate?.serviceName??teammate?.callsign??link.id)+' · '+link.count+' shared operations'+(link.rescues?' · '+link.rescues+' verified recoveries':'')));
    }
    for(const event of c.journal.filter(e=>e.operatorId===operator.id).slice(-12).reverse())history.append(node('p','campaign-note','DAY '+event.day+' · '+event.detail));
    record.append(history);archive.append(record);
   }
   for(const o of c.personnelArchive??[]){const record=node('article','campaign-archive-record');record.append(node('strong','',o.serviceName??o.callsign),node('p','campaign-note',o.status.toUpperCase()+' · '+o.background+' · '+o.missions+' DEPLOYMENTS · '+o.successful+' SUCCESSES'));archive.append(record);}
   chronicle.append(archive);
  }
  if(serviceRecord)chronicle.append(serviceRecord);
  if(dispatchHQ){
   const archiveRoute=node('details','campaign-career-archive-route');
   archiveRoute.append(node('summary','','SERVICE HISTORY & DEPARTMENT'));
   for(const child of Array.from(chronicle.children)){
    if(child.matches('.campaign-career-timeline,.campaign-case-history,.campaign-career-archive,.campaign-dispatch-service')||
     child.matches('p.campaign-note')&&c.history.length)archiveRoute.append(child);
   }
   if(archiveRoute.childElementCount>1){chronicle.append(archiveRoute);focusCampaignDetail(archiveRoute,'SERVICE HISTORY',c.history.length?'page':'sheet');}

  }
  return chronicle;
  };
  const buildFooter=()=>{
  const footer=node('div','campaign-footer');
  const utilities=node('details','campaign-overview-utilities');
  utilities.dataset.campaignDetail='save-utilities';
  utilities.append(node('summary','','SAVES & OTHER MODES'));
  const utilityContent=node('div','campaign-overview-utility-content');
  utilityContent.append(
   node('p','campaign-note','INTELLIGENCE · '+rules.intel.toUpperCase()+
    ' / MAP SCALE · '+rules.scale.toUpperCase()+(c.rules?.version===2?' / QUIET NPC VARIETY · '+c.rules.encounter.ambient.toUpperCase():'')),
   button('EXPORT CAMPAIGN SAVE',this.handlers.exportSave),
   node('p','campaign-note','IMPORT CAMPAIGN SAVE'),
   this.importPicker(),
   button('QUICK PLAY (NO CAMPAIGN PROGRESS)',this.handlers.quickPlay));
  utilities.append(utilityContent);footer.append(utilities);

   return {footer,utilities};
  };
  const buildOverview=()=>{
  const buildDepartment=()=>{
   const identity=dispatchDepartmentView(c);
   const department=node('details','campaign-department-identity');
   department.dataset.campaignDetail='department-profile';
   department.append(node('summary','campaign-department-summary',
    'DEPARTMENT PROFILE · '+(c.dispatchCareerProfile?identity.standingTier:identity.standing+'/100 · '+identity.standingTier)));
   department.append(node('div','campaign-department-eyebrow',
    'DISPATCH · '+identity.organization.toUpperCase()),
    node('h3','',identity.unit),
    node('p','campaign-note',
     identity.preset+' · '+identity.period+' REFERENCE · '+
     identity.scope+' · '+identity.access));
   const service=node('div','campaign-department-facts');
   for(const [label,value] of [
    ['STANDING',c.dispatchCareerProfile?identity.standingTier:identity.standing+' / 100 · '+identity.standingTier],
    ['RESPONSES',String(identity.responses)],
    ['PROCUREMENT',identity.economy]
   ] as const){
    const entry=node('div','campaign-department-fact');
    entry.append(node('small','',label),node('strong','',value));
    service.append(entry);
   }
   department.append(service);
   const progress=node('div','campaign-department-chapter');
   progress.append(node('strong','',identity.chapterLabel),
    node('p','campaign-note',identity.chapterDetail));
   if(c.dispatchAuthorizations){progress.append(node('small','campaign-note','Personnel capacity follows earned authorizations. See Career for your next capability.'));}else if(identity.chapterGoal!==null){
    const meter=node('progress','');
    meter.max=identity.chapterGoal;meter.value=identity.chapterProgress;
    meter.setAttribute('aria-label',c.dispatchCareerProfile?'Successful operations toward next department chapter':'Completed responses toward the 2015 chapter');
    progress.append(meter,node('small','',
     identity.chapterProgress+' / '+identity.chapterGoal+' COMPLETED RESPONSES'));
   }else if(identity.chapterJustUnlocked){
    progress.append(node('small','','CHAPTER MILESTONE REACHED'));
   }
   department.append(progress);
   return department;
  };

  const openPerson=(id:string)=>{activateTab('personnel');if(validOperators.some(o=>o.id===id))selectOperator(id);};
  const detailActions:HeadquartersActions={
   review:job=>{this.selectedCaseId=job.id;this.reviewContract(job,c,'RETURN TO HQ');},
   standDown:this.handlers.standDown, recoveryBreak:this.handlers.recoveryBreak,paint:()=>this.portraits.paint(this.root,c),
   personnel:openPerson,team:()=>activateTab('personnel'),
   recruit:()=>openDepartmentRoute('personnel','recruitment'),
   rewards:()=>openDepartmentRoute('logistics','weapon-procurement'),
   supply:()=>activateTab('logistics'),cases:()=>activateTab('contracts'),
   resume:this.handlers.resumeContract,
   career:()=>{this.careerWorkspace='progression';activateTab('chronicle');this.root.querySelector<HTMLButtonElement>('#career-workspace-progression-tab')?.click();},
   record:openCareerRecord,
  };
  if(c.dispatchCareerProfile)return createCareerHeadquarters(c,detailActions);
  if(sharedOperationsWorkspaces)return createOperationsHeadquarters(c,detailActions);
  const {footer,utilities}=buildFooter();
  const overview=node('section','campaign-section campaign-overview');
  const conventional=operationsForce(c);
  if(!dispatchHQ&&!conventional)overview.append(node('h2','','OPERATIONS DASHBOARD'));
  // The first viewport describes a decision instead of showing a lone button.
  const operations=projectOperationsSummary(c);
  const availableContracts=operations.cases;
  const duty=dispatchHQ?projectDispatchDuty(c):null;
  const leadCase=duty?.lead??operations.leadCase;
  const nextCard=node('section','campaign-next-action');
  if(!conventional||accepted||leadCase)nextCard.append(node('div','campaign-next-action-eyebrow',
   accepted?'DEPLOYMENT IN PROGRESS':
    leadCase?(dispatchHQ?'NEXT ASSIGNMENT':'EARLIEST DEADLINE')+' · '+availableContracts.length+' OPEN':'NO OPEN ASSIGNMENTS'));
  if(accepted){
   const current=campaignIncidentView(c,accepted);
   nextCard.append(node('h3','',current.title),
    node('p','campaign-note',
     accepted.region+' · Assignment accepted · Return to mission planning'));
  }else{
   nextCard.append(node('h3','',
    leadCase?campaignIncidentView(c,leadCase).title:conventional?'NO OPEN ORDERS':dispatchHQ?'NO OPEN ASSIGNMENTS':'NO OPEN CONTRACTS'),
    node('p','campaign-note',leadCase?
     leadCase.region+' · '+incidentFundingLabel(c,leadCase)+' · '+(dispatchHQ?responseScheduleLabel(leadCase,c.day):'DUE DAY '+leadCase.deadline):
     dispatchHQ&&availableContracts.length?'Assignments scheduled for a later day. Review the duty calendar to recall or advance.':'No current assignments to accept. Review records or prepare the team.'));
  }
  if(dispatchHQ&&leadCase&&!accepted){
   const dossier=dispatchCaseDossier(c,leadCase);
   nextCard.append(node('p','campaign-note',dossier?.lead??campaignIncidentView(c,leadCase).description));
   if(leadCase.followUpOf){
    const prior=dossier?.related.at(-1);
    if(prior)nextCard.append(node('p','campaign-note','RELATED RESPONSE · '+prior.title));
   }
  }
  if(leadCase?.continuity&&!accepted){nextCard.append(node('p','campaign-note',operationalLinkLabel(leadCase.continuity)));if(!conventional)nextCard.append(node('p','campaign-note',operationalLinkReason(leadCase.continuity)));}
  const nextAction=accepted?
   button(conventional?'CONTINUE DEPLOYMENT':'CONTINUE DEPLOYMENT · '+campaignIncidentView(c,accepted).title.toUpperCase(),
    this.handlers.resumeContract,'campaign-primary'):
   duty?.stage==='readiness'?
    button('REVIEW TEAM READINESS',()=>activateTab('personnel'),'campaign-primary'):
   (dispatchHQ||conventional)&&leadCase?
    button(conventional?'REVIEW ORDER':'REVIEW ASSIGNMENT',()=>this.reviewContract(leadCase,c,'RETURN TO HQ'),'campaign-primary'):
   availableContracts.length?
    button('BROWSE CONTRACTS · '+availableContracts.length+' AVAILABLE',
     ()=>activateTab('contracts'),'campaign-primary'):
    button('REVIEW SQUAD & READINESS',
     ()=>activateTab('personnel'),'campaign-primary');
  nextAction.classList.add('campaign-overview-primary-action');
  nextCard.append(nextAction);
  overview.append(nextCard);
  if(dispatchHQ)overview.append(createDutyCalendar(c,detailActions));
  if(dispatchHQ)overview.append(buildDepartment());
  // UXR-03: one compact, truthful readiness summary and contextual blockers.
  const readiness=node('section','campaign-readiness campaign-uxr-readiness');
  readiness.append(node('h2','',dispatchHQ?'TEAM READINESS':'DEPLOYMENT STATUS'));
  const statusStrip=node('div','campaign-uxr-status-strip');
  for(const [value,label] of [
   [operations.ready+'/'+c.squadIds.length,'READY'],
   [String(availableContracts.length),isOperationsCareer(c)?'OPEN ORDERS':'OPEN CASES'],
   [String(c.supplies.ammo),'HQ ROUNDS'],
   [String(c.supplies.medical),'MEDICAL']
  ] as const){
   if(conventional&&label==='OPEN ORDERS')continue;
   const cell=node('div','campaign-uxr-status');
   cell.append(node('strong','',value),node('span','',label));
   statusStrip.append(cell);
  }
  if(!dispatchHQ)readiness.append(statusStrip);
  if(!operations.attention.length){
   if(dispatchHQ&&operations.ready<c.squadIds.length)
    readiness.append(node('p','campaign-note','Unavailable personnel · review Team before deployment'));
   else readiness.append(node('p','campaign-readiness-ok','TEAM READY · NO URGENT LOGISTICS ALERTS'));
  }
  for(const alert of operations.attention){
   const destination=alert.destination;
   const warning=button(alert.label,()=>activateTab(destination),'campaign-readiness-warning');
   warning.setAttribute('aria-label',alert.label+' · OPEN '+
    (destination==='personnel'?'SQUAD':'SUPPLY'));
   readiness.append(warning);
  }
  const shortcuts=node('nav','campaign-uxr-quicklinks');
  shortcuts.setAttribute('aria-label','Other HQ departments');
  for(const [tab,label] of [
   ['personnel','SQUAD'],['logistics','SUPPLY']
  ] as const)shortcuts.append(button(label,()=>activateTab(tab)));
  const workspace=node('div','campaign-overview-workspace');
  const priority=node('div','campaign-overview-priority');
  const support=node('div','campaign-overview-support');
  if(dispatchHQ){
   const shift=node('section','campaign-duty-banner');
   shift.append(node('div','campaign-duty-kicker','VERDIGRIS / DISPATCH · DAY '+c.day),
    node('h2','',duty!.title),node('p','campaign-note',duty!.detail));
   // Next assignment owns the first actionable position; duty context is secondary.
   priority.append(shift);
   const team=node('section','campaign-readiness campaign-uxr-readiness');
   team.append(node('h2','','YOUR TEAM · '+operations.ready+'/'+c.squadIds.length+' READY'),
    this.campaignTeamRail(c,id=>{
     activateTab('personnel');
     if(id&&validOperators.some(o=>o.id===id))selectOperator(id);
    }));
   const returned=projectCareerReturn(c);
   if(returned&&!accepted){
    const detail=createOperationReturn(c,returned,availableContracts,detailActions);
    priority.append(team,nextCard,detail,readiness);
   }else priority.append(team,nextCard,readiness);
   if(operations.ready===c.squadIds.length&&!operations.attention.length)readiness.hidden=true;
  }else{
   priority.append(nextCard,readiness);
   support.append(shortcuts);
  }
  const department=overview.querySelector<HTMLElement>('.campaign-department-identity');
  if(department){support.append(department);
   if(dispatchHQ&&department instanceof HTMLDetailsElement)focusCampaignDetail(department,'DEPARTMENT PROFILE','sheet');
  }
  if(dispatchHQ){
   focusCampaignDetail(utilities,'CAMPAIGN SAVES & MODES','sheet');
   const management=node('details','campaign-hq-management');
   management.append(node('summary','','DEPARTMENT & SAVES'));
   if(department)management.append(department);
   management.append(footer);support.append(management);
   focusCampaignDetail(management,'DEPARTMENT & SAVES','sheet');
  }
  workspace.append(priority,support);
  overview.append(workspace);
  if(!dispatchHQ)overview.append(footer);
  return overview;
  };
  const pending=this.preparationContractId?c.contracts.find(k=>k.id===this.preparationContractId&&k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day):undefined;
  if(!pending){this.preparationContractId=null;this.preparationCampaignId=null;this.preparationKitOperatorId=null;}
  if(this.briefingDraft&&(this.briefingDraft.campaignId!==c.id||c.activeContractId||!c.contracts.some(k=>k.id===this.briefingDraft!.contractId&&k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day)))this.briefingDraft=null;
  const registry=createCampaignWorkspaceRegistry(grid,{overview:buildOverview,personnel:buildPersonnel,contracts:buildCases,logistics:buildLogistics,chronicle:buildCareer},(section,id)=>{
   if(pending&&this.preparationContractId===pending.id&&(id==='personnel'||id==='logistics'||c.dispatchCareerProfile&&id==='contracts')){
     const returnBanner=node('div','campaign-preparation-return');
     const returnButton=button(
      'RETURN TO CASE · '+campaignIncidentView(c,pending).title,
      ()=>this.returnToBriefing(c,pending),'campaign-primary');
     returnBanner.append(returnButton);
     if(c.dispatchCareerProfile){
      const cancel=button('Cancel preparation',()=>{this.briefingDraft=null;this.preparationContractId=null;this.preparationCampaignId=null;for(const banner of grid.querySelectorAll('.campaign-preparation-return'))banner.remove();},'cxr-prep-cancel');
      returnBanner.append(cancel);
     }
     section.insertBefore(returnBanner,section.firstChild);
   }
  });
  const nav=priorNav??node('nav','campaign-tabs');
  nav.classList.toggle('campaign-career-tabs',sharedCareerNavigation);
  nav.setAttribute('role','tablist');
  nav.setAttribute('aria-label','Operations Room sections');
  const activateTab=(tab:CampaignWorkspaceId)=>{
   const started=performance.now();
   if(this.homeTab===tab)return;
   this.workspaceScroll.set(this.homeTab,{root:this.root.scrollTop,grid:grid.scrollTop});
   this.homeTab=tab;main.dataset.campaignWorkspace=tab;
   if(sharedCareerNavigation)screenTitle.textContent=operationsTitles[tab];
   else if(dispatchHQ)screenTitle.textContent=dispatchTitles[tab];
   registry.activate(tab);
   for(const trigger of nav.querySelectorAll<HTMLButtonElement>('.campaign-tab')){
    const selected=trigger.id==='campaign-tab-'+tab;
    trigger.setAttribute('aria-selected',String(selected));
    trigger.tabIndex=selected?0:-1;
   }
   const scroll=this.workspaceScroll.get(tab)??{root:0,grid:0};
   this.root.scrollTop=scroll.root;grid.scrollTop=scroll.grid;
   this.portraits.paint(this.root,c);
   recordCampaignMeasure('navigate:'+tab,performance.now()-started);
  };
  // All cross-workspace detail routes first mount their destination.
  function openDepartmentRoute(tab:CampaignWorkspaceId,route:string){
   activateTab(tab);
   const panel=registry.panels.get(tab);
   const entry=Array.from(panel?.querySelectorAll<HTMLDetailsElement>('details[data-campaign-detail]')??[]).find(el=>el.dataset.campaignDetail===route);
   if(entry&&!entry.open)entry.querySelector<HTMLElement>('summary')?.click();
   if(entry&&route==='recruitment'&&entry.classList.contains('cxr-touch-recruit'))entry.scrollIntoView({block:'start'});
  }
  this.homeNavigate=activateTab;
  if(!priorNav)nav.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const tabs=Array.from(nav.querySelectorAll<HTMLButtonElement>('.campaign-tab'));
   const current=tabs.indexOf(document.activeElement as HTMLButtonElement);
   if(current<0)return;
   const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:
    (current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
   event.preventDefault();
   tabs[next].focus({preventScroll:true});
   tabs[next].click();
  });
  // Counts come from the same campaign snapshot as the visible panel.
  // They are navigation hints, not a second contract/record source of truth.
  const openCaseCount=c.contracts.filter(k=>
   k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day).length;
  const recordedOperationCount=c.history.length;
  for(const [tab,label,accessible] of [
   ['overview',dispatchHQ||isOperationsCareer(c)?'HQ':'Ops','Overview'],['personnel',dispatchHQ||isOperationsCareer(c)?'Team':'Squad','Personnel'],
   ['contracts',isOperationsCareer(c)?'Orders':'Cases',isOperationsCareer(c)?'Orders':'Contracts'],['logistics','Supply','Logistics'],
   ['chronicle',dispatchHQ?'Career':'Records','Chronicle']
  ] as const){
   const existing=nav.querySelector<HTMLButtonElement>('#campaign-tab-'+tab);
   const visibleLabel=sharedCareerNavigation?({overview:'HQ',personnel:'Team',contracts:'Orders',logistics:'Supply',chronicle:'Records'} as const)[tab]:label;
   const trigger=existing??button(visibleLabel,()=>this.homeNavigate?.(tab),'campaign-tab');
   trigger.id='campaign-tab-'+tab;
   if(!existing&&sharedCareerNavigation)trigger.prepend(campaignNavIcon(tab));
   trigger.querySelector('.campaign-tab-count')?.remove();
   const count=sharedCareerNavigation?0:tab==='contracts'?openCaseCount:
    tab==='chronicle'&&!c.dispatchCareerProfile?recordedOperationCount:0;
   const context=tab==='contracts'?' available':
    tab==='chronicle'?' recorded operations':'';
   const accessibleLabel=sharedCareerNavigation?visibleLabel:count?accessible+' · '+count+context:accessible;
   trigger.setAttribute('aria-label',accessibleLabel);
   trigger.title=accessibleLabel;
   if(count){
    const counter=node('span','campaign-tab-count',String(count));
    counter.setAttribute('aria-hidden','true');
    trigger.append(counter);
   }
   trigger.setAttribute('role','tab');
   trigger.setAttribute('aria-selected',String(this.homeTab===tab));
   trigger.setAttribute('aria-controls','campaign-panel-'+tab);
   // One tab is in the sequential Tab order; arrows move between the others.
   trigger.tabIndex=this.homeTab===tab?0:-1;
   if(!existing)nav.append(trigger);
  }
  if(!retainedShell){main.append(grid);if(sharedCareerNavigation)main.append(nav);else main.insertBefore(nav,grid);}
  if(dispatchHQ){
   main.classList.add('campaign-cx2','campaign-cx-screen');
   if(c.dispatchCareerProfile)main.classList.add('campaign-release-c');
   (priorTop??top).classList.add('campaign-cx-status');
  }
  if(!retainedShell)this.root.append(main);
  // Preserve legacy eager layout while migrating Department Career only.
  if(!c.dispatchCareerProfile)for(const id of ['personnel','contracts','chronicle','overview','logistics'] as const)registry.ensure(id);
  main.dataset.campaignWorkspace=this.homeTab;
  registry.activate(this.homeTab);
  this.portraits.paint(this.root,c);
  // The same disclosure identities survive in-place rerenders. Native details
  // keep their own keyboard behavior; re-open only items the user had expanded.
  for(const detail of this.root.querySelectorAll<HTMLDetailsElement>(
   'details[data-campaign-detail]')){
   if(previousWorkspaceDetails.has(detail.dataset.campaignDetail??'')){
    const visibleRoute=!detail.classList.contains('campaign-focused-entry')||!detail.closest('[hidden]');
    detail.open=visibleRoute&&openWorkspaceDetails.has(detail.dataset.campaignDetail??'');
    const savedScroll=detailScroll.get(detail.dataset.campaignDetail??'');
    if(detail.open&&savedScroll!==undefined){
     // The native focused dialog opens on the asynchronous details toggle.
     // Restore its body scroll and focus only after it becomes visible.
     detail.addEventListener('toggle',()=>{
      if(!detail.open)return;
      const body=detail.querySelector<HTMLElement>(':scope > dialog[open] > .campaign-focused-body');
      if(!body)return;
      const control=focusedLabel&&Array.from(body.querySelectorAll<HTMLElement>('[aria-label]')).find(el=>el.getAttribute('aria-label')===focusedLabel&&!el.matches(':disabled'));
      if(control)control.focus({preventScroll:true});
      body.scrollTop=savedScroll;
     },{once:true});
    }
   }
  }
  const restoredScroll=wasInOperations?this.workspaceScroll.get(this.homeTab):undefined;
  this.root.scrollTop=restoredScroll?.root??0;grid.scrollTop=restoredScroll?.grid??0;
  // Purchases, treatment and assignments rebuild this view. Return keyboard
  // focus to the same named control without jumping the saved scroll position.
  if(focusedLabel){
   const restored=Array.from(this.root.querySelectorAll<HTMLElement>('[aria-label]'))
    .find(control=>control.getAttribute('aria-label')===focusedLabel&&
     !control.matches(':disabled'));
   (restored??nav.querySelector<HTMLElement>('[aria-selected="true"]'))
    ?.focus({preventScroll:true});
  }
  if(campaignPerfEnabled())recordCampaignMeasure('home',performance.now()-renderStarted,main.querySelectorAll('*').length);
  const refresh=this.refreshBriefing;this.refreshBriefing=null;
  if(refresh?.campaignId===c.id&&!c.activeContractId){
   const job=c.contracts.find(k=>k.id===refresh.contractId&&k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day);
   if(job)this.reviewContract(job,c,refresh.returnLabel);
  }
 }
 private returnToBriefing(c:CampaignState,contract:Contract){
  const returnLabel=this.preparationReturnLabel;
  this.preparationContractId=null;this.preparationCampaignId=null;
  this.preparationKitOperatorId=null;this.preparingCarry=false;
  this.selectedCaseId=contract.id;
  this.homeTab=returnLabel==='RETURN TO HQ'?'overview':'contracts';
  this.home(c);
  this.reviewContract(contract,c,returnLabel);
 }
 private armory(c:CampaignState,id:string){
  const openCarry=this.preparingCarry;
  const pending=openCarry?c.contracts.find(k=>k.id===this.preparationContractId&&k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day):undefined;
  this.homeNavigate=null;
 const issued=c.operators.find(o=>o.id===id);
 if(issued&&!hasIssuedPrimary(issued.loadout))this.weaponView=false;
  const sameOperator=this.lastArmoryRenderedId===id;
  const restoreScroll=sameOperator?this.root.scrollTop:0;
  const previousFocus=this.pendingKitFocusLabel??(this.root.contains(document.activeElement)?
    document.activeElement?.getAttribute('aria-label'):null);
  this.pendingKitFocusLabel=null;
  // The same operator keeps one preview renderer while HTML controls refresh.
  // Reuse one WebGL context when cycling personnel, updating rig content only.
  const retainOperatorPreview=!this.weaponView&&!!this.preview?.isReady();
  const retainWorkbench=this.weaponView&&!!this.workbench;
  // Preserve this operator's orbit before a deliberate personnel switch.
  if(retainWorkbench&&!sameOperator&&this.lastArmoryRenderedId&&this.workbenchCore){
   const view=this.workbench!.getViewState();
   if(view)this.weaponWorkbenchViews.set(this.lastArmoryRenderedId,{
    core:this.workbenchCore,view
   });
  }
  if(!retainOperatorPreview&&!retainWorkbench)this.disposePreview();
  else if(retainWorkbench&&this.preview){
   this.equipmentWorkspace.releasePreview();
  }
  if(!sameOperator){
   this.activeKitGroup='weapon';this.activeKitWorkspace='equipment';
   // Preserve selected equipment section when cycling squad members.
   this.previewDocked=false;
   this.selectedWorkbenchSocket=null;
  }
  this.lastArmoryRenderedId=id;
  const person=c.operators.find(o=>o.id===id);
  if(!person){this.armoryOperatorId=null;this.home(c);return;}
  // Compare two confirmed Campaign renders, not a speculative gear picker
  // choice. Only active same-operator edits produce equipment change feedback.
  const previouslyInArmory=!!this.root.querySelector('.campaign-armory-screen');
  const prior=this.lastRenderedKit;
  const changedSlots=previouslyInArmory&&sameOperator&&prior?.operatorId===id?
   LOADOUT_SLOTS.filter(slot=>prior.slots[slot]!==person.loadout.slots[slot]):[];
  const changedWeapon=previouslyInArmory&&sameOperator&&prior?.operatorId===id&&
   prior.weapon!==person.weapon;
  const gameplay=equipmentGameplaySummary(person.weapon,person.loadout,person.weaponConfiguration,person.skills.handling,memberCarriedPayload(person));
  const currentMass=gameplay.kg;
  const currentMobility=Math.round(gameplay.mobility*100);
  const committedKitChange=changedSlots.length>0||!!changedWeapon;
  const slotSnapshot={} as Record<LoadoutSlot,string>;
  for(const slot of LOADOUT_SLOTS)slotSnapshot[slot]=person.loadout.slots[slot];
  this.lastRenderedKit={
   operatorId:id,weapon:person.weapon,slots:slotSnapshot,
   mass:currentMass,mobility:currentMobility
  };
  this.disposeGallery();
  this.root.hidden=false;this.root.replaceChildren();
  const main=node('main','campaign-shell campaign-wide campaign-armory-screen');
  if(this.activeKitWorkspace==='readiness')this.activeKitWorkspace='equipment';
  main.dataset.kitWorkspace=this.activeKitWorkspace;
  main.dataset.benchSlot=this.activeBenchSlot;
  main.dataset.previewDocked=String(this.previewDocked);
  const top=node('div','campaign-head campaign-armory-head');
  const identity=node('div');
  identity.append(node('div','campaign-eyebrow','PERSONNEL / FIELD ARMORY'),
   node('h1','',person.callsign+' / EQUIPMENT'));
  top.append(button(pending?'← RETURN TO BRIEFING':'← OPERATIONS',()=>{
   this.armoryOperatorId=null;this.preparingCarry=false;
   if(pending)this.returnToBriefing(c,pending);else this.home(c);
  },'campaign-armory-back'),identity);
  main.append(top);
  const preparable=c.operators.filter(o=>o.status!=='lost'&&o.status!=='retired')
   .sort((a,b)=>{
    const ai=c.squadIds.indexOf(a.id),bi=c.squadIds.indexOf(b.id);
    return (ai<0?99:ai)-(bi<0?99:bi);
   });
  // Native iOS selects are replaced by one reusable anchored Fieldwork picker.
  // Cycling operators retains the current equipment category and view intent.
  const chooseOperator=(nextId:string)=>{
   if(nextId===id)return;
   this.armoryOperatorId=nextId;this.home(c);
  };
  const index=preparable.findIndex(o=>o.id===id);
  const compactHeader=node('div','campaign-outfitter-header-controls');
  const previous=button('‹',()=>chooseOperator(
   preparable[(index+preparable.length-1)%preparable.length].id),
   'campaign-outfitter-previous');
  previous.setAttribute('aria-label','Previous operator');
  previous.disabled=preparable.length<2;
  const next=button('›',()=>chooseOperator(
   preparable[(index+1)%preparable.length].id),
   'campaign-outfitter-next');
  next.setAttribute('aria-label','Next operator');
  next.disabled=preparable.length<2;
  const identityBox=node('div','campaign-outfitter-identity-box');
  const selectName=fieldworkSelect({label:'Choose outfitting operator',
   value:id,choices:preparable.map((o,i)=>({
    value:o.id,label:o.callsign.toUpperCase(),
    swatch:o.squadColor??SQUAD_IDENTIFICATION_COLORS[i%SQUAD_IDENTIFICATION_COLORS.length],
    hint:'OPERATOR '+String(i+1).padStart(2,'0')+' / '+
     String(preparable.length).padStart(2,'0')})),
   onChange:chooseOperator});
  selectName.classList.add('campaign-outfitter-operator-select');
  const mobileMetrics=node('span','campaign-outfitter-metrics',
   currentMass.toFixed(1)+' KG · '+currentMobility+'%');
  // Color remains separately selectable, but visually belongs to identity.
  const nameRow=node('div','campaign-outfitter-name-row');
  identityBox.append(nameRow,mobileMetrics);
  let openKitLibrary=()=>{};
  let openClothing=()=>{};
  const renameShortcut=button('✎',()=>{
   if(!rename.disabled)rename.click();
  },'campaign-outfitter-rename');
  renameShortcut.setAttribute('aria-label','Rename '+person.callsign);
  renameShortcut.disabled=!!c.activeContractId;
  const palette=[
   ['Slate blue','#88B4C8'],['Olive','#B7B57D'],
   ['Muted red','#C18F82'],['Sage','#88B89D'],
   ['Plum','#B69CC9'],['Amber','#DEB37D']
  ] as const;
  const colorPicker=fieldworkSelect({
   label:'Operator identification color',
   value:person.squadColor??SQUAD_IDENTIFICATION_COLORS[index%SQUAD_IDENTIFICATION_COLORS.length],
   choices:palette.map(([label,value])=>({label,value,swatch:value})),
   onChange:color=>this.handlers.setOperatorColor(id,color)
  });
  colorPicker.classList.add('campaign-outfitter-color');
  colorPicker.textContent='●';
  colorPicker.style.color=person.squadColor??SQUAD_IDENTIFICATION_COLORS[index%SQUAD_IDENTIFICATION_COLORS.length];
  nameRow.append(selectName,colorPicker);
  // Monochrome icons match the equipment category glyphs and avoid the
  // platform-specific colored emoji appearance on iOS.
  const headerIcon=(pathData:string)=>{
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
   svg.classList.add('campaign-outfitter-header-icon');
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',pathData);path.setAttribute('fill','none');
   path.setAttribute('stroke','currentColor');
   path.setAttribute('stroke-width','1.75');
   path.setAttribute('stroke-linecap','round');
   path.setAttribute('stroke-linejoin','round');
   svg.append(path);return svg;
  };
  const kitButton=button('',()=>openKitLibrary(),'campaign-outfitter-library-button');
  kitButton.append(headerIcon('M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z M17 21v-8H7v8 M7 3v5h8'));
  kitButton.setAttribute('aria-label','Saved kit library and squad tools');
  const clothes=button('',()=>openClothing(),'campaign-outfitter-clothing-button');
  clothes.append(headerIcon('M16 2c0 2.2-1.8 4-4 4S8 4.2 8 2L3.6 4 1 10l5 2 2-3v12h8V9l2 3 5-2-2.6-6L16 2'));
  clothes.setAttribute('aria-label','Clothing and appearance');
  compactHeader.append(previous,identityBox,next,renameShortcut,
   kitButton,clothes);
  top.append(compactHeader);
  main.append(createLoadoutSquadRail(preparable.map(o=>({
   id:o.id,name:o.callsign.toUpperCase(),
   detail:campaignQuickWeaponLabel(c,o).toUpperCase(),
   status:personnelReadiness(o,campaignDutyPolicy(c))!=='fit'?readinessLabel(o,campaignDutyPolicy(c)):
    c.squadIds.includes(o.id)?'ASSIGNED · '+campaignQuickWeaponLabel(c,o).toUpperCase():'RESERVE'
  })),id,selected=>{
   this.armoryOperatorId=selected;this.home(c);
  }));
  const grid=node('div','campaign-kit-grid');
  const summary=node('section','campaign-section campaign-kit-summary');
  summary.append(node('h2','','OPERATOR'));
  const preview=node('div','campaign-kit-preview');
  const viewToggle=button(this.weaponView?'RETURN TO OPERATOR':'INSPECT WEAPON MODEL',()=>{
   this.weaponView=!this.weaponView;this.armory(c,id);
  });
  viewToggle.disabled=!hasIssuedPrimary(person.loadout);
  summary.append(preview,node('p','campaign-note campaign-preview-hint',
   this.weaponView?'DRAG TO ROTATE · TAP A MOUNT TO SELECT ITS SLOT':
    'DRAG TO ROTATE · ARROW KEYS OR BUTTONS ALSO WORK'));
  if(!this.weaponView){
   // Visible 44px touch targets supplement dragging and keyboard orbit.
   // These alter only the preview camera, never the equipped kit.
   const orbitControls=node('div','campaign-kit-preview-controls');
   orbitControls.setAttribute('role','group');
   orbitControls.setAttribute('aria-label','Operator preview rotation');
   const left=button('LEFT 45°',()=>this.preview?.rotateBy(-45));
   const reset=button('RESET',()=>this.preview?.resetOrientation());
   const flip=button('FLIP 180°',()=>this.preview?.rotateBy(180));
   const right=button('RIGHT 45°',()=>this.preview?.rotateBy(45));
   left.setAttribute('aria-label','Rotate operator 45 degrees left');
   reset.setAttribute('aria-label','Reset operator preview angle');
   flip.setAttribute('aria-label','Turn operator 180 degrees to inspect the rear');
   right.setAttribute('aria-label','Rotate operator 45 degrees right');
   orbitControls.append(left,reset,flip,right);
   summary.append(orbitControls);
   const dock=button(this.previewDocked?'CLOSE FLOATING MODEL':'KEEP MODEL VISIBLE',()=>{
    this.previewDocked=!this.previewDocked;
    main.dataset.previewDocked=String(this.previewDocked);
    dock.textContent=this.previewDocked?'CLOSE FLOATING MODEL':'KEEP MODEL VISIBLE';
    dock.setAttribute('aria-pressed',String(this.previewDocked));
   },'campaign-kit-preview-dock-toggle');
   dock.setAttribute('aria-pressed',String(this.previewDocked));
   summary.append(dock);
  }
  const identityActions=node('div','campaign-kit-actions');
  const rename=button('EDIT CALLSIGN',async()=>{
   const name=await promptFieldworkText({
    title:'Edit operator callsign',label:'CALLSIGN',value:person.callsign,
    maxLength:24,confirmLabel:'SAVE CALLSIGN'
   });
   if(name!==null&&name!==person.callsign)this.handlers.renameOperator(id,name);
  });
  const appearance=button('APPEARANCE · OPEN STUDIO',()=>this.handlers.openStudio(id));
  rename.disabled=!!c.activeContractId;
  appearance.disabled=!!c.activeContractId;
  const arsenal=button('OPEN ARSENAL · FULL WORKBENCH',
   ()=>this.handlers.openArsenal(id),'campaign-primary campaign-kit-arsenal-launch');
  arsenal.disabled=!!c.activeContractId||!person.weaponConfiguration.build||
   (isDispatchPilot(c)&&effectiveDispatchSetup(c).equipmentScope!=='global');
  if(arsenal.disabled)arsenal.title='Arsenal restricted for this campaign or deployment';
  identityActions.append(rename,appearance);summary.append(identityActions);
  const maximum=initialArmorIntegrity(person.loadout);
  const repairCost=armorRepairCost(person);
  const firearm=c.inventory.serializedWeapons?.find(w=>w.id===person.weaponSerialId);
  const serviceCost=firearm?weaponServiceCost(firearm):0;
  const burden=carriedEquipmentSummary(person.loadout,person.weaponConfiguration,{magazine:person.magazine,reserve:person.reserve,insertedMagazineId:person.loadedMagazineId,spareMagazines:person.magazines,medicalSupplies:person.medicalSupplies});
  const stats=node('div','campaign-kit-at-a-glance');
  for(const [name,value] of [
   ['LOAD',burden.kg.toFixed(2)+' KG'],
   ['MOBILITY',Math.round(burden.mobility*100)+'%'],
   ['LOADED',(hasIssuedPrimary(person.loadout)?person.magazine:person.loadout.secondary?.loadedRounds??0)+' RDS'],
   ['RESERVE',(hasIssuedPrimary(person.loadout)?person.reserve:person.loadout.secondary?secondaryRoundTotal(person.loadout.secondary)-person.loadout.secondary.loadedRounds:0)+' RDS'],
   ['MEDICAL',String(medicalSupplyCount(person.medicalSupplies))]
  ]){
   const metric=node('div','campaign-kit-stat');
   metric.append(node('small','',name),node('strong','',value));stats.append(metric);
  }
  summary.append(stats);
  const readinessPanel=node('section','campaign-kit-readiness-panel');
  readinessPanel.setAttribute('aria-label','Readiness, resupply and maintenance');
  const singleQuote=quoteCampaignOperatorRefill(c,person.id,this.handlers.carryMode);
  if(singleQuote){
   const needs=node('section','campaign-kit-refill');
   needs.append(node('strong','','BEFORE NEXT DEPLOYMENT'),
    node('p','',
     singleQuote.roundsIssued+' / '+singleQuote.roundsWanted+' ROUNDS FROM HQ · '+
     singleQuote.medicalIssued+' / '+singleQuote.medicalWanted+' MEDICAL PACKS · '+
     singleQuote.wedgesIssued+' / '+singleQuote.wedgesWanted+' WEDGES'+utilityRefillText(singleQuote)+
     (singleQuote.roundsShort?' · '+singleQuote.roundsShort+' ROUNDS SHORT':'')+
     (singleQuote.blockedByCarry?' · CARRY SPACE LIMITED':'')));
   const actions=node('div','campaign-kit-refill-actions');
   const ammoButton=button('REFILL '+singleQuote.roundsIssued+' ROUNDS',
    ()=>this.handlers.resupply(person.id));
   ammoButton.disabled=!!c.activeContractId||singleQuote.roundsIssued<=0;
   const medicalButton=button('REISSUE '+singleQuote.medicalIssued+' MEDICAL PACK',
    ()=>this.handlers.resupplyMedical(person.id));
   medicalButton.disabled=!!c.activeContractId||singleQuote.medicalIssued<=0;
   const fieldButton=button(singleQuote.utilities?'REISSUE '+(singleQuote.wedgesIssued+singleQuote.utilities.smoke.issued+singleQuote.utilities.frag.issued+singleQuote.utilities['door-charge'].issued+singleQuote.utilities['chem-light'].issued)+' FIELD ITEMS':'REISSUE '+singleQuote.wedgesIssued+' WEDGES',
    ()=>this.handlers.resupplyField(person.id));
   fieldButton.disabled=!!c.activeContractId||
    singleQuote.wedgesIssued===0&&!(singleQuote.utilities?.smoke.issued||singleQuote.utilities?.frag.issued||singleQuote.utilities?.['door-charge'].issued||singleQuote.utilities?.['chem-light'].issued);
   actions.append(ammoButton,medicalButton,fieldButton);
   needs.append(actions);
   readinessPanel.append(needs);
  }
  if(committedKitChange){
   const feedback=node('div','campaign-kit-commit-feedback');
   feedback.setAttribute('role','status');
   feedback.setAttribute('aria-live','polite');
   const lastSlot=changedSlots[0];
   const single=changedSlots.length===1&&!changedWeapon;
   const changedName=lastSlot?
    itemDefinition(person.loadout.slots[lastSlot])?.name??lastSlot.toUpperCase():null;
   const heading=single?lastSlot.replace(/-/g,' ').toUpperCase()+' EQUIPPED':
    'KIT UPDATED · '+(changedSlots.length+(changedWeapon?1:0))+' CHANGES';
   feedback.append(node('strong','',heading),
    node('span','',single&&changedName?changedName:'Campaign equipment updated'));
   if(prior&&Math.abs(currentMass-prior.mass)>0.005){
    const delta=currentMass-prior.mass;
    feedback.append(node('small','',
     'LOAD '+(delta>0?'+':'')+delta.toFixed(2)+' KG · '+
     currentMass.toFixed(2)+' KG TOTAL'));
   }
   if(prior&&prior.mobility!==currentMobility)
    feedback.append(node('small','','MOBILITY '+prior.mobility+'% → '+currentMobility+'%'));
   summary.append(feedback);
  }
  const conditionPanel=node('div','campaign-kit-condition-panel');
  for(const [label,condition,limit] of [
   ['BODY ARMOR',person.armorCondition.torso,maximum.torso],
   ['HEAD PROTECTION',person.armorCondition.head,maximum.head]
  ] as const){
   const entry=node('div','campaign-kit-condition');
   const header=node('div','campaign-kit-condition-head');
   header.append(node('span','',label),
    node('strong','',limit>0?condition+' / '+limit+' CONDITION':'NONE EQUIPPED'));
   entry.append(header);
   const track=node('div','campaign-kit-condition-track');
   track.setAttribute('role','progressbar');
   track.setAttribute('aria-label',label+' condition');
   track.setAttribute('aria-valuemin','0');
   track.setAttribute('aria-valuemax',String(limit||1));
   track.setAttribute('aria-valuenow',String(limit?condition:0));
   const fill=node('span','campaign-kit-condition-fill');
   fill.style.width=(limit>0?Math.max(0,Math.min(100,condition/limit*100)):0)+'%';
   if(limit>0&&condition<limit)entry.dataset.condition='worn';
   track.append(fill);entry.append(track);conditionPanel.append(entry);
  }
  readinessPanel.append(conditionPanel);
  const maintenance=node('div','campaign-kit-maintenance');
  if(repairCost>0){
   const repair=button('REPAIR PROTECTION · '+repairCost+' CR',
    ()=>this.handlers.repairArmor(person.id));
   repair.disabled=!!c.activeContractId||c.funds<repairCost;
   if(repair.disabled)repair.title=c.activeContractId?
    'Locked during deployment':'Insufficient credits';
   maintenance.append(repair);
  }
  if(firearm&&serviceCost>0){
   const service=button('SERVICE WEAPON · '+serviceCost+' CR',
    ()=>this.handlers.serviceWeapon(person.id));
   service.disabled=!!c.activeContractId||c.funds<serviceCost;
   if(service.disabled)service.title=c.activeContractId?
    'Locked during deployment':'Insufficient credits';
   maintenance.append(service);
  }
  if(maintenance.childElementCount)readinessPanel.append(
   node('p','campaign-kit-service-funds','SERVICE FUNDS · '+c.funds+' CR AVAILABLE'),
   maintenance);
  const readiness=node('details','campaign-readiness-details');
  readiness.append(node('summary','','SERVICE RECORD & DETAILED READINESS'));
  const carrying=carryCapacityReport(person.loadout,person.magazines);
  const carryItems=carrying.placements.filter(p=>p.kind!=='magazine');
  if(carryItems.length)readiness.append(node('p','campaign-note',
   'PHYSICAL CARRY · '+carryItems.map(p=>p.kind.toUpperCase()+' '+
    p.location.toUpperCase()+' / '+p.accessSeconds.toFixed(2)+'s ACCESS').join(' · ')));
  readiness.append(node('p','campaign-note',
   person.background+' · '+person.trait+' · '+person.missions+' OPERATIONS'));
  readiness.append(node('p','campaign-kit-metrics','MOBILITY · '+
   (currentMobility>=96?'LIGHT':currentMobility>=87?'STANDARD':currentMobility>=78?'HEAVY':'OVERLOADED')+' · '+currentMobility+'% MOVEMENT SPEED'));
  readiness.append(node('div','campaign-kit-metrics',
   'PRIMARY · '+(hasIssuedPrimary(person.loadout)?person.weapon.toUpperCase():'NO LONG GUN')+
   '    /    MAGAZINE · '+person.magazine+
   '    /    RESERVE · '+person.reserve));
  if(firearm){
   readiness.append(node('p','campaign-kit-metrics',
    'WEAPON CONDITION · '+firearm.condition+'% · '+
    firearm.roundsFired+' ROUNDS FIRED'));
    const serialDetails=node('details','campaign-kit-serial-record');
    serialDetails.append(node('summary','','WEAPON RECORD IDENTIFIER'),
     node('p','campaign-note',firearm.id));
    readiness.append(serialDetails);
   const recent=firearm.history.slice(-3).map(e=>
    'DAY '+e.day+' '+e.kind.toUpperCase()+
    (e.rounds?' · '+e.rounds+' RDS':'')).join(' / ');
   readiness.append(node('p','campaign-note',
    'WEAPON SERVICE LOG · '+(recent||'NO RECORDED EVENTS')));
  }
  const placed=person.weapon==='shotgun'?[]:
   stageMagazines(person.magazines,person.loadout);
  const magSlots=person.weapon==='shotgun'?null:
   magazinePlacementSummary(person.magazines,person.loadout);
  if(magSlots)readiness.append(node('p','campaign-kit-metrics',
   'MAGAZINES · CHEST '+magSlots.rig+' · BELT '+magSlots.belt+
   ' · POCKET '+magSlots.pocket+' · PACK '+magSlots.backpack+
   ' · STOWED '+magSlots.overflow));
  readiness.append(node('p','campaign-note',
   'Spare magazines can be individually placed below. Chest and belt magazines reload faster; backpack and overflow retrievals take longer.'));
  readiness.append(node('p','campaign-kit-metrics',
   'ARMOR · '+person.armorCondition.torso+'/'+maximum.torso+
   '     HELMET · '+person.armorCondition.head+'/'+maximum.head));
  const capacity=kitMedicalSupplies(person.loadout);
  readiness.append(node('p','campaign-kit-metrics',
   'FIELD MEDICAL · '+medicalSupplyCount(person.medicalSupplies)+' / '+
    medicalSupplyCount(capacity)+' · HQ RESERVE '+c.supplies.medical));
  const configuration=node('details','campaign-kit-serial-record');
  configuration.append(node('summary','','TECHNICAL WEAPON CONFIGURATION'),
   node('p','campaign-kit-metrics',Object.values(person.weaponConfiguration.slots).join(' / ')));
  if(hasIssuedPrimary(person.loadout))readiness.append(configuration);
  readinessPanel.append(readiness);
  // Readiness becomes an on-demand preparation drawer, not a third
  // navigation destination or another copy of the operator profile.
  grid.append(summary);
  const editor=node('section','campaign-section campaign-kit-editor');
  const locked=!!c.activeContractId;
  const dispatchPilot=isDispatchPilot(c)&&
   effectiveDispatchSetup(c).equipmentScope!=='global';
  if(dispatchPilot)editor.append(node('p','campaign-note campaign-kit-access',
   'DISPATCH PILOT · CURATED EQUIPMENT ACCESS'));
  const presets=node('details','campaign-kit-presets');
  presets.open=this.showKitPresets;
  presets.addEventListener('toggle',()=>{this.showKitPresets=presets.open;});
  presets.append(node('summary','','SAVED KITS · '+c.kitPresets.length));
  const presetActions=node('div','campaign-kit-actions');
  const save=button('SAVE CURRENT KIT',async()=>{
   const name=await promptFieldworkText({
    title:'Save equipment preset',label:'PRESET NAME',
    value:person.callsign+' / FIELD',maxLength:32,
    confirmLabel:'SAVE PRESET'
   });
   if(name!==null)this.handlers.saveKitPreset(id,name);
  });
  save.disabled=locked||c.kitPresets.length>=24;
  presetActions.append(save);
  if(locked)save.title='Kit presets cannot change during a deployment';
  else if(c.kitPresets.length>=24)save.title='Maximum 24 saved kits';
  presets.append(presetActions);
  const kitList=node('div','campaign-kit-preset-list');
  if(!c.kitPresets.length){
   kitList.append(node('p','campaign-note',
    'No saved kits. Save this operator’s current equipment to reuse it later.'));
  }
  for(const preset of c.kitPresets){
   const quoted=quoteCampaignKitApplication(c,id,preset,this.handlers.carryMode);
   const allowed=quoted.ok;
   const available=campaignKitWeaponAvailable(c,id,preset.id);
   const card=node('article','campaign-kit-preset-card');
   const heading=node('div','campaign-kit-preset-heading');
   heading.append(node('strong','',preset.name),
    node('small','',(preset.weaponConfiguration.build?matchingFamilyPreset(preset.weaponConfiguration.build)?.name??'CUSTOM BUILD':'Saved weapon')+' · '+
     totalEquipmentMass(preset.kit,preset.weaponConfiguration).toFixed(2)+' KG'));
   const detail=node('p','campaign-kit-preset-summary',
    (itemDefinition(preset.kit.slots.head)?.name??'No headwear')+' · '+
    (itemDefinition(preset.kit.slots.armor)?.name??'No armor'));
   const eligible=allowed&&available&&!locked;
   const explanation=node('p','campaign-kit-preset-eligibility',
    locked?'LOCKED DURING DEPLOYMENT':
    !allowed?'RESTRICTED BY CAMPAIGN EQUIPMENT RULES':
    !available?'PRIMARY WEAPON NOT AVAILABLE':
    quoted.ok?'READY · '+quoted.credits+' CR · '+quoted.burden.kg.toFixed(1)+' KG · '+Math.round(quoted.burden.mobility*100)+'% MOBILITY'+Object.entries(quoted.stockDelta).map(([key,n])=>' · '+(Number(n)>0?'ISSUE ':'RETURN ')+Math.abs(Number(n))+' '+key).join(''):'UNAVAILABLE');
   if(!eligible)card.dataset.unavailable='true';
   const actions=node('div','campaign-kit-preset-actions');
   const apply=button('EQUIP KIT',()=>this.handlers.applyKitPreset(id,preset.id),
    'campaign-primary');
   apply.disabled=!eligible;
   if(!eligible)apply.title=explanation.textContent??'Kit unavailable';
   const remove=button('DELETE',async()=>{
    if(await confirmFieldworkAction({
     title:'Delete saved kit preset?',
     message:'Delete "'+preset.name+'"? This removes only the preset, never owned equipment.',
     confirmLabel:'DELETE PRESET',danger:true
    }))this.handlers.deleteKitPreset(preset.id);
   });
   remove.disabled=locked;
   actions.append(apply,remove);
   card.append(heading,detail,explanation,actions);
   kitList.append(card);
  }
  presets.append(kitList);
  presets.append(node('p','campaign-note',
   'Saved kits store equipment configurations, not duplicate weapons or stock.'));
  editor.append(node('h2','','EQUIPMENT'));
  const kitUtilities=node('details','campaign-kit-utilities');
  kitUtilities.append(node('summary','','SAVED KITS & UTILITIES'),presets);
  editor.append(kitUtilities);
  if(locked)editor.append(node('p','campaign-note','ACTIVE DEPLOYMENT · KIT CHANGES LOCKED'));
  const workspaceNav=node('nav','campaign-kit-workspace-nav');
  workspaceNav.setAttribute('aria-label','Armory workspaces');
  const workspaceButtons=new Map<'equipment'|'physical',HTMLButtonElement>();
  for(const [key,label] of [
   ['equipment','CHANGE GEAR'],['physical','ARRANGE CARRY']
  ] as const){
   const control=button(label,()=>activateWorkspace(key),'campaign-kit-workspace-tab');
   control.setAttribute('aria-current',String(this.activeKitWorkspace===key));
   workspaceButtons.set(key,control);workspaceNav.append(control);
  }
  const readyDrawer=node('details','campaign-kit-readiness-drawer');
  const readySummary=node('summary','','READINESS · LOAD '+
   currentMass.toFixed(1)+' KG · MOBILITY '+currentMobility+'%');
  readyDrawer.append(readySummary,readinessPanel);
  main.append(workspaceNav,readyDrawer);
  const categoryBar=node('div','campaign-kit-categories');
  categoryBar.setAttribute('role','tablist');
  categoryBar.setAttribute('aria-label','Equipment categories');
  const categoryTabs=new Map<QuickLoadoutGroup,HTMLButtonElement>();
  // Share the category-to-camera mapping with first-preview construction.
  const previewFocusForGroup:Record<QuickLoadoutGroup,EquipmentPreviewFocus>={
   weapon:'weapon',protection:'torso',carry:'carry',
   utilities:'carry',issued:'full'
  };
  const setCategory=(group:QuickLoadoutGroup)=>{
   this.activeKitGroup=group;
   // Category changes never silently switch editing modes.
   main.dataset.kitWorkspace=this.activeKitWorkspace;
   for(const [key,control] of workspaceButtons)
    control.setAttribute('aria-current',String(key===this.activeKitWorkspace));
   this.preview?.focusOn(previewFocusForGroup[group]);
   for(const [key,control] of categoryTabs){
    control.setAttribute('aria-selected',String(key===group));
    control.tabIndex=key===group?0:-1;
   }
   // Only pan the category rail horizontally. Calling scrollIntoView here
   // would move the entire armory vertically whenever a category changes.
   const selectedTab=categoryTabs.get(group);
   if(selectedTab){
    const rail=categoryBar.getBoundingClientRect();
    const tab=selectedTab.getBoundingClientRect();
    if(tab.left<rail.left+4||tab.right>rail.right-4){
     const target=categoryBar.scrollLeft+tab.left-rail.left-
      (categoryBar.clientWidth-tab.width)/2;
     categoryBar.scrollTo({left:Math.max(0,target),
      behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?
       'instant':'smooth'});
    }
   }
  };
  const grouped=buildQuickLoadoutGroups(editor,this.activeKitGroup,setCategory);
  const benchRows=new Map<LoadoutSlot,HTMLElement>();
  const {selectedItems}=this.equipmentWorkspace.memoryFor(id);
  const gallerySources=new Map<LoadoutSlot,HTMLSelectElement>();
  const ownedById=new Map(c.inventory.serializedWeapons?.map(w=>[w.id,w]));
  const thumbnailTarget=(slot:LoadoutSlot,itemId:string):EquipmentThumbnailTarget=>{
   if(slot!=='primary')return {kind:'gear',slot,itemId};
   if(itemId===(person.weaponSerialId??'current'))return {kind:'gear',slot,itemId:person.loadout.slots.primary};
   const serial=ownedById.get(itemId);
   return serial?{kind:'gear',slot,itemId:'primary-'+serial.platform,
    weaponConfiguration:readWeaponConfiguration({...initialWeaponConfiguration(serial.platform),build:serial.catalogBody},serial.platform)}:
    {kind:'gear',slot,itemId:'primary-none'};
  };
  let showGallery:((slot:LoadoutSlot)=>void)|null=null;
  let closeAdvanced:(()=>void)|null=null;
  const benchButtons=new Map<LoadoutSlot,HTMLButtonElement>();
  const benchNav=node('nav','campaign-kit-bench-zones');
  benchNav.setAttribute('aria-label','Choose equipment position');
  const compact=window.matchMedia?.('(max-width:620px), (max-width:920px) and (max-height:620px)').matches??false;
  const leftRail=node('div','campaign-outfitter-rail campaign-outfitter-rail-left');
  const rightRail=node('div','campaign-outfitter-rail campaign-outfitter-rail-right');
  // Monochrome icons are precise 44px targets, not projected over the rig.
  // All eight core categories are ALWAYS reachable, including hidden packs.
  const glyphs:Record<string,string>={
   primary:'M12 3v3m0 3v-3m0 3v3m0-3v3 M5 12h14 M12 5v14',
   head:'M4 17h16 M6 17v-5a6 6 0 0 1 12 0v5 M5 12h14',
   armor:'M12 2l8 4v6c0 5-3 8-8 12C7 20 4 17 4 12V6z',
   rig:'M4 5h16v15H4z M8 5v15 M16 5v15 M4 11h16',
   belt:'M3 9h18v6H3z M14 9v6 M17 11h2',
   backpack:'M7 6V5a5 5 0 0 1 10 0v1 M6 6h12v15H6z M9 11h6v4H9z',
   medical:'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
   utility:'M20 7a5 5 0 0 1-6 6l-7 7-3-3 7-7a5 5 0 0 1 6-6l-3 3 3 3z'
  };
  const buildIcon=(slot:string)=>{
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');
   svg.setAttribute('aria-hidden','true');
   svg.classList.add('campaign-outfitter-icon');
   const path=document.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',glyphs[slot]??glyphs.utility);
   path.setAttribute('fill','none');
   path.setAttribute('stroke','currentColor');
   path.setAttribute('stroke-width','1.8');
   path.setAttribute('stroke-linejoin','round');
   path.setAttribute('stroke-linecap','round');
   svg.append(path);return svg;
  };
  for(const [slot,label] of [
   ['primary','WEAPON'],['head','HEAD'],['armor','ARMOR'],
   ['rig','CHEST'],['belt','BELT'],['backpack','PACK'],
   ['medical','MEDICAL'],['utility','TOOLS']
  ] as const){
   const part=button(label,()=>selectBenchSlot(slot),'campaign-kit-bench-zone');
   part.dataset.slot=slot;
   part.setAttribute('aria-label','Inspect '+label.toLowerCase()+' equipment');
   const caption=node('span','campaign-outfitter-icon-label',label);
   part.replaceChildren(buildIcon(slot),caption);
   part.setAttribute('aria-current',String(this.activeBenchSlot===slot));
   (['primary','head','armor','rig'].includes(slot)?leftRail:rightRail).append(part);
   benchButtons.set(slot,part);
  }
  benchNav.append(leftRail,rightRail);
  if(compact)summary.append(benchNav);
  else editor.insertBefore(benchNav,grouped.group.weapon);
  const issuedMore=node('details','campaign-kit-bench-more');
  issuedMore.append(node('summary','','CLOTHING & ISSUED BASICS'));
  const issuedSlots=node('div','campaign-kit-bench-more-grid');
  for(const [slot,label] of [
   ['top','TOP'],['legs','LEGS'],['hands','HANDS'],['feet','FOOTWEAR']
  ] as const){
   const part=button(label,()=>selectBenchSlot(slot),'campaign-kit-bench-zone');
   part.dataset.slot=slot;
   part.setAttribute('aria-current',String(this.activeBenchSlot===slot));
   issuedSlots.append(part);benchButtons.set(slot,part);
  }
  issuedMore.append(issuedSlots);
  editor.insertBefore(issuedMore,grouped.group.weapon);
  const contextTitle=node('div','campaign-outfitter-context-title');
  const contextName=node('strong','',
   this.activeBenchSlot==='primary'?'WEAPON':
   this.activeBenchSlot==='rig'?'CHEST RIG':
   this.activeBenchSlot==='backpack'?'BACKPACK':
   this.activeBenchSlot.toUpperCase());
  const contextMeta=node('small','','Select equipment or place carried items');
  contextTitle.append(contextName,contextMeta);
  editor.insertBefore(contextTitle,grouped.group.weapon);
  const selectBenchSlot=(slot:LoadoutSlot,fromModel=false)=>{
   this.activeBenchSlot=slot;main.dataset.benchSlot=slot;
   this.activeKitWorkspace='equipment';
   main.dataset.kitWorkspace=compact?'unified':'equipment';
   for(const [key,control] of workspaceButtons)
    control.setAttribute('aria-current',String(key==='equipment'));
   for(const [key,control] of benchButtons)
    control.setAttribute('aria-current',String(key===slot));
   for(const [key,row] of benchRows)row.hidden=compact&&key!==slot;
   this.preview?.clearTransientSelection();
   if(compact){closeAdvanced?.();showGallery?.(slot);}
   else showGroup(loadoutGroupForSlot(slot));
   contextName.textContent=slot==='primary'?'WEAPON':
    slot==='rig'?'CHEST RIG':slot==='backpack'?'BACKPACK':
    slot==='utility'?'TOOLS':slot.toUpperCase();
   contextMeta.textContent='CURRENT EQUIPMENT · TAP TO CHANGE';
   if(slot==='backpack')this.preview?.setAzimuth(Math.PI);
   else if(Math.cos(this.preview?.getAzimuth()??.72)<-.2&&
    ['primary','head','armor','rig'].includes(slot))
    this.preview?.setAzimuth(.72);
   if(fromModel&&compact&&['top','legs','hands','feet'].includes(slot))
    issuedMore.open=true;
   // The bottom drawer alone scrolls; never move the whole screen to follow
   // a selected body part. Its content starts at the current item.
   if(compact)editor.scrollTop=0;
   this.preview?.setSelectedSlot(slot);
   this.preview?.focusOn(slot==='head'?'head':slot==='primary'?'weapon':
    slot==='armor'||slot==='rig'||slot==='top'?'torso':
    slot==='backpack'?'back':slot==='belt'||slot==='medical'||slot==='utility'?'belt':
    slot==='legs'||slot==='feet'?'legs':'full');
  };
  function showGroup(group:QuickLoadoutGroup){
   grouped.group[group].open=true;
   setCategory(group);
  }
  const activateWorkspace=(destination:'equipment'|'physical')=>{
   this.preview?.clearTransientSelection();
   contextMeta.textContent=destination==='physical'?
    'TAP AN ITEM, THEN CHOOSE A CARRY LOCATION':'CURRENT EQUIPMENT · TAP TO CHANGE';
   this.activeKitWorkspace=destination;
   main.dataset.kitWorkspace=destination;
   if(destination==='physical')showGroup('carry');
   else showGroup(loadoutGroupForSlot(this.activeBenchSlot));
   for(const [key,control] of workspaceButtons)
    control.setAttribute('aria-current',String(key===destination));
  };
  if(openCarry&&!compact)activateWorkspace('physical');
  for(const definition of QUICK_LOADOUT_GROUPS){
   const group=definition.id;
   const select=button(definition.title,()=>{
    grouped.group[group].open=true;
    setCategory(group);
   },'campaign-kit-category');
   select.setAttribute('role','tab');
   select.setAttribute('aria-controls','campaign-kit-section-'+group);
   select.setAttribute('aria-selected',String(group===this.activeKitGroup));
   select.tabIndex=group===this.activeKitGroup?0:-1;
   grouped.group[group].id='campaign-kit-section-'+group;
   grouped.group[group].setAttribute('role','tabpanel');
   grouped.group[group].setAttribute('aria-label',definition.title+' equipment');
   categoryTabs.set(group,select);
   if(group!=='carry')categoryBar.append(select);
  }
  categoryBar.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const keys:QuickLoadoutGroup[]=QUICK_LOADOUT_GROUPS.filter(g=>g.id!=='carry').map(g=>g.id);
   const index=keys.indexOf(this.activeKitGroup);
   const next=event.key==='Home'?0:event.key==='End'?keys.length-1:
    (index+(event.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
   event.preventDefault();categoryTabs.get(keys[next])?.click();
   categoryTabs.get(keys[next])?.focus({preventScroll:true});
  });
  editor.insertBefore(categoryBar,grouped.group.weapon);
  for(const slot of LOADOUT_SLOTS){
   if(slot==='tactical')continue; // Field consumables use the shared quantity and placement editor.
   const row=node('div','campaign-kit-row');
   const title=node('span','',slot.replace(/-/g,' ').toUpperCase());
   const select=node('select','campaign-select');
   select.setAttribute('aria-label','Select '+slot+' for '+person.callsign);
   if(slot==='primary'){
    const current=c.inventory.serializedWeapons?.find(w=>w.id===person.weaponSerialId);
    const currentName=!hasIssuedPrimary(person.loadout)?'No long gun':current?ownedCatalogWeaponName(current):
     (person.weaponConfiguration.build?matchingFamilyPreset(person.weaponConfiguration.build)?.name:undefined)??'Current weapon';
    const equipped=node('option','',currentName+' · EQUIPPED');
    equipped.value=hasIssuedPrimary(person.loadout)?person.weaponSerialId??'current':'primary-none';equipped.dataset.catalogName=currentName;
    equipped.dataset.catalogDetail=equipmentRoleHint(person.weapon);equipped.dataset.gameplayRole=equipmentRoleHint(person.weapon);
    select.append(equipped);
    if(hasIssuedPrimary(person.loadout)){
     const none=node('option','','None / Unequip');none.value='primary-none';none.dataset.catalogName='None / Unequip';none.dataset.catalogDetail='RETURN TO ARMORY';select.append(none);
    }
    for(const choice of catalogWeaponIssueOptions(c,id)){
     const serial=choice.serialId.split(':').at(-1)??choice.serialId;
     const option=node('option','',choice.name+' · #'+serial+' · '+choice.condition+'%');
     option.value=choice.serialId;option.disabled=!choice.enabled;
     option.dataset.catalogName=choice.name;option.dataset.catalogDetail='#'+serial+' · '+choice.condition+'%';option.dataset.gameplayRole=equipmentRoleHint(choice.platform);
     select.append(option);
    }
    const shownPresets=new Set([current?.catalogBody,...catalogWeaponIssueOptions(c,id).map(choice=>ownedById.get(choice.serialId)?.catalogBody)]
     .flatMap(body=>body?[matchingFamilyPreset(body)?.id]:[]));
    for(const quote of catalogWeaponOfferings(c)){
     if(shownPresets.has(quote.presetId))continue;
     const option=node('option','',quote.name+' · NOT ISSUED');
     option.value='catalog:'+quote.presetId;option.disabled=true;
     option.dataset.catalogName=quote.name;option.dataset.catalogDetail=quote.canPurchase?'NOT OWNED':quote.authorization;
     select.append(option);
    }
    select.value=equipped.value;
    select.addEventListener('change',()=>{
     if(select.value!==equipped.value)this.handlers.equipCatalogWeapon(id,select.value);
    });
   }else{
    for(const item of itemsForSlot(slot)){
     const option=node('option','',item.name+' · '+item.massKg.toFixed(2)+' KG');
     option.value=item.id;
     if(item.id==='backpack-panel'&&!rearCarrierMount(resolvedWardrobe(person.wardrobe,person.loadout).armorStyle))option.disabled=true;
     if(slot==='armor'&&person.loadout.slots.backpack==='backpack-panel'&&item.id!=='armor-carrier')option.disabled=true;
     if(dispatchPilot&&item.id!==person.loadout.slots[slot]&&
       !mayChooseCampaignContent(c,'equipment',item.id,slot))option.disabled=true;
     select.append(option);
    }
    select.value=person.loadout.slots[slot];
    if(slot!=='rig'&&slot!=='belt'&&slot!=='backpack')
     select.addEventListener('change',()=>this.handlers.equipGear(
      id,slot,select.value));
   }
   select.disabled=locked;
   gallerySources.set(slot,select);
   select.classList.add('campaign-kit-native-select');
   const picker=createCampaignGearPicker(select,slot.replace(/-/g,' '),
    itemId=>this.preview?.renderModelThumbnail(thumbnailTarget(slot,itemId))??null);
   picker.addEventListener('click',()=>{
    const focus:EquipmentPreviewFocus=slot==='head'?'head':
     slot==='armor'?'torso':slot==='primary'?'weapon':
     slot==='rig'||slot==='belt'||slot==='backpack'?'carry':'full';
    this.preview?.focusOn(focus);
   });
   row.append(title,select,picker);
   const selected=itemDefinition(person.loadout.slots[slot]);
   const info=node('small','campaign-kit-description',slot==='primary'?gameplay.label+' · '+gameplay.strength+' / '+gameplay.tradeoff:selected?.description??'');
   const wrap=node('div','campaign-kit-choice');
   wrap.append(row,info);
   wrap.dataset.benchSlot=slot;
   wrap.hidden=compact&&slot!==this.activeBenchSlot;
   benchRows.set(slot,wrap);
   if(slot==='rig'||slot==='belt'||slot==='backpack')
    attachCarryGearChangePreview({
     select,host:wrap,slot,kit:person.loadout,magazines:person.magazines,
     automatic:this.handlers.carryMode==='unified'?person:undefined,
     onInspect:where=>this.preview?.highlightCarryLocation(where),
     onApply:itemId=>{
      const quote=this.handlers.carryMode==='unified'?quoteUnifiedPreparation(person,{kind:'gear',slot,id:itemId}):quoteCarryGearChange(person.loadout,person.magazines,slot,itemId);
      if(!quote.ok)return;
      this.carryUndo.record(id,captureCarryUndo(person.loadout,person.magazines),
       captureCarryUndo(quote.kit,quote.magazines));
      this.handlers.equipCarryGear(id,slot,itemId);
     }
    });
   if(changedSlots.includes(slot)){
    wrap.dataset.changed='true';
    wrap.setAttribute('aria-label',slot.replace(/-/g,' ')+' changed');
   }
   grouped.field(loadoutGroupForSlot(slot)).append(wrap);
  }
  const carryUndoButton=button('UNDO LAST CARRY MOVE',()=>{
   const expected=captureCarryUndo(person.loadout,person.magazines);
   const undo=this.carryUndo.peek(id,expected,this.handlers.carryMode==='unified'?person:undefined);
   if(!undo.ok)return;
   this.carryUndo.clear(id);
   this.handlers.undoCarryGear(id,expected,undo.restore);
  },'fw-carry-undo-action');
  carryUndoButton.setAttribute('aria-label','Undo last physical carry move');
  carryUndoButton.disabled=locked||!this.carryUndo.peek(id,
   captureCarryUndo(person.loadout,person.magazines),this.handlers.carryMode==='unified'?person:undefined).ok;
  grouped.field('carry').append(carryUndoButton);
  const squadFlashReserved=c.operators.filter(o=>o.id!==id&&c.squadIds.includes(o.id))
   .reduce((count,o)=>count+fieldQuantity(
    o.loadout.fieldInventory??initialFieldInventory(o.loadout),'flashbang'),0);
  // Real physical stacks, magazines, and placement controls belong together.
  // Keep this existing validated authority outside the mobile presentation.
  const physicalEditor=createFieldGadgetEditor({
   loadout:person.loadout,magazines:person.magazines,locked,
   automatic:this.handlers.carryMode==='unified'?person:undefined,
   onInspectLocation:location=>this.preview?.highlightCarryLocation(location),
   onInspectItem:item=>{
    this.preview?.inspectCarryItem(item);
    // The model is the inspection surface. Keep the actual mount in view
    // while the user taps physical items further down a phone screen.
    if(window.matchMedia?.('(max-width:620px)').matches){
     this.previewDocked=true;main.dataset.previewDocked='true';
     const control=summary.querySelector<HTMLButtonElement>(
      '.campaign-kit-preview-dock-toggle');
     if(control){
      control.textContent='CLOSE FLOATING MODEL';
      control.setAttribute('aria-pressed','true');
     }
    }
   },
   onModelThumbnail:item=>this.preview?.renderModelThumbnail(item)??null,
   onMoveMagazine:(magazineId,to,focusLabel)=>{
    const quote=quoteOneMagazineMove(person.loadout,person.magazines,magazineId,to);
    if(!quote.ok||!quote.changed)return;
    this.carryUndo.record(id,captureCarryUndo(person.loadout,person.magazines),
     captureCarryUndo(person.loadout,quote.magazines));
    this.pendingKitFocusLabel=focusLabel??null;
    this.handlers.moveMagazine(id,magazineId,to);
   },
   maxFlash:c.squadIds.includes(id)?
    Math.max(0,c.supplies.flash-squadFlashReserved):4,
   maxWedges:c.supplies.wedges,maxSmoke:c.supplies.smoke??0,maxFrag:c.supplies.frag??0,maxCharges:c.supplies['door-charge']??0,maxMarkers:c.supplies['chem-light']??0,
   copyTargets:c.operators.filter(o=>o.id!==id&&
    o.status!=='lost'&&o.status!=='retired').map(o=>({
     id:o.id,name:o.callsign,loadout:o.loadout,magazines:o.magazines
    })),
   canUndo:!!this.fieldUndo.peek(id,
    person.loadout.fieldInventory??initialFieldInventory(person.loadout)),
   onUndo:()=>{
    const previous=this.fieldUndo.peek(id,
     person.loadout.fieldInventory??initialFieldInventory(person.loadout));
    if(!previous)return;
    this.fieldUndo.clear(id);
    this.handlers.equipFieldInventory(id,previous);
   },
   onCopyLayout:targetId=>{
    const target=c.operators.find(o=>o.id===targetId);
    if(!target)return;
    const quote=quoteCarryLayoutCopy(person.loadout,person.magazines,
     target.loadout,target.magazines);
    if(!quote.ok||!quote.changed)return;
    this.carryUndo.record(targetId,
     captureCarryUndo(target.loadout,target.magazines),
     captureCarryUndo(quote.loadout,quote.magazines));
    this.handlers.copyCarryLayout(id,targetId);
   },
   onCopy:(targetId,inventory)=>{
    const target=c.operators.find(o=>o.id===targetId);
    if(target)this.fieldUndo.record(targetId,
     target.loadout.fieldInventory??initialFieldInventory(target.loadout),inventory);
    this.handlers.copyFieldInventory(id,targetId);
   },
   onCommit:(inventory,focusLabel)=>{
     this.pendingKitFocusLabel=focusLabel??null;
     this.fieldUndo.record(id,
     person.loadout.fieldInventory??initialFieldInventory(person.loadout),inventory);
    this.handlers.equipFieldInventory(id,inventory);
   }
  });
  grouped.field('carry').append(physicalEditor);
  const workbenchEntry=node('section','campaign-kit-workbench-entry');
  workbenchEntry.append(node('strong','','MODULAR WEAPON WORKBENCH'));
  workbenchEntry.append(node('p','campaign-note',arsenal.disabled?
   locked?'Finish the active deployment to edit your weapon.':
   dispatchPilot?'Advanced weapon editing is restricted in this Dispatch campaign.':
   'This issued weapon does not have a modular workbench.':
   'Inspect the weapon and change compatible parts in the dedicated Arsenal.'));
  workbenchEntry.append(arsenal);
  if(hasIssuedPrimary(person.loadout))grouped.field('weapon').append(workbenchEntry);
  // Cosmetics have one authoritative editor: Operator Studio.
  // Campaign equipment stock, purchase costs and protection remain here.
  // The family prototype sits above legacy accessory mounts: modular body
  // pieces never masquerade as a purchased optic, light or suppressor.
  const familySelectors=new Map<FamilyPartSlot,HTMLSelectElement>();
  const familyEditor=node('details','campaign-weapon-attachments');
  const build=person.weaponConfiguration.build;
  const legacyControls=node('details','campaign-legacy-weapons');
  legacyControls.open=!build||this.weaponView||
   this.expandedClassicWeaponControls.has(id);
  legacyControls.addEventListener('toggle',()=>{
   if(legacyControls.open)this.expandedClassicWeaponControls.add(id);
   else this.expandedClassicWeaponControls.delete(id);
  });
  legacyControls.append(node('summary','','LEGACY WEAPON CONTROLS · TROUBLESHOOTING'),
   node('p','campaign-note',
    'Direct configuration remains available for unsupported weapons. Use the dedicated Arsenal for modular builds.'),
   viewToggle);
  familyEditor.open=true;
  familyEditor.append(node('summary','','WEAPON FAMILY / MODULAR FURNITURE'));
  familyEditor.append(node('p','campaign-note',
   'Select a factory model from owned armory stock, or customize compatible parts on your current weapon. Model exchanges retain both serials and their service records.'));
  const selectedFamilyPreset=build?matchingFamilyPreset(build):undefined;
  const factoryIssueChoices=campaignCatalogPresetIssueChoices(c,id);
  const factoryBrowser=createWeaponPresetBrowser({
   selectedId:selectedFamilyPreset?.id,selectedFamily:build?.family,
   availability:preset=>{
    if(locked)return 'Deployment locked';
    if(dispatchPilot&&!mayChooseCampaignContent(c,'weapon-preset',preset.id))
     return 'Not offered by Dispatch pilot';
    if(preset.id!==selectedFamilyPreset?.id&&!factoryIssueChoices.has(preset.id))
      return 'No matching owned weapon in armory';
    return null;
   },
   onSelect:presetId=>this.handlers.equipWeaponPreset(id,presetId)
  });
  familyEditor.append(factoryBrowser);
  if(build){
   familyEditor.append(node('p','campaign-kit-metrics',
    'PLATFORM · '+build.family.toUpperCase()+' · '+
    (selectedFamilyPreset?.name??'CUSTOM BUILD')));
   for(const slot of FAMILY_PART_SLOTS){
    const row=node('label','campaign-kit-row');
    const select=node('select','campaign-select');
    select.setAttribute('aria-label','Choose '+slot+' for '+person.callsign);
    const barrelLength=FAMILY_PARTS[build.parts.barrel]?.length;
    for(const part of Object.values(FAMILY_PARTS)){
     if(part.slot!==slot)continue;
      if(part.id==='fnc-mag30'&&build.parts[slot]!=='fnc-mag30')continue;
      if(part.family!==build.family&&!(slot==='magazine'&&
       build.family==='fnc'&&part.family==='ar'))continue;
     const receiverId=slot==='receiver'?part.id:build.parts.receiver;
     if(!compatibleFamilyPart(receiverId,slot,part.id,person.weapon,
       barrelLength))continue;
     const option=node('option','',part.name);
     option.value=part.id;select.append(option);
    }
    select.value=build.parts[slot];select.disabled=locked||dispatchPilot;
    select.addEventListener('focus',()=>{
     const socket=('body-'+slot) as WorkbenchSocket;
     this.selectedWorkbenchSocket=socket;
     this.workbench?.showSocketChoices(socket,select);
    });
    select.addEventListener('change',async()=>{
     const proposed=proposeFamilyPartChange(build,person.weapon,slot,select.value);
     if(!proposed.valid){select.value=build.parts[slot];return;}
     const dependent=proposed.replacements.filter(change=>change.slot!==slot);
     if(dependent.length){
      const message=dependent.map(change=>
       FAMILY_PARTS[change.from]?.name+' → '+FAMILY_PARTS[change.to]?.name).join('; ');
      if(!await confirmFieldworkAction({
       title:'Replace incompatible parts?',
       message:'Changing '+slot+' also replaces: '+message,
       confirmLabel:'APPLY CHANGES'
      })){select.value=build.parts[slot];return;}
     }
     this.handlers.equipWeaponFamilyPart(id,slot,select.value);
    });
    familySelectors.set(slot,select);
    row.append(node('span','',slot.toUpperCase()),select);
    familyEditor.append(row);
   }
  }
  legacyControls.append(familyEditor);
  const mountSelectors=new Map<WeaponAttachmentSlot,HTMLSelectElement>();
  const attachments=node('details','campaign-weapon-attachments');
  attachments.append(node('summary','','SIGHTS / RAILS / ACCESSORIES'));
  attachments.append(node('p','campaign-note',
   'Factory parts are included. Additional modules are finite workshop stock; purchase and install before deployment.'));
  for(const slot of WEAPON_ATTACHMENT_SLOTS){
   if(build&&slot==='stock')continue;
   const row=node('label','campaign-kit-row');
   const title=node('span','',slot.toUpperCase());
   const select=node('select','campaign-select');
   select.setAttribute('aria-label','Select '+slot+' for '+person.callsign);
   const current=person.weaponConfiguration.slots[slot];
   for(const part of Object.values(WEAPON_ATTACHMENTS)){
    if(part.slot!==slot||!weaponAttachmentAllowed(person.weaponConfiguration,
      slot,part.id))continue;
    const price=campaignAttachmentPrice(c,part.id),stock=c.inventory.attachments[part.id]??0;
    const suffix=price===0?' · INCLUDED':
     part.id===current?' · EQUIPPED':
     stock>0?' · STOCK '+stock:' · BUY '+price+' CR';
    const option=node('option','',part.name+suffix);
    option.value=part.id;select.append(option);
   }
   select.value=current;select.disabled=locked||dispatchPilot;
   mountSelectors.set(slot,select);
   select.addEventListener('focus',()=>{this.selectedMount=slot;
    this.selectedWorkbenchSocket=slot;
    this.workbench?.showSocketChoices(slot,select);});
   select.addEventListener('change',async()=>{
    const partId=select.value,price=campaignAttachmentPrice(c,partId);
    const stock=c.inventory.attachments[partId]??0;
    const acquire=price>0&&stock<1;
    if(acquire&&c.funds<price){
     void showFieldworkNotice('Insufficient funds',
      'You do not have enough credits for this attachment.');
     select.value=current;this.workbench?.showSocketChoices(slot,select);return;
    }
    if(acquire&&!await confirmFieldworkAction({
     title:'Purchase and install attachment?',
     message:(WEAPON_ATTACHMENTS[partId]?.name??partId)+
      ' costs '+price+' credits. Confirm this armory purchase.',
     confirmLabel:'BUY & INSTALL'
    })){
     select.value=current;this.workbench?.showSocketChoices(slot,select);return;
    }
    this.handlers.equipAttachment(id,slot,partId,acquire);
   });
   row.append(title,select);attachments.append(row);
  }
  const gun=resolveWeaponAssembly(person.weaponConfiguration);
  attachments.append(node('p','campaign-kit-metrics',
   'WEAPON MASS · '+gun.massKg.toFixed(2)+' KG · BALANCE '+gun.balanceX.toFixed(1)+
   ' · MUZZLE EXTENSION '+(gun.muzzleX-19.5).toFixed(1)));
  legacyControls.append(attachments);
  if(hasIssuedPrimary(person.loadout))grouped.field('weapon').append(legacyControls);
  if(placed.length){
   const magazines=node('details','campaign-magazines');
   magazines.append(node('summary','','MAGAZINE LOCATIONS · '+placed.length));
   magazines.append(node('p','campaign-note',
    'Each magazine is a real saved item. Change its location; the system will enforce available pouch capacity.'));
   const capacity=magazineSpace(person.loadout);
   const locations:MagazineLocation[]=['rig','belt','pocket','backpack','overflow'];
   for(const [i,mag] of placed.entries()){
    const row=node('label','campaign-kit-row campaign-kit-choice');
    row.append(node('span','', 'MAG '+String(i+1).padStart(2,'0')+
     ' · '+mag.rounds+' RDS'));
    const picker=node('select','campaign-select');
    picker.setAttribute('aria-label','Carry magazine '+(i+1)+' for '+person.callsign);
    for(const loc of locations){
     const count=placed.filter(m=>m.location===loc).length;
     const available=loc==='overflow'||loc===mag.location||count<capacity[loc];
     const opt=node('option','',loc.toUpperCase());
     opt.value=loc;opt.disabled=!available;picker.append(opt);
    }
    picker.value=mag.location;
    picker.disabled=locked;
    picker.addEventListener('change',()=>this.handlers.moveMagazine(
     id,mag.id,picker.value as MagazineLocation));
    row.append(picker);magazines.append(row);
   }
   // Advanced legacy picker stays reachable without duplicating the
   // primary physical-magazine board inside Physical Carry.
   kitUtilities.append(magazines);
  }
  // R3: Mobile has no workspaces, secondary picker or group navigation.
  // Retain existing source controls OFFSCREEN to preserve save/stock handlers;
  // the visible surface is a single direct-action gallery.
  if(compact){
   // Remove the old two-mode selector entirely from the mobile tree.
   workspaceNav.remove();
   const legacy=node('div','fw-outfitter-legacy');
   legacy.hidden=true;
   legacy.replaceChildren(...Array.from(editor.childNodes));
   editor.append(legacy);
   const advanced=node('section','fw-outfitter-advanced');
   advanced.hidden=true;
   const advancedHead=node('div','fw-outfitter-advanced-head');
   const advancedClose=button('‹ BACK TO EQUIPMENT',()=>{
    advanced.hidden=true;galleryRoot.hidden=false;
   });
   advancedHead.append(advancedClose);
   advanced.append(advancedHead);
   // Save/apply presets have a dedicated header shortcut, not a More tab.
   presets.open=true;
   advanced.append(presets);
   const otherDetails=node('details','campaign-outfitter-squad-tools');
   otherDetails.append(node('summary','','SQUAD LOGISTICS / AUTO PACK'));
   otherDetails.append(kitUtilities);
   advanced.append(otherDetails);
   const physicalAdvanced=physicalEditor.querySelector<HTMLElement>(
    '.fw-field-inventory-advanced');
   advanced.append(issuedMore);
   editor.append(advanced);
   // Separate carry from saved kits: one editor with one clear destination.
   const carryPanel=node('section','fw-outfitter-advanced fw-outfitter-carry-panel');
   carryPanel.hidden=true;
   const carryBack=button('‹ BACK TO EQUIPMENT',()=>{
    carryPanel.hidden=true;galleryRoot.hidden=false;
   },'fw-outfitter-carry-back');
   carryPanel.append(carryBack,physicalEditor);
   if(physicalAdvanced)carryPanel.append(physicalAdvanced);
   editor.append(carryPanel);
   const galleryRoot=node('div','fw-outfitter-main');
   editor.append(galleryRoot);
   const showCarry=()=>{galleryRoot.hidden=true;advanced.hidden=true;carryPanel.hidden=false;};
   closeAdvanced=()=>{
    advanced.hidden=true;carryPanel.hidden=true;galleryRoot.hidden=false;
   };
   openKitLibrary=()=>{
    galleryRoot.hidden=true;carryPanel.hidden=true;advanced.hidden=false;
   };
   openClothing=()=>{selectBenchSlot('top');};
   const gallery=this.equipmentWorkspace.mountGallery(id,{
    host:galleryRoot,sources:gallerySources,kit:person.loadout,weaponConfiguration:person.weaponConfiguration,handling:person.skills.handling,
    magazines:person.magazines,payload:memberCarriedPayload(person),locked,
    renderModel:(slot,itemId,valid)=>this.preview?.renderModelThumbnailAsync(thumbnailTarget(slot,itemId),valid)??null,
    onAutoPack:()=>{
     const button=[...physicalEditor.querySelectorAll<HTMLButtonElement>('button')]
      .find(button=>button.textContent?.trim()==='AUTO PACK');
     if(button&&!button.disabled)button.click();
    },
    onSelectCategory:slot=>selectBenchSlot(slot),
    onInspect:(slot,itemId)=>this.preview?.selectItemDot(
     itemId?{kind:'gear',slot,itemId:slot==='primary'?person.loadout.slots.primary:itemId}:null),
    onEquip:(slot,itemId)=>{
     const original=gallerySources.get(slot);
     if(!original||original.disabled||
      original.querySelector<HTMLOptionElement>(
       'option[value="'+CSS.escape(itemId)+'"]')?.disabled)return;
     if(['rig','belt','backpack'].includes(slot)){
      const carrySlot=slot as CarryGearSlot;
      const quote=quoteCarryGearChange(person.loadout,person.magazines,
       carrySlot,itemId);
      if(!quote.ok||!quote.changed)return;
      this.carryUndo.record(id,captureCarryUndo(person.loadout,person.magazines),
       captureCarryUndo(quote.kit,quote.magazines));
      this.handlers.equipCarryGear(id,carrySlot,itemId);
     }else{
      original.value=itemId;
      original.dispatchEvent(new Event('change',{bubbles:true}));
     }
    },
    onArsenal:()=>{if(!arsenal.disabled)this.handlers.openArsenal(id);},
    arsenalDisabled:arsenal.disabled,
    onAdvanced:showCarry
   });
   if(openCarry)showCarry();
   showGallery=slot=>gallery.show(slot);
   gallery.show(this.activeBenchSlot);
   main.dataset.kitWorkspace='unified';
  }
  grid.append(editor);main.append(grid);
  this.root.append(main);
  if(openCarry){physicalEditor.tabIndex=-1;physicalEditor.focus({preventScroll:true});}
  if(this.weaponView){
   const onSocket=(socket:WorkbenchSocket)=>{
    const bodyPart=socket.startsWith('body-')?
     socket.slice(5) as FamilyPartSlot:null;
    const select=bodyPart?familySelectors.get(bodyPart):
     mountSelectors.get(socket as WeaponAttachmentSlot);
    if(!select)return;
    this.selectedWorkbenchSocket=socket;
    legacyControls.open=true;
    if(bodyPart)familyEditor.open=true;
    else{attachments.open=true;this.selectedMount=socket as WeaponAttachmentSlot;}
    // Preserve Campaign stock/purchase authority on the NEW select handler.
    this.workbench?.showSocketChoices(socket,select);
   };
   const core=person.weapon+'|'+(person.weaponConfiguration.build?.parts.receiver??'legacy')+
    '|'+(person.weaponConfiguration.build?.parts.barrel??'none');
   const previousWorkbenchCore=this.workbenchCore;
   const visualKey=JSON.stringify(person.weaponConfiguration);
   const refreshGeometry=!this.workbench||!sameOperator||
    this.workbenchVisualKey!==visualKey;
   if(this.workbench){
    if(refreshGeometry&&sameOperator&&this.workbenchCore===core){
     const view=this.workbench.getViewState();
     if(view)this.weaponWorkbenchViews.set(id,{core,view});
    }
    this.workbench.attachHost(preview,onSocket);
    if(refreshGeometry)this.workbench.setConfiguration(person.weaponConfiguration);
   }else this.workbench=new WeaponWorkbenchPreview(
    preview,person.weaponConfiguration,onSocket);
   this.workbenchCore=core;this.workbenchVisualKey=visualKey;
   const savedView=this.weaponWorkbenchViews.get(id);
   if(refreshGeometry){
    if(savedView?.core===core)this.workbench.restoreViewState(savedView.view);
    else if(previousWorkbenchCore&&
     (!sameOperator||previousWorkbenchCore!==core))
     this.workbench.resetViewState();
   }
   const remembered=this.selectedWorkbenchSocket;
   const savedSelect=remembered?.startsWith('body-')?
    familySelectors.get(remembered.slice(5) as FamilyPartSlot):
    remembered?mountSelectors.get(remembered as WeaponAttachmentSlot):undefined;
   if(remembered&&savedSelect)
    this.workbench.showSocketChoices(remembered,savedSelect);
   else this.workbench.setActiveSlot(build?'body-receiver':this.selectedMount,false);
  }else{
   this.equipmentWorkspace.mountPreview(preview,person,
    previewFocusForGroup[this.activeKitGroup],this.operatorViewAngles.get(id));
   // Operator geometry is the primary edit target; direct body-zone
   // buttons provide a precise fallback on small screens and for keyboard.
   this.preview?.setOnTapSlot(slot=>selectBenchSlot(slot,true));
   this.preview?.setSelectedSlot(this.activeBenchSlot,false);
   this.preview?.setWeaponPresentation(this.inspectionWeaponVisible);
   if(this.preview)this.preview.onWeaponVisibilityChange=held=>{
    this.inspectionWeaponVisible=held;
   };
   if(compact){
    const card=selectedItems.get(this.activeBenchSlot);
    if(card&&person.loadout.slots[this.activeBenchSlot]===card)
     this.preview?.selectItemDot({
      kind:'gear',slot:this.activeBenchSlot,itemId:card
     });
   }
   // No inert orbit buttons if a device cannot initialize WebGL.
   if(!this.preview?.isReady())
    for(const control of summary.querySelectorAll<HTMLButtonElement>(
     '.campaign-kit-preview-controls button'))control.disabled=true;
  }
  this.root.scrollTop=restoreScroll;
  if(previousFocus){
   const restored=Array.from(this.root.querySelectorAll<HTMLElement>('[aria-label]'))
    .find(el=>el.getAttribute('aria-label')===previousFocus);
   restored?.focus({preventScroll:true});
  }
 }
 private importPicker(slot:CampaignSlot=this.currentSlot){
  const input=node('input','campaign-import');
  input.type='file';input.accept='.json,application/json';
  input.setAttribute('aria-label','Import '+slot+' campaign JSON save');
  input.addEventListener('change',()=>{
   const file=input.files?.[0];
   if(!file)return;
   void file.text().then(raw=>this.handlers.importSave(raw,slot))
    .catch(()=>{void showFieldworkNotice('Import failed',
     'Could not read the selected campaign save file.');});
  });
  return input;
 }
 private contract(c:Contract,campaign:CampaignState){
  const view=campaignIncidentView(campaign,c);
  const dossier=dispatchCaseDossier(campaign,c);
  const card=node('article','campaign-contract');
  const head=node('div','campaign-contract-head');
  const identity=node('div','campaign-contract-identity');
  identity.append(node('strong','',view.title));
  // Technical case references are discoverable under CASE INFORMATION.
  const risk=node('span','campaign-contract-risk',
   ['','LOW','MODERATE','HIGH'][c.risk]+' RISK');
  risk.dataset.level=String(c.risk);
  head.append(identity,risk);card.append(head);
  // One grid item owns both metadata lines so explicit card rows cannot overlap.
  const location=node('div','campaign-contract-location');
  location.append(node('div','campaign-contract-address',c.region+((c.assignment??c.dispatchCase)?' · '+(c.assignment??c.dispatchCase)!.archetype.replace(/-/g,' '):'')));
  const conditions=contractEnvironment(c,campaignEnemyContext('mission',campaign));
  const environment=node('div','campaign-contract-environment',operationEnvironmentLabel(conditions));
  if(campaign.dispatchCareerProfile){environment.prepend(campaignNavIcon('environment'));location.querySelector('.campaign-contract-address')?.prepend(campaignNavIcon('site'));}
  location.append(environment);
  if(c.dispatchCase?.careerBand!==undefined)location.append(node('small','campaign-note',CAREER_CASE_BANDS[c.dispatchCase.careerBand].label+' · '+mapSizeLabel(c.scale)+' site'));
  if(c.assignment)location.append(node('small','campaign-note',mapSizeLabel(c.scale)+' site · '+c.assignment.band+' assignment'));
  card.append(location);
  // Keep contract choice concise. The actionable comparison facts remain
  // visible; technical reference, incident text and prior-response specifics
  // are available without committing to a briefing.
  if(c.followUpOf)card.append(node('div','campaign-contract-related',
   c.continuity?operationalLinkLabel(c.continuity):dossier?.relatedLabel??'FOLLOW-UP OPERATION'));
  const intelligence=node('details','campaign-contract-intelligence');
  intelligence.dataset.campaignDetail='case:'+c.id;
  const caseSummary=node('summary','',isDispatchPilot(campaign)?'INTELLIGENCE & DETAILS':'CASE INFORMATION');
  caseSummary.setAttribute('aria-label','Case information: '+view.title+' · '+c.region);
  intelligence.append(caseSummary);
  if(isDispatchPilot(campaign)){
   if(dossier){
    intelligence.append(node('p','campaign-contract-reported-lead',dossier.lead));
    const objective=node('div','campaign-case-objective');
    objective.append(node('small','','OBJECTIVE'),node('strong','',dossier.objective));
    intelligence.append(objective);
    intelligence.append(node('p','campaign-note',dossier.intelligence));
   }else intelligence.append(node('p','campaign-contract-description',view.description));
  }else intelligence.append(node('p','campaign-contract-description',view.description));
  if(c.continuity&&c.status==='available'&&!campaign.activeContractId&&this.handlers.declineContinuation){
   const decline=button('Decline optional follow-up',async()=>{
    if(await confirmFieldworkAction({title:'Decline follow-up?',message:'Close this optional order. Your other assignments and command confidence are unchanged.',confirmLabel:'DECLINE'}))this.handlers.declineContinuation?.(c.id);
   });intelligence.append(decline);
  }
  if(c.followUpOf){
   const last=dossier?.related.at(-1);
   if(last&&last.outcome!=='unknown')
    intelligence.append(node('p','campaign-contract-prior',
     'PRIOR RESPONSE · '+last.title+' · '+last.outcome.toUpperCase()));
  }
  if(isDispatchPilot(campaign))card.classList.add('campaign-incident-card');
  card.append(intelligence);
  const terms=node('div','campaign-contract-terms');
  const reward=node('div','campaign-contract-term');
  reward.append(node('small','','REWARD'),node('strong','',incidentFundingLabel(campaign,c)));
  const deadline=node('div','campaign-contract-term');
  const daysLeft=Math.max(0,c.deadline-campaign.day);
  const dueLabel=responseIsDeferred(c,campaign.day)?'SCHEDULED DAY '+c.deferredUntil:c.responseTiming==='immediate'?'RESPOND NOW':daysLeft===0?'DUE TODAY':
   daysLeft===1?'1 DAY LEFT':daysLeft+' DAYS LEFT';
  const due=node('small','campaign-contract-due'+
   (daysLeft<=1?' is-urgent':''),dueLabel);
  deadline.append(node('small','',c.responseTiming==='immediate'?'EMERGENCY':c.responseTiming==='urgent'?'URGENT':c.responseTiming==='planned'?'PLANNED':'DEADLINE'),node('strong','','DAY '+c.deadline),due);
  terms.append(reward,deadline);card.append(terms);
  if(isDispatchPilot(campaign)&&responseIsDeferred(c,campaign.day))card.append(node('p','campaign-note','Deferred · original deadline retained. Recall from the briefing to respond sooner.'));
  const objectiveLevel=contractObjectiveIntel(c);
  const intelControls=isDispatchPilot(campaign)?node('div','campaign-case-intel-actions'):card;
  const objectiveControls=isDispatchPilot(campaign)?node('section','campaign-intel-group'):intelControls;
  const threatControls=isDispatchPilot(campaign)?node('section','campaign-intel-group'):intelControls;
  if(isDispatchPilot(campaign)){
   intelligence.append(node('p','campaign-note',campaignIntelBalance(campaign,c.id)+' RELATED EVIDENCE AVAILABLE FOR ANALYSIS'));
   intelligence.append(intelControls);intelControls.append(objectiveControls,threatControls);
  }
  if(isDispatchPilot(campaign)){
   const objectiveFact=node('div','campaign-intel-fact');
   objectiveFact.dataset.certainty=objectiveLevel;
   objectiveFact.append(node('span','','Objective location'),node('strong','',objectiveLevel.toUpperCase()));
   objectiveControls.append(objectiveFact);
  }else intelControls.append(node('p','campaign-note',
   'OBJECTIVE INTEL · '+objectiveLevel.toUpperCase()+
   (c.followUpOf?' · LINKED CASE LEAD':'')));
  const cost=objectiveLevel==='unknown'?1:objectiveLevel==='approximate'?2:0;
  if(cost&&c.status==='available'&&!responseIsQueued(c)&&!campaign.activeContractId){
   const recon=button((isDispatchPilot(campaign)?(objectiveLevel==='unknown'?'NARROW SEARCH AREA':'CONFIRM OBJECTIVE ROOM'):'RECON + '+(objectiveLevel==='unknown'?
    'APPROXIMATE AREA':'CONFIRMED ROOM'))+' · '+cost+(operationsForce(campaign)?' SUPPORT':' INTEL'),
    ()=>{this.selectedCaseId=c.id;this.handlers.reconContract(c.id);});
   recon.disabled=campaignIntelBalance(campaign,c.id)<cost;
   recon.title=(operationsForce(campaign)?'RECON SUPPORT: ':'RELATED EVIDENCE: ')+campaignIntelBalance(campaign,c.id);
   recon.setAttribute('aria-label','Improve objective intelligence for '+view.title+' · '+cost+' intel');
   objectiveControls.append(recon);
  }
  const threatLevel=contractThreatIntel(c);
  if(isDispatchPilot(campaign)){
   const threatFact=node('div','campaign-intel-fact');
   threatFact.dataset.certainty=threatLevel==='high'?'detailed':threatLevel==='medium'?'approximate':'unknown';
   threatFact.append(node('span','','Threat intelligence'),node('strong','',({low:'LIMITED',medium:'PARTIAL',high:'DETAILED'} as const)[threatLevel]));
   threatControls.append(threatFact);
  }else intelControls.append(node('p','campaign-note','THREAT INTEL · '+threatLevel.toUpperCase()));
  if(threatLevel!=='high'&&c.status==='available'&&!responseIsQueued(c)&&!campaign.activeContractId&&this.handlers.researchThreat){
   const cost=threatLevel==='low'?1:2;
   const research=button((operationsForce(campaign)?'COMMISSION '+(threatLevel==='low'?'CURRENT AFFILIATION REPORT':'DETAILED CURRENT REPORT'):isDispatchPilot(campaign)?'RESEARCH '+(threatLevel==='low'?'AFFILIATION':'EXPERIENCE & EQUIPMENT'):'RESEARCH + '+(threatLevel==='low'?'AFFILIATION':'EXPERIENCE & EQUIPMENT'))+' · '+cost+(operationsForce(campaign)?' SUPPORT':' INTEL'),
    ()=>{this.selectedCaseId=c.id;this.handlers.researchThreat?.(c.id);});
   research.disabled=campaignIntelBalance(campaign,c.id)<cost;
   research.setAttribute('aria-label','Research threat intelligence for '+view.title+' · '+cost+' intel');
   threatControls.append(research);
  }
  card.append(button(isDispatchPilot(campaign)?'REVIEW ASSIGNMENT':'REVIEW DEPLOYMENT',()=>{this.selectedCaseId=c.id;this.reviewContract(c,campaign);},
   'campaign-primary campaign-contract-review'));
  return card;
 }
 /** Review only information the contract already reveals. Acceptance is a separate action. */
 private reviewContract(contract:Contract,campaign:CampaignState,returnLabel='RETURN TO CONTRACTS'){
  const career=!!campaign.dispatchCareerProfile;
  const operations=isOperationsCareer(campaign);
  const sharedIntelligence=career||operations;
  if(sharedIntelligence&&campaign.activeContractId)return;
  if(sharedIntelligence)this.closeCareerBriefing?.();
  if(sharedIntelligence&&this.preparationContractId){this.preparationContractId=null;this.preparationCampaignId=null;for(const banner of this.root.querySelectorAll('.campaign-preparation-return'))banner.remove();}
  const restored=sharedIntelligence&&this.briefingDraft?.campaignId===campaign.id&&this.briefingDraft.contractId===contract.id?this.briefingDraft:null;
  this.briefingDraft=null;
  const view=campaignIncidentView(campaign,contract);
  const dossier=dispatchCaseDossier(campaign,contract);
  const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overlay=node('div','campaign-preflight-backdrop');
  const panel=node('section','campaign-preflight fw-sheet');
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  const heading=node('h2','',view.title);
  heading.id='campaign-preflight-title';
  panel.setAttribute('aria-labelledby',heading.id);
  const dispatch=isDispatchPilot(campaign);
  const duty=campaignDutyPolicy(campaign);
  panel.append(node('div','campaign-eyebrow',dispatch?'DISPATCH / ASSIGNMENT BRIEFING':view.category+' / PREDEPLOYMENT REVIEW'),heading);
  if(dispatch||operations)panel.classList.add('campaign-preflight-compact','campaign-hierarchy-briefing');
  if(sharedIntelligence)panel.classList.add('cxr-briefing','cxr-mission-briefing');

  const info=node('div','campaign-preflight-fields');
  const primaryInfo=node('div','campaign-preflight-primary');
  const add=(label:string,value:string,primary=false)=>{
   const section=node('div','campaign-preflight-field');
   if((dispatch||operations)&&primary)section.dataset.briefingRole=
    label.startsWith('SITUATION')||label==='COMPLICATION'?'situation':label==='OBJECTIVE'?'objective':'intelligence';
   section.append(node('span','',label),node('p','',value));
   (primary?primaryInfo:info).append(section);
  };
  const objectiveLevel=contractObjectiveIntel(contract);
  const threatLevel=contractThreatIntel(contract);
  const objectiveContext={
   unknown:'Objective location unknown',
   approximate:'Exact room unknown',
   confirmed:'Objective room confirmed'
  }[objectiveLevel];
  const threatContext={low:'Opposition unconfirmed',medium:'Possible affiliation reported',high:'Detailed threat report available'}[threatLevel];
  if(operations){
   const brief=operationsMissionBrief(contract.kind,contractObjectiveIntel(contract),!!contract.recoveryOperatorId);
   add('OBJECTIVE',brief.objective,true);
   add('Mission details',brief.complication);
   const report=publicNarrativeFacts(contract)?.report;
   if(report?.lead)add('REPORTED LEAD',report.lead);
  }else if(dossier){
   add('SITUATION · REPORTED',dossier.lead,!sharedIntelligence);
   add('OBJECTIVE',dossier.objective,true);
   add('INTELLIGENCE',dossier.intelligence,!sharedIntelligence);
   // Context is distinct from the reported lead; repeated objective/scale prose is not.
   if(dossier.context&&dossier.context!==dossier.lead)add('CONTEXT',dossier.context);
  }else add('OBJECTIVE',view.description,true);
  const conditions=contractEnvironment(contract,campaignEnemyContext('mission',campaign));
  if(!sharedIntelligence)add('CONDITIONS',operationEnvironmentLabel(conditions)+'. Interior lighting may vary.',true);
  const graphLocation=graphLocationLabel(contract);
  if(!dispatch){
   if(graphLocation)add('REPORTED LOCATION',graphLocation);
   if(!sharedIntelligence){
    add('ASSIGNMENT',contract.kind.replace(/-/g,' ').toUpperCase());
    add('LOCATION',contract.region);
    add('RISK',['','LOW','MODERATE','HIGH'][contract.risk]);
    add('REWARD / DEADLINE',incidentFundingLabel(campaign,contract)+' · DAY '+contract.deadline);
   }
  }
  if(contract.recoveryOperatorId){
   const patient=campaign.operators.find(o=>o.id===contract.recoveryOperatorId);
   add('MISSING OPERATOR',
    (patient?.callsign??'UNKNOWN')+
    ' · MUST DRAG OR CARRY TO EXTRACTION · MEDICAL FATE UNCONFIRMED');
  }
  if(!sharedIntelligence)add('OBJECTIVE WHEREABOUTS',({
   unknown:'Unknown · team must search the building',
   approximate:'Approximate section · several possible rooms',
   confirmed:'Confirmed objective room · exact marker authorized'
  } as const)[contractObjectiveIntel(contract)]);
  if(!sharedIntelligence)add('THREAT REPORT',({low:'Unconfirmed affiliation',medium:'Possible affiliation',high:'Affiliation, experience and issued equipment assessment'} as const)[contractThreatIntel(contract)]);
  if(!dossier&&!operations)add('INTELLIGENCE',{
   unknown:'Site layout and threats are unknown until discovered',
   scouted:'Exterior intelligence available; interior remains uncertain',
   'floor-plan':'Floor plan known; hostile positions remain unknown'
  }[contract.intel]);
  if(dossier){
   if(contract.followUpOf){
    add('RELATED RESPONSE HISTORY',dossier.related.length?
     dossier.related.map(row=>row.title+' · '+
      (row.outcome==='unknown'?'RECORD UNAVAILABLE':
       row.outcome==='unrecorded'?'OUTCOME UNRECORDED':
       row.outcome.toUpperCase()+(row.grade?' · '+row.grade:'')))
      .join(' / '):'Earlier link unavailable');
   }
  }
  const historical=contract.continuity?assignmentHistoricalReports(campaign,contract):[];
  if(sharedIntelligence&&contract.continuity)add('How this order was linked',operationalLinkReason(contract.continuity));
  if(!sharedIntelligence)
   for(const report of historical)add('PRIOR '+report.category.toUpperCase()+' · '+report.confidence.toUpperCase(),report.text);
  const window=responseWindowView(contract,campaign.day);
  const caseFacts=node('div','campaign-preflight-keyfacts');
  if(contract.continuity)caseFacts.append(node('p','campaign-note',operationalLinkLabel(contract.continuity)),node('p','campaign-note',operationalLinkReason(contract.continuity)));
  for(const [label,value] of [
   ['AREA',contract.region],
   ['RISK',['','LOW','MODERATE','HIGH'][contract.risk]],
   [campaign.dispatchAuthorizations?'FUNDING':'REWARD',incidentFundingLabel(campaign,contract)],
   ['DEADLINE',dispatch?window.label+' · '+window.due:'DAY '+contract.deadline]
  ] as const){
   const fact=node('div','campaign-preflight-keyfact');
   if(dispatch){fact.dataset.fact=label.toLowerCase();
    if(label==='RISK')fact.dataset.level=String(contract.risk);
    if(label==='DEADLINE'&&contract.deadline-campaign.day<=1)fact.dataset.urgent='true';}
   fact.append(node('small','',label),node('strong','',value));
   caseFacts.append(fact);
  }
  if(sharedIntelligence){
   const facts=node('div','cxr-mission-facts');
   const site=career&&contract.dispatchCase?contract.dispatchCase.archetype.replace(/-/g,' '):'';
   facts.append(node('p','cxr-mission-location',[contract.region,site,operationEnvironmentLabel(conditions)].filter(Boolean).join(' · ')));
   const terms=node('div','cxr-mission-chips');
   const timing=window.deferred?'Scheduled day '+contract.deferredUntil:career&&window.priority==='emergency'?'Emergency · today':
    window.days===0?'Due today':window.days===1?'Due tomorrow':'Due day '+contract.deadline;
   const funding=incidentFundingLabel(campaign,contract);
   const deadline=node('strong','',timing);
   if(window.days<=1||career&&window.priority==='urgent')deadline.dataset.urgent='true';
   terms.append(node('strong','',funding.replace(/ base allocation$/,'')),node('strong','',(['','Low','Moderate','High'][contract.risk]??'Unknown')+' risk'),deadline);
   facts.append(terms);
   if(career){
    if(!campaign.dispatchAuthorizations)add('Funding',funding+' · Legacy funding applies until the next reviewed response.');
    else {const f=projectedCareerFunding(campaign,contract);add('Funding',funding+' · Estimated net '+f.minimum+'–'+f.maximum+' CR · '+f.overhead+' CR roster overhead · conduct support varies.');}
    add('Response window',window.window+' · '+window.consequence);
   }else if(campaign.command){
    const range=commandFundingRange(contract.reward);
    add('Funding',funding+' · Successful operation: '+range.minimum+'–'+range.maximum+' CR based on grade. Failure earns no completion allocation.');
   }
   primaryInfo.querySelector('[data-briefing-role="objective"]')?.append(node('small','cxr-mission-known',objectiveContext+' · '+threatContext));
   if(operations&&!contract.recoveryOperatorId&&!contract.continuity)facts.append(node('p','cxr-mission-location','Planning map · '+orderPlanningMap(campaign,contract)));
   panel.append(facts,primaryInfo);
  }else if(dispatch){
   if(contract.dispatchCase)panel.append(node('p','campaign-briefing-site',contract.dispatchCase.archetype.replace(/-/g,' ')+' · '+mapSizeLabel(contract.scale)+' site'));
   if(campaign.command){const range=commandFundingRange(contract.reward);caseFacts.append(node('p','campaign-note','Successful operation: '+range.minimum+'–'+range.maximum+' CR based on grade. Failure earns no completion allocation.'))}
   panel.append(caseFacts,primaryInfo);
  }else panel.append(primaryInfo,caseFacts);
  const extra=node('details','campaign-preflight-extra');
  const intelTitle=operations?'Intel & recon':'Intel & evidence';
  const intelDialog=node('dialog','cxr-mission-intel');
  intelDialog.setAttribute('aria-labelledby','campaign-mission-intel-title');
  const openIntel=()=>{if(!intelDialog.open){intelDialog.showModal();intelDialog.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});}};
  const intelTrigger=button('',openIntel,'cxr-mission-intel-trigger');
  intelTrigger.setAttribute('aria-haspopup','dialog');
  if(sharedIntelligence){
   const updateIntel=(action:()=>void)=>{
    rememberDraft();dismiss();this.refreshBriefing={campaignId:campaign.id,contractId:contract.id,returnLabel};action();
    // A no-op must not leave a stale automatic route behind.
    if(this.refreshBriefing){this.refreshBriefing=null;this.reviewContract(contract,campaign,returnLabel);}
   };
   const controls=createCaseIntelligence(campaign,contract,{recon:()=>updateIntel(()=>this.handlers.reconContract(contract.id)),research:this.handlers.researchThreat?()=>updateIntel(()=>this.handlers.researchThreat?.(contract.id)):undefined});
   const count=controls.querySelectorAll('button:not(:disabled)').length;
   intelTrigger.setAttribute('aria-label',intelTitle);
   intelTrigger.append(node('strong','',intelTitle),node('small','',count?count+' research option'+(count===1?'':'s'):'Review available intelligence'));
   const header=node('header');
   const title=node('h2','',intelTitle);title.id='campaign-mission-intel-title';title.tabIndex=-1;
   const close=button('×',()=>intelDialog.close());close.setAttribute('aria-label','Close '+intelTitle);
   header.append(title,close);
   const body=node('div','cxr-mission-intel-body');body.append(controls);
   if(historical.length){
    const past=node('details','campaign-preflight-extra cxr-mission-reports');
    const summary=node('summary','','Past reports');
    summary.append(node('small','','Historical records · current presence unconfirmed'));
    past.append(summary);
    for(const report of historical){
     const row=node('section','campaign-preflight-field');
     row.append(node('span','',report.category+' · '+report.confidence),node('p','',report.text));past.append(row);
    }
    body.append(past);
   }
   if(info.childElementCount){
    const details=node('details','campaign-preflight-extra cxr-mission-reports');
    details.append(node('summary','','Briefing details & terms'),info);body.append(details);
   }
   intelDialog.append(header,body);
   intelDialog.addEventListener('close',()=>{if(intelTrigger.isConnected)intelTrigger.focus({preventScroll:true});});
   panel.append(intelTrigger);
  }else{
   extra.append(node('summary','',dispatch?'ADDITIONAL INTELLIGENCE':'CASE INTELLIGENCE & TERMS'),info);
   if(dispatch)extra.classList.add('campaign-inline-briefing-intel');
   panel.append(extra);
  }
  const roster=node('div','campaign-preflight-roster');
  if(!sharedIntelligence)roster.append(node('h3','',dispatch?'RESPONSE TEAM · '+campaign.squadIds.length+'/'+campaignDeploymentCapacity(campaign):'ASSIGNED OPERATORS'));
  const assigned=campaign.squadIds.map(id=>campaign.operators.find(o=>o.id===id))
   .filter((o):o is NonNullable<typeof o>=>!!o);
  const equipmentSummary=equipmentReadiness(assigned,undefined,undefined,this.handlers.carryMode);
  const ammoReadiness=equipmentSummary.rows;
  const emptyIssue=ammoReadiness.flatMap(row=>{
   const member=assigned.find(m=>m.id===row.id);
   if(!member||!row.ammo)return [];
   return (['primary','secondary'] as const).filter(key=>row.ammo![key].issued&&row.ammo![key].loaded+row.ammo![key].spare===0)
    .map(weapon=>({member,weapon}));
  });
  const gearBlock=this.handlers.carryMode==='unified'&&ammoReadiness.find(row=>row.deploymentError);
  const savedOpening=restored?.opening??contract.openingReadiness;
  const opening:OpeningReadinessSelection={team:savedOpening?.team,operators:Object.fromEntries(Object.entries(savedOpening?.operators??{}).filter(([id])=>assigned.some(a=>a.id===id)))};
  const recommended=recommendedOpeningReadiness(contract,dispatch,!!campaign.dispatchCareerProfile);
  const readySelect=(label:string,initial:OpeningReadiness|undefined,autoLabel:string,change:(mode:OpeningReadiness|undefined)=>void)=>{
   const row=node('label','campaign-note');
   row.append(node('span','',label+' · '));
   const select=node('select','');
   select.setAttribute('aria-label',label);
   const auto=node('option','',autoLabel);auto.value='';select.append(auto);
   for(const mode of OPENING_READINESS){const option=node('option','',openingReadinessLabel(mode));option.value=mode;select.append(option);}
   select.value=initial??'';
   select.addEventListener('change',()=>change(select.value?select.value as OpeningReadiness:undefined));
   row.append(select);return row;
  };
  const starting=node('details','campaign-preflight-extra cxr-opening-readiness');
  const postureSummary=node('summary','',sharedIntelligence?'Starting posture':'STARTING WEAPON READINESS');
  starting.append(postureSummary,
   readySelect('Team starting readiness',opening.team,'Recommended · '+openingReadinessLabel(recommended),mode=>{opening.team=mode;refreshOpeningLabels();}),
   node('p','campaign-note','Starting posture only. Engagement permissions are unchanged. Primary-equipped operators use low ready instead of holstered.'));
  const openingLabels=new Map<string,HTMLElement>();
  function refreshOpeningLabels(){
   if(sharedIntelligence){const overrides=assigned.filter(m=>opening.operators?.[m.id]!==undefined).length;postureSummary.textContent='Starting posture · '+openingReadinessLabel(opening.team??recommended)+(overrides?' · '+overrides+' override'+(overrides===1?'':'s'):'');}
   for(const member of assigned){
    const mode=opening.operators?.[member.id]??opening.team??recommended;
    const label=openingLabels.get(member.id);
    if(label)label.textContent=openingReadinessLabel(compatibleOpeningReadiness(mode,member.loadout));
   }
  }
  for(const member of assigned){
   const label=node('small','campaign-note');openingLabels.set(member.id,label);
   const row=node('div','campaign-preflight-fix-actions');
   row.append(readySelect(member.callsign+' starting readiness',opening.operators?.[member.id],'Team default',mode=>{
    if(mode)opening.operators![member.id]=mode;else delete opening.operators![member.id];refreshOpeningLabels();
   }),label);starting.append(row);
  }
  refreshOpeningLabels();
  if(!sharedIntelligence)panel.append(starting);
  for(const member of assigned){
   const person=button('',()=>fix('personnel',member.id,sharedIntelligence),'campaign-preflight-member');
   person.setAttribute('aria-label','Prepare '+member.callsign);
   person.dataset.readiness=member.status==='lost'||member.status==='retired'?'unavailable':personnelReadiness(member,duty)==='restricted'?'restricted':member.recoveryDays>0?'recovering':'ready';
   if(dispatch||sharedIntelligence){const avatar=node('div','campaign-preflight-avatar',member.callsign.slice(0,2));avatar.dataset.campaignPortrait=member.id;person.append(avatar);}
   if(sharedIntelligence){
    const condition=personnelReadiness(member,duty);
    const copy=node('div','cxr-mission-member-copy');
    copy.append(node('strong','',member.callsign),node('small','',campaignQuickWeaponLabel(campaign,member)));
    const state=node('small','cxr-mission-member-state',condition==='fit'?'Ready':condition==='restricted'?'Restricted':member.status==='lost'?(member.confirmedDeathOperationId?'Deceased':'Missing'):member.status==='retired'?'Retired':'Recovering');
    state.dataset.state=condition;copy.append(state);
    person.append(copy);
   }else person.append(node('strong','',member.callsign),node('span','',
    campaignQuickWeaponLabel(campaign,member)+' · '+(member.status==='lost'?
     (member.confirmedDeathOperationId?'DECEASED':'MISSING · FATE UNCONFIRMED'):member.status==='retired'?
     'RETIRED':readinessLabel(member,duty))));

   roster.append(person);
  }
  if(!assigned.length)roster.append(node('p','campaign-note','NO SQUAD ASSIGNED'));
  const nightConditions=conditions;
  const lowLight=nightConditions.mode!=='day'||nightConditions.power!=='supplied';
  const ready=assigned.filter(a=>canDeployPersonnel(a,duty));
  const readyIds=new Set(ready.map(member=>member.id));
  const readyRows=ammoReadiness.filter(row=>readyIds.has(row.id));
  const noLight=lowLight&&readyRows.length>0&&!readyRows.some(row=>row.light||row.nvg);
  if(lowLight&&!sharedIntelligence){
   const lamps=ready.filter(a=>operatorLightFitted({health:1,weaponLightOn:false,weaponConfiguration:a.weaponConfiguration,equipment:a.loadout,wardrobe:a.wardrobe})).length;
   const optics=ready.filter(a=>nvgMounted({equipment:a.loadout,wardrobe:a.wardrobe})).length;
   const summary=node('p','campaign-note','ILLUMINATION READY · '+lamps+'/'+ready.length+' lights · '+optics+'/'+ready.length+' mounted NVGs');
   roster.append(summary);
  }
  if(sharedIntelligence){
   const team=node('section','cxr-briefing-team');const head=node('div','cxr-briefing-team-heading');
   head.append(node('h3','','Assigned squad'),node('span','',assigned.length+' / '+campaignDeploymentCapacity(campaign)),button('Edit squad',()=>fix('personnel')));
   roster.style.setProperty('--ab-team-columns',String(Math.max(1,Math.min(4,assigned.length))));team.append(head,roster,starting);panel.append(team);
   if(contract.continuity)panel.append(node('p','cxr-mission-link',operationalLinkLabel(contract.continuity)));
  }else panel.append(roster);
  if(dispatch&&!campaign.activeContractId&&!sharedIntelligence)panel.append(button('ADJUST TEAM · '+campaign.squadIds.length+'/'+campaignDeploymentCapacity(campaign),()=>fix('personnel'),'campaign-preflight-adjust-team'));
  if(dispatch&&!career)panel.append(node('p','campaign-note campaign-preflight-commit-note',
   'Accept to open on-site planning. Execution starts only when you press GO.'));
  const rememberDraft=()=>{if(sharedIntelligence)this.briefingDraft={campaignId:campaign.id,contractId:contract.id,opening:{team:opening.team,operators:{...opening.operators}},scroll:panel.querySelector<HTMLElement>('.campaign-preflight-body')?.scrollTop??0,postureOpen:starting.open,intelOpen:intelDialog.open};};
  const fix=(tab:'personnel'|'logistics',operatorId?:string,edit=false,focus?:QuickKitFocus)=>{
   rememberDraft();dismiss();
   this.preparationContractId=contract.id;
   this.preparationCampaignId=campaign.id;
   this.preparationReturnLabel=returnLabel;
   this.selectedCaseId=contract.id;
   this.homeTab=tab;
   if(operatorId)this.selectedSquadOperatorId=operatorId;
   this.preparationKitOperatorId=edit?operatorId??null:null;this.preparationKitFocus=focus;
   this.home(campaign);
   this.root.scrollTop=0;
  };
  if(dispatch){
   const prep=node('div','campaign-preflight-fix-actions');
   if(career)panel.append(button('Review supplies',()=>fix('logistics'),'cxr-mission-supplies'));
   else if(campaign.supplies.ammo>=60&&campaign.supplies.medical>0)
    prep.append(button('SUPPLY · '+campaign.supplies.ammo+' RDS / '+campaign.supplies.medical+' MED',()=>fix('logistics')));
   if(prep.childElementCount)panel.append(prep);
  }
  const cautions:string[]=[];
  if(emptyIssue.length)cautions.push('NO ISSUED AMMUNITION · '+emptyIssue.map(({member,weapon})=>member.callsign+' · '+weapon.toUpperCase()).join(' / ')+'. Review supplies or intentionally deploy without rounds.');
  if(ammoReadiness.some(row=>row.deploymentError))cautions.push('Some issued equipment cannot be staged. Review the carry layout.');
  if(dispatch){
   if(responseIsDeferred(contract,campaign.day))cautions.push('Scheduled for day '+contract.deferredUntil+'. Recall before deploying today.');
   if(window.actionable&&!career){
    cautions.push(window.window+' · '+window.consequence+' '+window.preparation);
    if(window.days===0)cautions.push('Another completed operation or a duty-calendar advance closes this window.');
   }
   if(noLight&&!sharedIntelligence)cautions.push('Low-light response · no deployable operator has a fitted light or mounted night vision. Review equipment before accepting.');
   if(contract.rescheduled)cautions.push('Reopened follow-up · previously recovered evidence remains valid; no new field outcome is presumed.');
   const competing=calendarProjection(campaign).expiring.filter(k=>k.id!==contract.id);
   if(competing.length)cautions.push(career?'Completing this response closes today’s other windows: '+competing.map(k=>campaignIncidentView(campaign,k).title+(responseTiming(k)!=='planned'?' (standing may decrease)':'')).join('; ')+'.':'Completing this operation advances the day. '+competing.length+' other response window(s) will close'+(competing.some(k=>responseTiming(k)!=='planned')?' · department standing may decrease.':'.'));
   const recommended=recommendedDeploymentStrength(contract);
   if(!career)roster.insertBefore(node('p','campaign-note','RECOMMENDED · '+recommended+' OPERATORS · '+assigned.length+' ASSIGNED'),roster.children[1]??null);
   if(assigned.length<recommended)cautions.push('Below recommended team strength ('+recommended+'). Deployment is your choice.'+(contract.dispatchCase?.pressure?.version===2?' Prepare, reschedule or transfer if needed; an incomplete response can still retain physically recovered evidence.':''));
   const flash=deploymentFlashReservation(campaign);
   if(flash.shortfall)cautions.push('Requested flashbangs exceed current HQ stock by '+flash.shortfall+'. Actual issue is capped by available stock at deployment.');
  }
  if(!dispatch&&!isOperationsCareer(campaign)&&assigned.length<4)cautions.push('Only '+assigned.length+' of 4 squad slots filled');
  if(sharedIntelligence&&lowLight)cautions.push('Illumination · '+readyRows.filter(row=>row.light).length+'/'+ready.length+' fitted lights · '+readyRows.filter(row=>row.nvg).length+'/'+ready.length+' mounted night vision.');
  const restricted=assigned.filter(p=>personnelReadiness(p,duty)==='restricted');
  if(restricted.length)cautions.push(restricted.map(p=>p.callsign).join(', ')+' · restricted duty. Temporary limitations reduce field capability.'+(dispatch?' Lasting limitations affect handling.':''));
  if(assigned.some(p=>!canDeployPersonnel(p,duty)))cautions.push('Assigned operator unavailable for field duty');
  if(!campaignSquadPresent(campaign))cautions.push(
   isOperationsCareer(campaign)?'Assign 1–'+campaignDeploymentCapacity(campaign)+' fit or restricted-duty operators; replace or remove unavailable personnel.':dispatch?'Assigned operators must be fit or cleared for restricted duty. Replace or remove unavailable personnel.':'Four ready operators required. Replace missing, retired or recovering personnel.');
  if(career&&equipmentSummary.medical<assigned.length)cautions.push('Some assigned officers have no issued medical supplies.');
  if(campaign.supplies.ammo<60)cautions.push('Low ammunition stock for future resupply');
  if(campaign.supplies.medical===0)cautions.push('No spare medical kits in stock');
  const squadBlock=!campaignSquadPresent(campaign);
  const windowBlock=!responseIsActionable(contract,campaign.day);
  const blocked=!!campaign.activeContractId||squadBlock||windowBlock||!!gearBlock;
  const blocker=campaign.activeContractId?'Another assignment is already committed.':squadBlock?(isOperationsCareer(campaign)?'Assign 1–'+campaignDeploymentCapacity(campaign)+' deployable operators or remove unavailable members.':'Assign deployable operators or remove unavailable members.'):windowBlock?
   (responseIsDeferred(contract,campaign.day)?'Recall this assignment to plan today.':'This assignment is not available.'):gearBlock?'Fix the highlighted carry layout before accepting.':'';
  if(sharedIntelligence&&!blocked){
   const ammo=emptyIssue.find(issue=>readyIds.has(issue.member.id));
   const medic=career?ready.find(member=>!readyRows.find(row=>row.id===member.id)?.medical):undefined;
   const advice:{message:string;member:typeof assigned[number];target:QuickKitFocus}|null=ammo?{message:ammo.member.callsign+' has no '+ammo.weapon+' ammunition.',member:ammo.member,target:ammo.weapon==='primary'?'primary-ammo':'secondary-ammo'}:
    noLight?{message:'No fitted light or mounted night vision for this low-light mission.',member:ready[0]!,target:'light'}:
    medic?{message:medic.callsign+' has no issued medical supplies.',member:medic,target:medic.loadout.slots.medical==='medical-none'?'medical-kit':'medical'}:null;
   if(advice){
    const notice=node('section','cxr-mission-blocker cxr-mission-advisory');notice.setAttribute('aria-label','First loadout advisory');
    const detail=node('small','',advice.message);detail.id='campaign-first-loadout-advisory';
    const action=button('Quick Equip',()=>fix('personnel',advice.member.id,true,advice.target));
    action.setAttribute('aria-describedby',detail.id);notice.append(detail,action);panel.insertBefore(notice,panel.querySelector('.cxr-briefing-team'));
   }
  }
  if(cautions.length){
   const warnings=node(sharedIntelligence?'details':'div','campaign-preflight-warning');
   warnings.append(node(sharedIntelligence?'summary':'strong','',sharedIntelligence?'Readiness details':'READINESS ADVISORIES'));
   for(const warning of cautions)warnings.append(node('p','',warning));
   const repairActions=node('div','campaign-preflight-fix-actions');
   const needsSquad=!campaignSquadPresent(campaign)||
     assigned.some(p=>personnelReadiness(p,duty)!=='fit');
   const needsSupply=campaign.supplies.ammo<60||campaign.supplies.medical===0||emptyIssue.length>0;
   if(needsSquad)repairActions.append(button('Review team',()=>fix('personnel')));
   if(needsSupply||career&&(equipmentSummary.medical<assigned.length||ammoReadiness.some(r=>r.deploymentError)))repairActions.append(button(emptyIssue.length?'REVIEW / ISSUE AMMUNITION':'CHECK LOGISTICS',()=>fix('logistics')));
   warnings.append(repairActions);
   // The modern footer owns actionable blockers; routine notes stay collapsed.
   if(sharedIntelligence)panel.append(warnings);else panel.insertBefore(warnings,roster);
  }
  const actions=node('div','campaign-preflight-actions');
  const cancel=button(sharedIntelligence?(returnLabel==='RETURN TO HQ'?'‹ HQ':'‹ Orders'):returnLabel,()=>{this.briefingDraft=null;dismiss();});
  const deploy=button(sharedIntelligence?'Accept & Plan':'ACCEPT & DEPLOY',()=>{
   dismiss();
   this.briefingDraft=null;this.preparationContractId=null;this.preparationCampaignId=null;
   this.homeTab='overview';
   this.handlers.chooseContract(contract.id,opening);
  },'campaign-primary');
  deploy.disabled=sharedIntelligence?blocked:!!campaign.activeContractId||squadBlock||windowBlock;
  if(!sharedIntelligence&&deploy.disabled)deploy.title=responseIsDeferred(contract,campaign.day)?'Recall this scheduled response before deploying today':isOperationsCareer(campaign)?'Assign 1–'+campaignDeploymentCapacity(campaign)+' ready operators':dispatch?'Assign deployable operators; remove or replace unavailable members':'Assign four ready operators; missing, retired, and recovering personnel cannot deploy';
  const dismiss=()=>{
   if(intelDialog.open)intelDialog.close();
   overlay.remove();
   if(sharedIntelligence){this.closeCareerBriefing=null;this.root.inert=false;}
   if(dispatch||sharedIntelligence)this.portraits.paint(this.root,campaign);
   prior?.focus({preventScroll:true});
  };
  overlay.addEventListener('click',e=>{
   if(e.target===overlay)dismiss();
  });
  overlay.addEventListener('keydown',e=>{
   if(e.target instanceof HTMLElement&&e.target.closest('dialog[open]'))return;
   if(e.key==='Escape'){e.preventDefault();dismiss();return;}
   if(e.key!=='Tab')return;
   // The sheet may include case intelligence and squad/supply repair actions.
   // Trap the actual visible controls, not just Cancel and Deploy, so keyboard
   // navigation cannot escape a modal with extra interactive content.
   const focusable=Array.from(panel.querySelectorAll<HTMLElement>(
    'button:not(:disabled),summary,a[href],select:not(:disabled),[tabindex]:not([tabindex="-1"])'
   )).filter(el=>el.getClientRects().length>0);
   const first=focusable[0],last=focusable[focusable.length-1];
   if(!first||!last)return;
   const active=document.activeElement;
   if(e.shiftKey&&(active===first||!panel.contains(active))){
    e.preventDefault();last.focus({preventScroll:true});
   }else if(!e.shiftKey&&(active===last||!panel.contains(active))){
    e.preventDefault();first.focus({preventScroll:true});
   }
  });
  const recallResponse=()=>{rememberDraft();dismiss();if(career)this.refreshBriefing={campaignId:campaign.id,contractId:contract.id,returnLabel};this.handlers.recallResponse?.(contract.id);this.refreshBriefing=null;};
  if(sharedIntelligence){
   if(blocker){
    const notice=node('div','cxr-mission-blocker');
    const reason=node('small','',blocker);reason.id='campaign-plan-blocker';
    deploy.setAttribute('aria-describedby',reason.id);
    notice.append(reason);
    if(squadBlock)notice.append(button('Review team',()=>fix('personnel')));
    else if(windowBlock&&responseIsDeferred(contract,campaign.day)&&this.handlers.recallResponse)
     notice.append(button('Recall for today',recallResponse));
    else if(gearBlock)notice.append(button('Fix carry layout',()=>{
     rememberDraft();dismiss();
     this.preparationContractId=contract.id;this.preparationCampaignId=campaign.id;this.preparationReturnLabel=returnLabel;
     this.preparingCarry=true;this.armoryOperatorId=gearBlock.id;this.home(campaign);
    }));
    actions.append(notice);
   }
   actions.append(deploy);
   if(!blocker)actions.append(node('small','cxr-briefing-commit','Opens mission planning. Play begins when you press GO.'));
  }else actions.append(cancel,deploy);
  if(dispatch&&!campaign.activeContractId&&contract.status==='available'&&!responseIsQueued(contract)){
   const schedule=node('details','campaign-response-actions');schedule.append(node('summary','',career?'Manage response':'RESPONSE OPTIONS'));
   const controls=node('div','campaign-preflight-fix-actions');
   if(responseIsDeferred(contract,campaign.day)&&this.handlers.recallResponse&&!sharedIntelligence)controls.append(button('RECALL FOR TODAY',recallResponse));
   else if(!responseIsDeferred(contract,campaign.day)&&this.handlers.deferResponse&&responseTiming(contract)!=='immediate'&&contract.deadline>campaign.day)controls.append(button('DEFER TO TOMORROW',()=>{dismiss();this.handlers.deferResponse?.(contract.id);}));
   if(this.handlers.transferResponse&&!contract.recoveryOperatorId)controls.append(button('TRANSFER TO ANOTHER UNIT',()=>{dismiss();this.handlers.transferResponse?.(contract.id);}));
   if(controls.childElementCount){schedule.append(controls,node('p','campaign-note','Deferring never extends the deadline. Transfer closes your assignment without reward or a field outcome.'));panel.append(schedule);}
  }
  if(dispatch||sharedIntelligence){
   const header=node('header','campaign-preflight-header');
   if(sharedIntelligence){
    panel.firstElementChild?.remove();heading.remove();
    header.append(cancel,node('span','',operations?'Operations':'Dispatch'));
   }else header.append(panel.firstElementChild!,heading);
   const body=node('div','campaign-preflight-body');
   if(sharedIntelligence)body.append(heading);
   while(panel.firstChild)body.append(panel.firstChild);
   panel.append(header,body,actions);
   if(sharedIntelligence)panel.append(intelDialog);
   overlay.classList.add('campaign-preflight-fullscreen');
  }else panel.append(actions);
  overlay.append(panel);
  document.body.append(overlay);
  if(sharedIntelligence){this.closeCareerBriefing=dismiss;this.root.inert=true;}
  if(dispatch||sharedIntelligence)this.portraits.paint(overlay,campaign);
  if(restored){
   starting.open=restored.postureOpen;
   const body=panel.querySelector<HTMLElement>('.campaign-preflight-body');if(body)body.scrollTop=restored.scroll;
   if(restored.intelOpen)openIntel();
  }
  if(!intelDialog.open)cancel.focus({preventScroll:true});
 }
}
