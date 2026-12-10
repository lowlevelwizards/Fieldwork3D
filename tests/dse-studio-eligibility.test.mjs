import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {campaignCatalogDisposition,quoteCatalogDisposition,campaignSidearmDisposition} from '../src/dispatch-campaign-selection.ts';
import {studioCampaignGearCatalog,studioCampaignAppearance} from '../src/studio/campaign-eligibility.ts';
import {studioModeMembers,applyStudioModeCommand} from '../src/studio/mode-commands.ts';
import {studioDetailedSources} from '../src/studio/detailed-gear.ts';
import {captureStudioSecondary} from '../src/studio/secondary-draft.ts';
import {quoteCampaignSecondaryRecipe} from '../src/equipment-campaign-quick-prep.ts';
const at=n=>{const c=newDispatchPatrolCareer(812);return {...c,funds:3000,dispatchDepartment:{...c.dispatchDepartment,successful:n,responses:n}};};
test('DSE: career classification preserves thresholds, exclusions and current issue',()=>{
 const c=at(0);
 for(const [kind,id,slot,n] of [['weapon-preset','r870-police-synthetic',undefined,3],['secondary-model','glock-g26',undefined,1],['equipment','head-helmet','head',5],['field','flashbang',undefined,7],['shield','shield',undefined,12],['night-vision','dual-tube',undefined,20]]){
  assert.equal(campaignCatalogDisposition(c,kind,id,slot).state,'future');
  assert.equal(campaignCatalogDisposition(c,kind,id,slot).required,n);
  assert.equal(campaignCatalogDisposition(at(n),kind,id,slot).state,'available');
 }
 assert.equal(campaignCatalogDisposition(c,'equipment','not-real','head').state,'excluded');
 assert.equal(campaignCatalogDisposition(c,'equipment','not-real','head',true).state,'retained');
 assert.equal(campaignCatalogDisposition(c,'equipment','head-cap','head').state,'available');
 assert.equal(campaignCatalogDisposition(c,'equipment','head-cap','feet').state,'excluded');
});
test('DSE: never quote hidden or future stock, separate funds and purchase',()=>{
 let calls=0;const quote=()=>{calls++;return {ok:true,cost:20};};
 for(const state of ['future','excluded','retained'])assert.equal(quoteCatalogDisposition({state,reason:'test'},false,quote).state,state);
 assert.equal(calls,0);
 assert.equal(quoteCatalogDisposition({state:'retained',reason:'current'},true,quote).state,'equipped');
 assert.equal(calls,0);
 assert.equal(quoteCatalogDisposition({state:'available',reason:'ready'},false,quote).state,'purchase');
 assert.equal(quoteCatalogDisposition({state:'available',reason:'ready'},false,()=>({ok:false,reason:'Insufficient funds'})).state,'funds');
});
test('DSE: actual Studio projections preserve current gear and never quote excluded choices',()=>{
 const c=at(0),state={mode:'campaign',campaign:c},members=studioModeMembers(state),m=members[0],original=JSON.stringify(c);
 const seen=[];
 const sources=studioDetailedSources({version:1,members},m,(slot,id)=>{seen.push([slot,id]);return {ok:true,cost:0};},(slot,id,current)=>studioCampaignGearCatalog(c,slot,id,current));
 for(const [slot,source] of sources){const options=[...source.options];assert.ok(options.some(o=>o.value===source.value),slot);assert.ok(options.every(o=>o.dataset?.availability!=='excluded'));}
 assert.ok(seen.length>0);
 assert.ok(seen.every(([slot,id])=>studioCampaignGearCatalog(c,slot,id).state==='available'));
 assert.equal(JSON.stringify(c),original);
});
test('DSE: appearance projections contain only current or commit-authorized choices',()=>{
 const c=at(0),state={mode:'campaign',campaign:c},m=studioModeMembers(state)[0],original=JSON.stringify(c);
 for(const slot of ['head','top','legs','armor','rig','belt','backpack','hands','feet']){
  for(const group of studioCampaignAppearance(state,m,slot)){
   assert.ok(group.choices.some(x=>!x.selected||x.toggle));
   for(const choice of group.choices.filter(x=>!x.selected||x.toggle)){
    const next=applyStudioModeCommand(state,m.id,{kind:'appearance',slot,group:group.id,choice:choice.id});
    assert.ok(next&&next!==state,group.id+':'+choice.id);
   }
  }
 }
 assert.equal(JSON.stringify(c),original);
});
test('DSE: compatible pistol accessories are future until authorized, not falsely available',()=>{
 const c=at(0),m=c.operators[0],recipe=captureStudioSecondary(m),light={...recipe,customization:{...recipe.customization,light:'compact'}};
 assert.equal(campaignSidearmDisposition(c,light,recipe).state,'future');
 assert.equal(quoteCampaignSecondaryRecipe(c,m.id,light,'unified').ok,false);
 assert.equal(campaignSidearmDisposition(at(4),light,recipe).state,'available');
 assert.equal(campaignSidearmDisposition(c,{...recipe,customization:{...recipe.customization,finish:'coyote'}},recipe).state,'excluded');
 assert.equal(campaignCatalogDisposition(newDispatchPilotCampaign(812),'equipment','head-cap','head').state==='future',false);
});
