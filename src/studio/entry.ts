/** Opt-in standalone Studio integration. Edits affect only a disposable roster. */
import {initialRoster,equipRosterShield,equipRosterGear,equipRosterCarryGear,equipRosterCatalogPreset,setRosterWardrobe,equipRosterFieldInventory,renameRosterMember,setRosterOperatorColor,cycleRosterAppearance} from '../breach-roster.ts';
import {studioDetailedSources,studioDetailedThumbnail,equipStudioDetailedGear} from './detailed-gear.ts';
import {quoteQuickPlayArsenalEdit,applyQuickPlayArsenalEdit} from '../arsenal/quickplay-adapter.ts';
import {createStudioOperatorEquipment} from './operator-equipment.ts';
import {clearStudioOptionalGear} from './mode-commands.ts';
import {createStudioArsenal} from './arsenal.ts';
import {equippedStudioBuild} from './equipped-build.ts';
import {mountArsenalGallery} from '../arsenal/gallery-main.ts';
import {openArsenalWorkbench} from '../arsenal/workbench-screen.ts';
import {openGlockWorkbench} from '../arsenal/glock-workbench.ts';
import {openM9Inspector} from '../arsenal/m9-inspector.ts';
import {mountStudioShell} from './shell.ts';
import {createStudioRosterDraft} from './roster-draft.ts';
import {quoteStudioSecondary,applyStudioSecondary} from './secondary-draft.ts';
import {mountStudioPresets} from './preset-panel.ts';
import {applyStudioAppearancePreset,applyStudioKitPreset} from './kit-presets.ts';
import {mountStudioCarry,refitStudioCarry} from './carry-panel.ts';
import {mountStudioReferences} from './reference-browser.ts';
import {applyStudioReference,type StudioRoster} from './reference-model.ts';
import {matchStudioUniform} from './uniform-set.ts';
import {studioAppearanceGroups,editStudioAppearance} from './appearance-model.ts';
import {initialWardrobe} from '../operator-wardrobe-data.ts';
import type {StudioEntry} from './navigation.ts';

const root=document.getElementById('studioRoot');
if(!root)throw new Error('Missing Studio root');
const draft=createStudioRosterDraft<StudioRoster>(initialRoster());
const params=new URLSearchParams(location.search);
const initial=draft.read();
const operator=initial.members.find(m=>m.id===params.get('operator'))??initial.members[0];
if(!operator)throw new Error('No Studio operator available');
const entry:StudioEntry=params.get('workspace')==='arsenal'?
 {workspace:'arsenal',slot:params.get('slot')==='primary'?'primary':params.get('slot')==='secondary'?'secondary':null}:
 {workspace:'operators',category:params.get('category')};
let leaving=false;
const equipment=createStudioOperatorEquipment({
 clearOptional:(id,slots)=>draft.change(id,roster=>{const next=clearStudioOptionalGear({mode:'quick',roster},id,slots);return next?.mode==='quick'?next.roster:roster;})==='changed',
 inspection:true,
 readOriginal:id=>draft.readBaseline().members.find(m=>m.id===id)??null,
 resetAppearance:id=>{const original=draft.readBaseline().members.find(m=>m.id===id);return !!original&&draft.change(id,roster=>setRosterWardrobe(roster,id,original.wardrobe??initialWardrobe()))==='changed';},
 identity:{rename:(id,name)=>draft.change(id,r=>renameRosterMember(r,id,name))==='changed',color:(id,color)=>draft.change(id,r=>setRosterOperatorColor(r,id,color))==='changed',reroll:id=>draft.change(id,r=>cycleRosterAppearance(r,id))==='changed'},
 listOperators:()=>draft.read().members,
 shield:{quote:(id,model)=>{const current=draft.read();return equipRosterShield(current,id,model,'unified')!==current;},choose:(id,model)=>draft.change(id,roster=>equipRosterShield(roster,id,model,'unified'))==='changed'},
 secondary:{quote:(id,recipe)=>quoteStudioSecondary(draft.read(),id,recipe),choose:(id,recipe)=>draft.change(id,roster=>applyStudioSecondary(roster,id,recipe))==='changed'},
 presets:(host,id,view)=>mountStudioPresets(host,{...view,read:()=>draft.read().members.find(m=>m.id===id)??null,
  locked:()=>leaving,storage:()=>window.localStorage,
  previewAppearance:preset=>applyStudioAppearancePreset(draft.read(),id,preset.wardrobe).members.find(m=>m.id===id)??null,
  previewKit:preset=>{const current=draft.read(),next=applyStudioKitPreset(current,id,preset);return next===current?null:next.members.find(m=>m.id===id)??null;},
  applyAppearance:preset=>view.current()&&!leaving&&draft.change(id,roster=>applyStudioAppearancePreset(roster,id,preset.wardrobe))==='changed',
  applyKit:preset=>view.current()&&!leaving&&draft.change(id,roster=>applyStudioKitPreset(roster,id,preset))==='changed'}),
 onAutoPack:id=>draft.change(id,roster=>refitStudioCarry(roster,id))==='changed',
 carry:(host,id,view)=>mountStudioCarry(host,{...view,read:()=>draft.read().members.find(m=>m.id===id)??null,
  locked:()=>leaving,commit:inventory=>view.current()&&!leaving&&draft.change(id,roster=>equipRosterFieldInventory(roster,id,inventory,'unified'))==='changed',
  secondary:{quote:recipe=>quoteStudioSecondary(draft.read(),id,recipe),choose:recipe=>view.current()&&!leaving&&draft.change(id,roster=>applyStudioSecondary(roster,id,recipe))==='changed'},
  refit:()=>view.current()&&!leaving&&draft.change(id,roster=>refitStudioCarry(roster,id))==='changed'}),
 references:(host,id,view)=>mountStudioReferences(host,{...view,read:()=>draft.read().members.find(m=>m.id===id)??null,
  locked:()=>leaving,apply:selection=>view.current()&&!leaving&&draft.change(id,roster=>applyStudioReference(roster,id,selection))==='changed'}),
 appearance:{
  groups:(member,slot)=>studioAppearanceGroups(member.loadout,member.wardrobe??initialWardrobe(),slot,member.appearanceSeed),
  choose:(id,slot,group,choice)=>draft.change(id,roster=>{
   const member=roster.members.find(m=>m.id===id);if(!member)return roster;
   if(group==='uniform-set')return matchStudioUniform(roster,id,slot,choice);
   const next=editStudioAppearance(member.loadout,member.wardrobe,slot,group,choice,member.appearanceSeed);
   return next===member.wardrobe?roster:setRosterWardrobe(roster,id,next);
  })==='changed'
 },
 history:{read:()=>({undoOperator:draft.undoOperator,redoOperator:draft.redoOperator,dirty:draft.dirty}),undo:draft.undo,redo:draft.redo,
  reset:draft.reset},
 readOperator:id=>{
  const roster=draft.read(),member=roster.members.find(m=>m.id===id);
  if(!member)return null;
  return {member,sources:studioDetailedSources(roster,member),locked:false,
   thumbnailTarget:(slot,itemId)=>studioDetailedThumbnail(member,slot,itemId)};
 },
 equip:(id,slot,itemId)=>{
  return draft.change(id,roster=>itemId.startsWith('look:')?equipStudioDetailedGear(roster,id,slot,itemId):slot==='primary'?equipRosterCatalogPreset(roster,id,itemId):
   slot==='rig'||slot==='belt'||slot==='backpack'?equipRosterCarryGear(roster,id,slot,itemId,'unified'):
   equipRosterGear(roster,id,slot,itemId,'unified'))==='changed';
 }
});
const arsenal=createStudioArsenal({
 equipped:route=>equippedStudioBuild(draft.read().members.find(m=>m.id===route.operatorId),route.slot),
 secondaryContext:route=>{
  const id=route.operatorId;if(route.slot!=='secondary'||!id)return undefined;
  const revision=draft.revision,stale=()=>leaving||draft.revision!==revision;
  return {applyLabel:'APPLY TO STUDIO OPERATOR',
   quote:recipe=>{if(stale())return {valid:false,reason:'Operator draft changed. Reopen editor.'};const q=quoteStudioSecondary(draft.read(),id,recipe);return q.ok?{valid:true,changesModel:q.changesModel}:{valid:false,reason:q.reason};},
   onApply:recipe=>{if(stale())return {ok:false,message:'Operator draft changed.'};const q=quoteStudioSecondary(draft.read(),id,recipe);if(!q.ok)return {ok:false,message:q.reason};const result=draft.change(id,roster=>applyStudioSecondary(roster,id,recipe));return result==='rejected'?{ok:false,message:'Secondary draft rejected.'}:{ok:true};}};
 },
 primaryContext:route=>{
  const id=route.operatorId;
  if(route.slot!=='primary'||!id||!draft.read().members.some(m=>m.id===id))return undefined;
  const revision=draft.revision;
  const stale=()=>draft.revision!==revision||leaving;
  return {mode:'quick',applyLabel:'APPLY TO STUDIO OPERATOR',
   quote:recipe=>{if(stale())return {valid:false,canCommit:false,reason:'Operator draft changed. Reopen the workbench.'};
    const q=quoteQuickPlayArsenalEdit(draft.read(),id,recipe);return {...q,canCommit:q.valid};},
   onApply:recipe=>{
    if(stale())return {ok:false,message:'Operator draft changed. Reopen the workbench.'};
    const q=quoteQuickPlayArsenalEdit(draft.read(),id,recipe);
    if(!q.valid)return {ok:false,message:q.reason};
    const result=draft.change(id,roster=>applyQuickPlayArsenalEdit(roster,id,recipe));
    return result==='rejected'?{ok:false,message:'Weapon draft could not be applied.'}:{ok:true};
   }};
 },
 onError:()=>{const status=document.getElementById('studioStatus');if(status)status.textContent='Weapon editor unavailable. Return to the gallery and try again.';}
},{gallery:mountArsenalGallery,primary:openArsenalWorkbench,glock:openGlockWorkbench,m9:openM9Inspector});
const shell=mountStudioShell(root,{
 context:{mode:'standalone',operatorId:operator.id,returnTo:'menu'},entry,
 workspaces:{operators:equipment,arsenal},
 canLeave:(_from,to)=>to!==null||!draft.dirty||window.confirm('Discard this temporary Studio roster? Saved weapon builds are kept.'),
 onClose:()=>{leaving=true;location.href='./index.html';},
 onError:()=>{const status=document.getElementById('studioStatus');if(status)status.textContent='Studio workspace unavailable.';}
});
window.addEventListener('beforeunload',event=>{if(!leaving&&draft.dirty){event.preventDefault();event.returnValue='';}});
window.addEventListener('pagehide',event=>{if(!event.persisted)shell.dispose();});
