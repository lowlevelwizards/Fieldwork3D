import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign,equipCampaignCatalogWeapon,equipCampaignWeaponAttachment,purchaseAndEquipWeaponAttachment} from '../src/campaign-state.ts';
import {projectCareerProgression,careerUnlockTiles} from '../src/ui/campaign/career-progression.ts';
import {projectAttachmentChoices} from '../src/ui/campaign/attachment-browser.ts';
import {quoteCampaignSecondaryRecipe,applyCampaignSecondaryRecipe,equipCampaignSecondary} from '../src/equipment-campaign-quick-prep.ts';
import {captureStudioSecondary} from '../src/studio/secondary-draft.ts';
import {secondaryRoundTotal} from '../src/secondary-equipment.ts';
const at=n=>{const c=newDispatchPatrolCareer(812);return {...c,funds:3000,dispatchDepartment:{...c.dispatchDepartment,successful:n,responses:n}};};
const third=()=>{
 const c=at(2),job=c.contracts.find(k=>k.status==='available'),active=acceptContract(c,job.id);
 const r={id:'cp5-third',contractId:job.id,day:c.day,outcome:'success',grade:'B',elapsed:30,objective:true,participatingIds:c.squadIds,casualties:[],events:[]};
 return {state:resolveOperation(active,r),r};
};
test('CP5 HQ projection is read-only and next unlock is derived from successful operations',()=>{
 const c=at(0),original=JSON.stringify(c),p=projectCareerProgression(c);
 assert.equal(p.chapter.id,'patrol');assert.equal(p.nextMilestone.successful,1);assert.equal(p.active,2);
 assert.ok(careerUnlockTiles(1).some(x=>x.id==='glock-g26'));
 assert.equal(JSON.stringify(c),original);assert.equal(projectCareerProgression(newDispatchPilotCampaign(812)),null);
});
test('CP5 actual delivered grant receipt persists and cannot duplicate through repeated settlement',()=>{
 const {state,r}=third(),p=projectCareerProgression(state);
 assert.deepEqual(p.delivered,[{kind:'weapon',id:'r870-police-synthetic',quantity:1}]);
 assert.equal(p.latest[0].id,'enhanced');assert.equal(resolveOperation(state,r),state);
 assert.deepEqual(projectCareerProgression(readCampaign(JSON.stringify(state))).delivered,p.delivered);
 const forged={...state,history:state.history.map(x=>({...x,dispatchGrants:[{kind:'weapon',id:'ar-m4a1',quantity:4}]}))};
 assert.equal(readCampaign(JSON.stringify(forged)),null);
});
test('CP6 attachment quote reflects lock, actual owned fit and atomic purchase without preview mutation',()=>{
 const {state}=third(),id=state.operators[0].id,serial=state.inventory.serializedWeapons[0].id;
 const issued=equipCampaignCatalogWeapon(state,id,serial),op=issued.operators[0];
 assert.equal(op.weaponSerialId,serial);
 const locked=projectAttachmentChoices(issued,op,'sling').find(x=>x.id==='sling-traditional');
 assert.ok(locked);assert.equal(locked.status,'locked');
 const c={...issued,funds:1000,dispatchDepartment:{...issued.dispatchDepartment,successful:4,responses:4}};
 const original=JSON.stringify(c),row=projectAttachmentChoices(c,c.operators[0],'sling').find(x=>x.id==='sling-traditional');
 assert.equal(row.status,'buy');assert.equal(row.cost,35);assert.equal(JSON.stringify(c),original);
 const bought=purchaseAndEquipWeaponAttachment(c,id,'sling',row.id);assert.equal(c.funds-bought.funds,row.cost);
 const removed=equipCampaignWeaponAttachment(bought,id,'sling','sling-none');assert.equal(removed.inventory.attachments[row.id],1);
 assert.equal(projectAttachmentChoices(removed,removed.operators[0],'sling').find(x=>x.id===row.id).status,'fit');
 assert.deepEqual(projectAttachmentChoices(c,c.operators[1],'optic'),[]);
});
test('CP6 pistol accessories use the existing stock and preserve same-model ammo identities',()=>{
 const early=at(0),id=early.operators[0].id,recipe=captureStudioSecondary(early.operators[0]);
 const light={...recipe,customization:{...recipe.customization,light:'compact'}};
 assert.equal(quoteCampaignSecondaryRecipe(early,id,light).ok,false);
 const c=at(4),q=quoteCampaignSecondaryRecipe(c,id,light);
 assert.ok(q.ok);assert.equal(q.cost,135);
 const next=applyCampaignSecondaryRecipe(c,id,light);
 const a=c.operators[0].loadout.secondary,b=next.operators[0].loadout.secondary;
 assert.equal(b.customization.light,'compact');assert.equal(a.loadedMagazineId,b.loadedMagazineId);
 assert.equal(secondaryRoundTotal(a),secondaryRoundTotal(b));assert.deepEqual(a.spareMagazines.map(m=>m.id),b.spareMagazines.map(m=>m.id));
 const removed=applyCampaignSecondaryRecipe(next,id,recipe);assert.equal(removed.inventory.attachments['light-compact'],1);
 const fitted=applyCampaignSecondaryRecipe(removed,id,light);assert.equal(fitted.funds,removed.funds);assert.equal(fitted.inventory.attachments['light-compact'],0);
 const swapped=equipCampaignSecondary(fitted,id,'glock-g26');assert.equal(swapped.inventory.attachments['light-compact'],1);
 assert.ok(readCampaign(JSON.stringify(next)));
});
