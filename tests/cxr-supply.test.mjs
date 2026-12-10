import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {quoteCampaignSupplyPurchase,acceptContract} from '../src/campaign-state.ts';
import {quoteCampaignSquadRefill,refillCampaignSquad} from '../src/equipment-campaign-squad-refill.ts';
import {buyCampaignGearStock} from '../src/campaign-gear-economy.ts';
import {projectSupply,projectArmory} from '../src/ui/campaign/supply-summary.ts';
import {filterCampaignCatalog} from '../src/ui/campaign/visual-catalog.ts';
import {sidearmVariants} from '../src/ui/campaign/attachment-choice.ts';
import {factoryGlockRecipe} from '../src/arsenal/glock-saved-builds.ts';
const start=()=>newDispatchPatrolCareer(812);
const actions={buyWeapon:()=>{},buyGear:()=>{}};
test('CXR5 reserve projections reflect exact issue and purchase quotes, without hidden locked stock',()=>{
 const c=start(),raw=JSON.stringify(c),p=projectSupply(c);
 assert.deepEqual(p.rows.map(r=>r.key),['ammo','medical']);
 assert.deepEqual(p.refill,quoteCampaignSquadRefill(c));
 for(const row of p.rows)assert.deepEqual(row.quote,quoteCampaignSupplyPurchase(c,row.key));
 const depleted={...c,supplies:{...c.supplies,ammo:0,medical:0},operators:c.operators.map(o=>({...o,medicalSupplies:Object.fromEntries(Object.keys(o.medicalSupplies).map(k=>[k,0]))}))};
 const q=projectSupply(depleted);
 assert.ok(q.shortages.some(r=>r.key==='medical'));
 assert.ok(q.shortageCost>=quoteCampaignSupplyPurchase(depleted,'medical').cost);
 const issued=refillCampaignSquad(c);
 assert.equal(c.supplies.ammo-issued.supplies.ammo,p.refill.cost.ammo);
 assert.equal(c.supplies.medical-issued.supplies.medical,p.refill.cost.medical);
 assert.equal(JSON.stringify(c),raw);
});
test('CXR5 Armory distinguishes authorized, owned, future and permanently excluded models',()=>{
 const c=start(),raw=JSON.stringify(c),items=projectArmory(c,actions);
 assert.ok(items.every(i=>i.authorized||i.unlock!==null||i.stock+i.issued>0));
 assert.ok(filterCampaignCatalog(items,'available').every(i=>i.authorized));
 assert.ok(filterCampaignCatalog(items,'upcoming').every(i=>!i.authorized&&i.unlock!==null));
 const g19=items.find(i=>i.id==='sidearm:glock-g19-gen3');
 assert.ok(g19&&g19.authorized&&g19.issued===2);
 const bought=buyCampaignGearStock({...c,funds:10000},g19.id);
 const after=projectArmory(bought,actions).find(i=>i.id===g19.id);
 assert.equal(after.stock,g19.stock+1);assert.equal(after.issued,g19.issued);
 const locked=acceptContract(c,c.contracts[0].id);
 assert.ok(projectArmory(locked,actions).every(i=>!i.enabled));
 assert.equal(JSON.stringify(c),raw);
});
test('CXR5 shared sidearm option recipes preserve committed recipe and unrelated slots',()=>{
 const r=factoryGlockRecipe('glock-g19-gen3'),raw=JSON.stringify(r);
 const opts=sidearmVariants(r,'light');
 assert.deepEqual(opts.map(o=>o.id),['none','compact']);
 for(const o of opts){assert.equal(o.recipe.model,r.model);assert.equal(o.recipe.customization.finish,r.customization.finish);assert.equal(o.recipe.customization.light,o.id);}
 assert.equal(JSON.stringify(r),raw);
});
