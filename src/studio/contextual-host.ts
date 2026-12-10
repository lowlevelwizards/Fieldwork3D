import {quoteCampaignSecondaryRecipe} from '../equipment-campaign-quick-prep.ts';
import {equipCampaignWeaponAttachment,purchaseAndEquipWeaponAttachment} from '../campaign-state.ts';
import type {StudioEntry} from './navigation.ts';
/** Opt-in contextual Studio. Same workspace as standalone; authoritative mode state
 * is only replaced after one explicit, successful Apply. */
import {createStudioModeTransaction} from './mode-transaction.ts';
import {applyStudioModeCommand,studioModeMembers,quoteStudioModePrimary,type StudioCommand,type StudioModeState} from './mode-commands.ts';
import {createStudioOperatorEquipment} from './operator-equipment.ts';
import {createStudioArsenal} from './arsenal.ts';
import {equippedStudioBuild} from './equipped-build.ts';
import {mountStudioShell} from './shell.ts';
import {campaignCatalogDisposition,campaignSidearmDisposition} from '../dispatch-campaign-selection.ts';
import {careerWardrobeStyleOffered} from '../dispatch-pilot-appearance.ts';
import {catalogWeaponQuote} from '../campaign-weapon-procurement.ts';
import {captureStudioSecondary} from './secondary-draft.ts';
import {gearPrice} from '../campaign-gear-economy.ts';
import {familyPreset} from '../equipment-weapon-families.ts';
import {studioDetailedSources,studioDetailedThumbnail,decodeStudioDetailedGear} from './detailed-gear.ts';
import {studioAppearanceGroups,projectStudioAppearance} from './appearance-model.ts';
import {mountStudioCarry} from './carry-panel.ts';
import {mountStudioPresets} from './preset-panel.ts';
import {mountStudioReferences} from './reference-browser.ts';
import {applyStudioReference,type ReferenceSelection} from './reference-model.ts';
import {applyStudioCampaignKit} from './campaign-kit.ts';
import {applyStudioKitPreset} from './kit-presets.ts';
import {outfitPresetForKit} from '../operator-studio-presets.ts';
import {initialWardrobe} from '../operator-wardrobe-data.ts';
import {quoteStudioSecondary} from './secondary-draft.ts';
import {mountArsenalGallery} from '../arsenal/gallery-main.ts';
import {openArsenalWorkbench} from '../arsenal/workbench-screen.ts';
import {openGlockWorkbench} from '../arsenal/glock-workbench.ts';
import {openM9Inspector} from '../arsenal/m9-inspector.ts';
import {validateHistoricalLoadoutProposal} from '../faction-reference-loadout-generator.ts';
import {applyHistoricalCampaignProposal} from '../faction-reference-loadout-apply.ts';
import {dispatchPilotUnclassifiedEditingEnabled} from '../dispatch-campaign-eligibility.ts';
import type {OperatorStudioBridgeHooks} from '../operator-studio-bridge.ts';
import type {RosterState} from '../breach-roster.ts';
import './studio.css';

export function mountContextualStudio(host:HTMLElement,config:OperatorStudioBridgeHooks,mode:'quick'|'campaign',selected:string,onClose:()=>void,entry:StudioEntry={workspace:'operators'}){
 const openingMode=config.getMode(),slot=config.getCampaignSlot?.();
 const allowed=()=>!config.isReplaying()&&config.getMode()===openingMode&&
  (mode==='quick'?(openingMode==='menu'||openingMode==='quick'&&config.getSession().phase==='planning'):
   openingMode==='home'&&!!config.getCampaign()&&!config.getCampaign()?.activeContractId&&config.getCampaignSlot?.()===slot);
 const read=():StudioModeState|null=>{
  if(mode==='quick')return {mode,roster:config.getRoster()};
  const campaign=config.getCampaign();return campaign?{mode,campaign}:null;
 };
 const tx=createStudioModeTransaction<StudioModeState>({read,allowed,publish:state=>{
  if(state.mode==='quick')config.setRoster(state.roster);else config.setCampaign(state.campaign);
 },persist:()=>mode==='quick'?config.saveRoster():config.saveCampaign()});
 const initial=tx.read(),first=studioModeMembers(initial).find(m=>m.id===selected)??studioModeMembers(initial)[0];
 if(!first){tx.dispose();throw Error('No editable operator available');}
 const doc=host.ownerDocument,root=doc.createElement('div');root.className='fw-contextual-studio';
 const header=doc.createElement('div');header.className='fw-contextual-studio-actions';
 const status=doc.createElement('span');status.setAttribute('role','status');
 const apply=doc.createElement('button');apply.type='button';apply.textContent='APPLY CHANGES';
 const body=doc.createElement('div');body.className='fw-contextual-studio-body';
 header.append(status,apply);root.append(body);host.append(root);
 let disposed=false;
 const members=()=>studioModeMembers(tx.read());
 const member=(id:string)=>members().find(m=>m.id===id)??null;
 const locked=()=>disposed||!!tx.blocked;
 let appearanceRevision=-1;const appearanceCache=new Map<string,ReturnType<typeof studioAppearanceGroups>>();
 const restricted=()=>{const s=tx.read();return s.mode==='campaign'&&!dispatchPilotUnclassifiedEditingEnabled(s.campaign);};
 const label=(message='')=>{
  const s=tx.read(),cost=initial.mode==='campaign'&&s.mode==='campaign'?Math.max(0,initial.campaign.funds-s.campaign.funds):0;
  status.textContent=message||tx.blocked||(tx.dirty?(cost?cost+' CR':'Unsaved'):'');
  status.hidden=!status.textContent;
  header.dataset.message=String(!!message||!!tx.blocked);
  apply.disabled=locked()||!tx.dirty;
 };
 const stage=(id:string,cmd:StudioCommand)=>{
  const q=tx.stage(id,s=>applyStudioModeCommand(s,id,cmd));label(q.ok?'':q.reason);return q.ok&&q.changed;
 };
 const stageTransform=(id:string,transform:(s:StudioModeState)=>StudioModeState|null)=>{
  const q=tx.stage(id,transform);label(q.ok?'':q.reason);return q.ok&&q.changed;
 };
 const reference=(id:string,selection:ReferenceSelection)=>stageTransform(id,s=>{
  const m=studioModeMembers(s).find(x=>x.id===id);if(!m)return null;
  let validated=selection;
  if(selection.kind!=='reference'){
   const p=validateHistoricalLoadoutProposal(selection.proposal,m.loadout);if(!p)return null;
   validated={kind:selection.kind,proposal:p};
  }
  if(s.mode==='quick'){const next=applyStudioReference(s.roster,id,validated);return next===s.roster?s:{mode:'quick',roster:next};}
  if(validated.kind==='proposal-equipment'){
   const next=applyHistoricalCampaignProposal(s.campaign,id,validated.proposal);return next?{mode:'campaign',campaign:next}:null;
  }
  // Calculate a compatible visual proposal only, then validate with Campaign authority.
  const projection:RosterState={version:1,members:[m]};
  const proposed=applyStudioReference(projection,id,validated);
  if(proposed===projection)return null;
  return applyStudioModeCommand(s,id,{kind:'wardrobe',wardrobe:proposed.members[0].wardrobe});
 });
 const equipment=createStudioOperatorEquipment({
  inspection:true,listOperators:members,
  attachments:mode==='campaign'?{read:()=>{const s=tx.read();return s.mode==='campaign'?s.campaign:null;},commit:(id,slot,part,buy)=>stageTransform(id,s=>{if(s.mode!=='campaign')return null;const next=buy?purchaseAndEquipWeaponAttachment(s.campaign,id,slot,part):equipCampaignWeaponAttachment(s.campaign,id,slot,part);return next===s.campaign?null:{mode:'campaign',campaign:next};})}:undefined,
  readOriginal:id=>studioModeMembers(tx.readBaseline()).find(m=>m.id===id)??null,
  resetAppearance:id=>{const original=studioModeMembers(tx.readBaseline()).find(m=>m.id===id);return !!original&&stage(id,{kind:'wardrobe',wardrobe:original.wardrobe??initialWardrobe()});},
  identity:{rename:(id,name)=>stage(id,{kind:'rename',name}),color:(id,color)=>stage(id,{kind:'color',color}),reroll:mode==='quick'?id=>stage(id,{kind:'reroll'}):undefined},
  readOperator:id=>{
   const state=tx.read(),all=studioModeMembers(state),m=all.find(x=>x.id===id);if(!m)return null;
   const projected:RosterState={version:1,members:all};
   const readOnly=locked();
   // The detached snapshot is immutable for this gallery lifetime. Quote only
   // options in the opened category, once; never run Quick Play proposals in Campaign.
   const sources=studioDetailedSources(projected,m,state.mode==='campaign'?(slot,itemId)=>{
    if(readOnly)return {ok:false,reason:'Equipment locked'};
    const result=applyStudioModeCommand(state,id,{kind:'equip',slot,itemId});
    if(result?.mode==='campaign'&&result!==state)return {ok:true,cost:Math.max(0,state.campaign.funds-result.campaign.funds)};
    const physical=decodeStudioDetailedGear(slot,itemId)?.physicalId??itemId;
    const offer=slot==='primary'?catalogWeaponQuote(state.campaign,itemId):undefined;
    const price=offer?.price??gearPrice(physical);
    return {ok:false,reason:offer?.authorization&&offer.status!=='ready'?offer.authorization:price>state.campaign.funds&&!(state.campaign.equipmentEconomy?.stock[physical]??0)?'Insufficient funds · '+price+' CR':'Stock or physical fit unavailable'};
   }:undefined,state.mode==='campaign'&&restricted()?(slot,itemId,current)=>{
    const detail=decodeStudioDetailedGear(slot,itemId);
    if(current)return {state:'available',reason:'Current issue'};
    if(slot==='utility'&&itemId==='utility-nvg')return {state:'excluded',reason:'Issued through night vision control'};
    if(detail&&(state.campaign.dispatchCareerProfile?!careerWardrobeStyleOffered(detail.itemId):detail.style!=='gloves'))return {state:'excluded',reason:'Outside curated appearance'};
    const preset=slot==='primary'?familyPreset(itemId):null;
    return campaignCatalogDisposition(state.campaign,preset?'weapon-preset':'equipment',detail?.physicalId??itemId,preset?undefined:slot);
   }:undefined);
   return {member:m,sources,locked:readOnly,arsenalDisabled:restricted(),thumbnailTarget:(slot,itemId)=>studioDetailedThumbnail(m,slot,itemId)};
  },
  equip:(id,slot,itemId)=>stage(id,{kind:'equip',slot,itemId}),
  shield:{catalog:()=>{const s=tx.read();return s.mode==='campaign'?campaignCatalogDisposition(s.campaign,'shield','shield'):{state:'available',reason:'Available'};},quote:(id,model)=>{const state=tx.read();const next=applyStudioModeCommand(state,id,{kind:'shield',model});return !!next&&next!==state;},choose:(id,model)=>stage(id,{kind:'shield',model})},
  nightVision:mode==='campaign'&&restricted()?{catalog:model=>{const s=tx.read();return s.mode==='campaign'?campaignCatalogDisposition(s.campaign,'night-vision',model):{state:'excluded',reason:'Unavailable'};},quote:(id,model)=>{const s=tx.read(),next=applyStudioModeCommand(s,id,{kind:'night-vision',model});return {ok:!!next&&next!==s,cost:s.mode==='campaign'&&next?.mode==='campaign'?Math.max(0,s.campaign.funds-next.campaign.funds):0};},choose:(id,model)=>stage(id,{kind:'night-vision',model})}:undefined,
  clearOptional:(id,slots)=>stage(id,{kind:'clear-optional',slots}),
  canClearOptional:mode==='campaign'&&restricted()?(id,slots)=>{const s=tx.read(),next=applyStudioModeCommand(s,id,{kind:'clear-optional',slots});return !!next&&next!==s;}:undefined,
  appearance:{groups:(m,slot)=>{
   if(appearanceRevision!==tx.revision){appearanceRevision=tx.revision;appearanceCache.clear();}
   const key=m.id+':'+slot,cached=appearanceCache.get(key);if(cached)return cached;
   const groups=studioAppearanceGroups(m.loadout,m.wardrobe??initialWardrobe(),slot,m.appearanceSeed),state=tx.read();
   const projected=state.mode==='campaign'&&restricted()?projectStudioAppearance(groups,(group,choice)=>{
    const result=applyStudioModeCommand(state,m.id,{kind:'appearance',slot,group,choice});
    if(!result||result===state)return false;
    const changed=studioModeMembers(result).find(o=>o.id===m.id);
    return !!changed&&(JSON.stringify(changed.wardrobe)!==JSON.stringify(m.wardrobe)||JSON.stringify(changed.loadout)!==JSON.stringify(m.loadout));
   }):groups;
   appearanceCache.set(key,projected);return projected;
  },
   choose:(id,slot,group,choice)=>stage(id,{kind:'appearance',slot,group,choice})},
  onAutoPack:id=>stage(id,{kind:'refit'}),
  carry:(h,id,view)=>mountStudioCarry(h,{...view,read:()=>member(id),locked,catalog:item=>{const s=tx.read();return s.mode==='campaign'&&restricted()?campaignCatalogDisposition(s.campaign,'field',item):{state:'available',reason:'Available'};},quoteInventory:inventory=>{const s=tx.read();if(s.mode!=='campaign')return {ok:true};const next=applyStudioModeCommand(s,id,{kind:'field',inventory});return {ok:!!next&&next!==s,reason:'HQ stock, authorization or carry fit unavailable'};},commit:inventory=>view.current()&&stage(id,{kind:'field',inventory}),refit:()=>view.current()&&stage(id,{kind:'refit'}),secondary:{quote:recipe=>{const state=tx.read();return state.mode==='quick'?quoteStudioSecondary(state.roster,id,recipe):quoteCampaignSecondaryRecipe(state.campaign,id,recipe,'unified');},choose:recipe=>view.current()&&stage(id,{kind:'secondary',recipe})}}),
  references:(h,id,view)=>mountStudioReferences(h,{...view,read:()=>member(id),locked,referenceOffered:referenceId=>{const s=tx.read();return s.mode!=='campaign'||!restricted()||campaignCatalogDisposition(s.campaign,'reference',referenceId).state==='available';},canApplyLook:referenceId=>{
   const s=tx.read(),m=member(id);if(!m)return false;if(s.mode!=='campaign'||!restricted())return true;
   const projection:RosterState={version:1,members:[m]},next=applyStudioReference(projection,id,{kind:'reference',id:referenceId});
   return next!==projection&&!!applyStudioModeCommand(s,id,{kind:'wardrobe',wardrobe:next.members[0].wardrobe});
  },canApplyEquipment:()=>!restricted()&&(mode==='quick'||(tx.read() as Extract<StudioModeState,{mode:'campaign'}>).campaign.rules?.template!=='dispatch'),
   apply:selection=>view.current()&&reference(id,selection)}),
  presets:(h,id,view)=>mountStudioPresets(h,{...view,read:()=>member(id),locked,storage:()=>window.localStorage,
   previewAppearance:p=>{const m=member(id);if(!m)return null;const next=applyStudioModeCommand(tx.read(),id,{kind:'wardrobe',wardrobe:outfitPresetForKit(p.wardrobe,m.loadout)});return next&&next!==tx.read()?studioModeMembers(next).find(x=>x.id===id)??null:null;},
   previewKit:p=>{const s=tx.read();const next:StudioModeState=s.mode==='quick'?{mode:'quick',roster:applyStudioKitPreset(s.roster,id,p)}:{mode:'campaign',campaign:applyStudioCampaignKit(s.campaign,id,p)};if(s.mode==='quick'&&next.mode==='quick'&&next.roster===s.roster||s.mode==='campaign'&&next.mode==='campaign'&&next.campaign===s.campaign)return null;return studioModeMembers(next).find(x=>x.id===id)??null;},
   applyAppearance:p=>{const m=member(id);return !!m&&view.current()&&stage(id,{kind:'wardrobe',wardrobe:outfitPresetForKit(p.wardrobe,m.loadout)});},
   kitScopeNote:mode==='campaign'?'Campaign uses exact owned primary weapons, available stock and field kit. Current issued sidearm is retained.':'',
   applyKit:p=>view.current()&&stageTransform(id,s=>s.mode==='quick'?{mode:'quick',roster:applyStudioKitPreset(s.roster,id,p)}:{mode:'campaign',campaign:applyStudioCampaignKit(s.campaign,id,p)})}),
  secondary:{catalog:(id,recipe)=>{const state=tx.read(),m=member(id);return state.mode==='campaign'&&restricted()&&m?campaignSidearmDisposition(state.campaign,recipe,captureStudioSecondary(m)):{state:'available',reason:'Available'};},quote:(id,recipe)=>{const state=tx.read();return state.mode==='quick'?quoteStudioSecondary(state.roster,id,recipe):quoteCampaignSecondaryRecipe(state.campaign,id,recipe,'unified');},choose:(id,recipe)=>stage(id,{kind:'secondary',recipe})},
  history:{read:()=>({undoOperator:tx.undoLabel,redoOperator:tx.redoLabel,dirty:tx.dirty}),
   undo:()=>{const ok=tx.undo();label();return ok;},redo:()=>{const ok=tx.redo();label();return ok;},
   reset:()=>{const ok=tx.reload();label();return ok;}}
 });
 const arsenal=createStudioArsenal({
  equipped:route=>route.operatorId&&!restricted()&&!locked()?equippedStudioBuild(member(route.operatorId),route.slot):null,
  primaryContext:route=>{
   const id=route.operatorId;if(!id||restricted()||locked())return undefined;
   const revision=tx.revision,stale=()=>locked()||tx.revision!==revision;
   return {mode,applyLabel:'STAGE WEAPON',
    quote:recipe=>stale()?{valid:false,canCommit:false,reason:'Operator draft changed. Reopen workbench.'}:quoteStudioModePrimary(tx.read(),id,recipe),
    onApply:recipe=>{
     if(stale())return {ok:false,message:'Operator draft changed.'};
     const q=quoteStudioModePrimary(tx.read(),id,recipe);if(!q.canCommit)return {ok:false,message:q.reason};
     const r=tx.stage(id,s=>applyStudioModeCommand(s,id,{kind:'primary',recipe}));label(r.ok?'':r.reason);
     return r.ok?{ok:true}:{ok:false,message:r.reason};
    }};
  },
  secondaryContext:route=>{
   const id=route.operatorId;if(!id||mode!=='quick'||locked())return undefined;
   const revision=tx.revision,stale=()=>locked()||tx.revision!==revision;
   return {applyLabel:'STAGE SECONDARY',quote:recipe=>{const s=tx.read();if(stale()||s.mode!=='quick')return {valid:false,reason:'Operator draft changed.'};
    const q=quoteStudioSecondary(s.roster,id,recipe);return q.ok?{valid:true,changesModel:q.changesModel}:{valid:false,reason:q.reason};},
    onApply:recipe=>{if(stale())return {ok:false,message:'Operator draft changed.'};const r=tx.stage(id,s=>applyStudioModeCommand(s,id,{kind:'secondary',recipe}));label(r.ok?'':r.reason);return r.ok?{ok:true}:{ok:false,message:r.reason};}};
  },
  onError:()=>label('Weapon editor unavailable.')
 },{gallery:mountArsenalGallery,primary:openArsenalWorkbench,glock:openGlockWorkbench,m9:openM9Inspector});
 const finish=()=>{if(disposed)return;disposed=true;tx.dispose();root.remove();onClose();};
 let shell:ReturnType<typeof mountStudioShell>;
 try{shell=mountStudioShell(body,{context:{mode,operatorId:first.id,returnTo:openingMode},entry,headerActions:header,workspaces:{operators:equipment,arsenal},
  canLeave:(_from,to)=>to!==null||!tx.dirty||window.confirm('Discard unapplied Studio changes?'),
  onClose:finish,onError:()=>label('Workspace unavailable. Use Back to return.')});}
 catch(error){finish();throw error;}
 apply.addEventListener('click',()=>{
  if(disposed||shell.route.workspace!=='operators'){label('Return to Operators before applying staged changes.');return;}
  const result=tx.commit();
  if(!result.ok){label(result.reason);return;}
  if(result.changed){shell.dispose();finish();if(mode==='quick'){if(openingMode==='quick')config.applyQuickRoster();config.onQuickSaved();}else config.onCampaignSaved();}
 });
 label();
 return {dispose(){if(disposed)return;shell.dispose();finish();},requestClose:()=>shell.close()};
}
