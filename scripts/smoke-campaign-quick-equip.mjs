/** Browser acceptance for resolving the first briefing advisory, without auto-issue. */
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright';

const port=Number(process.env.FIELDWORK_QUICK_EQUIP_PORT??4194);
const origin='http://127.0.0.1:'+port;
const server=await createServer({server:{host:'127.0.0.1',port,strictPort:true}});
await server.listen();
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.FIELDWORK_CHROMIUM?{executablePath:process.env.FIELDWORK_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader']}: {})});
 for(const mode of ['operations','dispatch','low-light']){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   const page=await context.newPage();
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   const {key,owner}=await page.evaluate(async mode=>{
    const dispatch=mode==='dispatch';
    const {newOperationsCampaign,equipCampaignGear}=await import('/src/campaign-state.ts');
    const {newDispatchPatrolCareer}=await import('/src/dispatch-campaign-starter.ts');
    const {commitCampaignToSlot,campaignSlotKey}=await import('/src/campaign-save-slots.ts');
    const {setCampaignPrimaryRounds,setCampaignSecondaryRounds}=await import('/src/equipment-campaign-quick-prep.ts');
    const slot=dispatch?'dispatch':'operations';
    const c=dispatch?newDispatchPatrolCareer(812,false):newOperationsCampaign(503,'eastern');
    let fixture=c;
    const id=(mode==='low-light'?c.squadIds[0]:c.squadIds.at(-1));
    if(mode==='low-light'){
     for(const member of c.squadIds)fixture=equipCampaignGear(fixture,member,'utility','utility-none');
     fixture={...fixture,contracts:fixture.contracts.map(contract=>contract.assignment?{...contract,assignment:{...contract.assignment,environment:{mode:'night',power:'supplied'}}}:contract)};
    }else fixture=(dispatch?setCampaignSecondaryRounds:setCampaignPrimaryRounds)(c,id,0);
    if(fixture===c||!commitCampaignToSlot(fixture,slot))throw Error('Cannot create Quick Equip fixture');
    return {key:campaignSlotKey(slot),owner:fixture.operators.find(o=>o.id===id).callsign};
   },mode);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').click();
   await page.getByRole('tab',{name:'Orders',exact:true}).click();
   const snapshot=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const before=await snapshot();
   await page.locator('.cxr-case-card').first().click();
   const brief=page.locator('.cxr-mission-briefing'),quick=brief.getByRole('button',{name:'Quick Equip',exact:true});
   assert.equal(await quick.count(),1);
   assert.match(await brief.locator('#campaign-first-loadout-advisory').innerText(),mode==='low-light'?/No fitted light/:new RegExp(owner+' has no '+(mode==='dispatch'?'secondary':'primary')+' ammunition'));
   assert.equal(await brief.locator('details.campaign-preflight-warning').evaluate(el=>el.open),false);
   assert.equal(await brief.getByRole('button',{name:'Accept & Plan'}).isEnabled(),true);
   await quick.click();
   const targetName=mode==='low-light'?'light':mode==='dispatch'?'secondary-ammo':'primary-ammo';
   const target=page.locator('[data-quick-kit-target="'+targetName+'"]');
   await target.waitFor();
   assert.equal(await target.count(),1);
   await target.evaluate(el=>{if(!el.contains(document.activeElement))throw Error('Relevant ammunition control has no focus');});
   assert.equal(await page.getByRole('region',{name:owner+' quick mission kit'}).count(),1);
   assert.equal(await snapshot(),before,'Quick Equip must not issue gear or alter the save');
   const kit=page.getByRole('region',{name:owner+' quick mission kit'});
   const fit=await kit.evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth}));
   assert.ok(fit.scroll<=fit.width+3,'Quick Equip overflow');
   // All three grenade types have identical controls regardless of their current authorization.
   await kit.getByRole('button',{name:/Edit grenades for /}).click();
   const supplies=kit.getByRole('dialog',{name:'Carried supplies',exact:true});
   await supplies.waitFor();
   for(const id of ['flashbang','frag','smoke']){
    const row=supplies.locator('[data-qe-field-item="'+id+'"]');
    assert.equal(await row.count(),1,id+' is missing or duplicated');
    assert.equal(await row.locator('button').count(),2,id+' should share the same quantity controls');
    assert.ok((await row.innerText()).length>0);
   }
   assert.ok(await supplies.evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Supplies dialog overflow');
   if(mode==='operations'&&process.env.FIELDWORK_QE_SCREENSHOTS)await page.screenshot({path:process.env.FIELDWORK_QE_SCREENSHOTS+'/supplies.png',animations:'disabled'});
   await supplies.getByRole('button',{name:'BACK',exact:true}).click();
   // Read-only browsing and staged item selection do not change the campaign.
   await kit.getByRole('button',{name:/Change armor for /}).click();
   const picker=page.locator('.qe-picker-dialog');
   await picker.waitFor();
   assert.ok(await picker.locator('.qe-picker-image').isVisible());
   if(mode==='operations'&&process.env.FIELDWORK_QE_SCREENSHOTS)await page.screenshot({path:process.env.FIELDWORK_QE_SCREENSHOTS+'/picker.png',animations:'disabled'});
   const alternative=picker.locator('[role="option"]:not(:disabled):not(.is-selected)').first();
   if(await alternative.count())await alternative.click();
   assert.equal(await snapshot(),before,'Picker selection must not equip before confirmation');
   await picker.getByRole('button',{name:'BACK',exact:true}).click();
   await picker.waitFor({state:'detached'});
   assert.equal(await snapshot(),before,'Browsing Quick Equip mutated save');
   if(mode==='operations'){
    for(const width of [320,1024]){
     await page.setViewportSize({width,height:844});
     assert.ok(await kit.evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Kit overflow at '+width);
     await kit.getByRole('button',{name:/Edit grenades for /}).click();
     await supplies.waitFor();
     assert.ok(await supplies.evaluate(el=>el.scrollWidth<=el.clientWidth+3),'Supplies overflow at '+width);
     await supplies.getByRole('button',{name:'BACK',exact:true}).click();
    }
    await page.setViewportSize({width:390,height:844});
   }
   if(process.env.FIELDWORK_QE_SCREENSHOTS){
    await kit.evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:process.env.FIELDWORK_QE_SCREENSHOTS+'/'+mode+'-quick-equip.png',animations:'disabled'});
   }
   if(mode!=='low-light'){
    await kit.getByRole('button',{name:mode==='dispatch'?/Edit secondary ammo for /:/Edit primary ammo for /}).click();
    await supplies.waitFor();
    const input=supplies.getByRole('spinbutton',{name:mode==='dispatch'?/Secondary rounds for /:/Primary rounds for /});
    assert.equal(await input.inputValue(),'0');
    await input.fill('1');
    const apply=supplies.getByRole('button',{name:mode==='dispatch'?/Apply secondary rounds for /:/Apply primary rounds for /});
    assert.equal(await apply.isEnabled(),true);
    await apply.click();
    await supplies.waitFor();
    const old=JSON.parse(before),next=JSON.parse(await snapshot());
    assert.equal(next.supplies.ammo,old.supplies.ammo-1,'Exact issue must conserve ammo stock');
    const person=next.operators.find(o=>o.callsign===owner);
    assert.equal(mode==='dispatch'?person.loadout.secondary.loadedRounds+person.loadout.secondary.spareMagazines.reduce((n,m)=>n+m.rounds,0):person.magazine+person.reserve,1);
    await supplies.getByRole('button',{name:'BACK',exact:true}).click();
   }
   await page.getByRole('button',{name:/RETURN TO CASE/}).click();
   await brief.getByRole('button',{name:'Accept & Plan'}).waitFor();
   console.log(mode+' Quick Equip focus, supplies, picker, and briefing return passed');
  }finally{await context.close();}
 }
 // A normal Team→Profile→Loadout visit (no pending briefing) must survive
 // the same authoritative save/rerender as the briefing path.
 for(const mode of ['operations','dispatch']){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   await page.goto(origin,{waitUntil:'domcontentloaded'});
   const {key,id,owner}=await page.evaluate(async mode=>{
    const {newOperationsCampaign}=await import('/src/campaign-state.ts');
    const {newDispatchPatrolCareer}=await import('/src/dispatch-campaign-starter.ts');
    const {commitCampaignToSlot,campaignSlotKey}=await import('/src/campaign-save-slots.ts');
    const {initialCommandState}=await import('/src/career-command-policy.ts');
    const {startCommandCatalog}=await import('/src/operations-command-rewards.ts');
    const {setCampaignPrimaryRounds,setCampaignSecondaryRounds}=await import('/src/equipment-campaign-quick-prep.ts');
    let c=mode==='operations'?newOperationsCampaign(503,'eastern'):newDispatchPatrolCareer(812,false);
    const id=c.squadIds.at(-1);
    if(mode==='operations'){
     // Synthetic established authorization and inventory for this UI witness.
     c={...c,day:8,operationsSuccessfulCount:7,command:{...initialCommandState(3),catalog:startCommandCatalog('eastern',3)},supplies:{...c.supplies,flash:12,frag:3,smoke:3}};
     c=setCampaignPrimaryRounds(c,id,0);
    }else c=setCampaignSecondaryRounds(c,id,0);
    if(!commitCampaignToSlot(c,mode))throw Error('Cannot save Team loadout fixture');
    return {key:campaignSlotKey(mode),id,owner:c.operators.find(o=>o.id===id).callsign};
   },mode);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').click();
   await page.getByRole('tab',{name:'Team',exact:true}).click();
   await page.locator('.cxr-team-deployment .cxr-touch-tile[data-operator-id="'+id+'"] .campaign-uxr-slot-main').click();
   await page.locator('.cxr-touch-controls').getByRole('button',{name:'Profile',exact:true}).click();
   await page.getByRole('tab',{name:'Loadout',exact:true}).click();
   const person=page.locator('.cxr-team-inspector[data-operator-id="'+id+'"][data-inspector-section="loadout"]');
   const kit=person.getByRole('region',{name:owner+' quick mission kit'});
   const supplies=kit.getByRole('dialog',{name:'Carried supplies',exact:true});
   const snapshot=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   if(mode==='operations'){
    await kit.getByRole('button',{name:/Edit grenades for /}).click();
    await supplies.waitFor();
    for(const kind of ['flashbang','frag','smoke']){
     const row=supplies.locator('[data-qe-field-item="'+kind+'"]');
     const quantity=c=>c.operators.find(o=>o.id===id).loadout.fieldInventory.stacks.filter(s=>s.itemId===kind).reduce((n,s)=>n+s.quantity,0);
     const before=await snapshot();
     await row.getByRole('button',{name:/Issue one /}).click();
     await supplies.waitFor({timeout:5000});
     assert.ok(await person.isVisible(),'Loadout closed after '+kind+' issue');
     const issued=await snapshot();
     assert.equal(quantity(issued),quantity(before)+1);
     if(kind!=='flashbang')assert.equal(issued.supplies[kind],before.supplies[kind]-1);
     await row.getByRole('button',{name:/Return one /}).click();
     await supplies.waitFor({timeout:5000});
     const returned=await snapshot();
     assert.equal(quantity(returned),quantity(before));
     assert.equal(returned.supplies[kind==='flashbang'?'flash':kind],before.supplies[kind==='flashbang'?'flash':kind]);
    }
   }else{
    await kit.getByRole('button',{name:/Edit secondary ammo for /}).click();
    await supplies.waitFor();
    await supplies.getByRole('spinbutton',{name:/Secondary rounds for /}).fill('1');
    await supplies.getByRole('button',{name:/Apply secondary rounds for /}).click();
    await supplies.waitFor({timeout:5000});
    assert.ok(await person.isVisible(),'Normal Dispatch loadout closed after ammo issue');
   }
   await supplies.getByRole('button',{name:'BACK',exact:true}).click();
   await supplies.waitFor({state:'hidden'});
   assert.ok(await person.isVisible(),'Back should close only supplies');
   await page.getByRole('button',{name:'Close profile',exact:true}).click();
   assert.equal(await person.count(),0,'Explicit close must still dismiss inspector');
   console.log(mode+' normal Team loadout retains editor across supply commits');
  }finally{await page.close();}
 }
 // The unified carry guard is optional at the app boundary. Exercise that
 // capability through the real screen and editor rather than changing boot flags.
 const carryPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await carryPage.goto(origin,{waitUntil:'domcontentloaded'});
 await carryPage.evaluate(async()=>{
  const {CampaignScreen}=await import('/src/campaign-ui.ts');
  const {newOperationsCampaign}=await import('/src/campaign-state.ts');
  const {initialEquipmentLoadout,setEquipmentChoice}=await import('/src/equipment-loadouts.ts');
  const {captureDeploymentInventory}=await import('/src/equipment-deployment-snapshot.ts');
  let c=newOperationsCampaign(503,'eastern');
  const id=c.squadIds.at(-1);
  c={...c,operators:c.operators.map(member=>{
   if(member.id!==id)return member;
   let kit=initialEquipmentLoadout(member.weapon);
   for(const [slot,item] of [['rig','rig-none'],['armor','armor-none'],['belt','belt-none'],['backpack','backpack-none'],['medical','medical-none'],['utility','utility-none']])kit=setEquipmentChoice(kit,slot,item);
   kit.fieldInventory={version:1,stacks:[{itemId:'flashbang',quantity:20,location:'rig'}]};
   return {...member,loadout:kit,wardrobe:undefined,magazines:[],reserve:0};
  })};
  try{captureDeploymentInventory({...c.operators.find(o=>o.id===id),carryMode:'unified'});throw Error('carry fixture unexpectedly fits');}
  catch(error){if(!/UNIFIED CARRY DOES NOT FIT/.test(error.message))throw error;}
  document.querySelectorAll('.campaign-screen').forEach(el=>el.remove());
  const screen=new CampaignScreen({carryMode:'unified'});
  screen.home(c,'operations');
 });
 await carryPage.getByRole('tab',{name:'Orders',exact:true}).click();
 await carryPage.locator('.cxr-case-card').first().click();
 const blocked=carryPage.locator('.cxr-mission-briefing');
 const title=await blocked.locator('h2').first().innerText();
 assert.equal(await blocked.getByRole('button',{name:'Accept & Plan'}).isEnabled(),false);
 await blocked.getByRole('button',{name:'Fix carry layout'}).click();
 await carryPage.locator('.fw-outfitter-carry-panel:visible').waitFor();
 await carryPage.getByRole('button',{name:/RETURN TO BRIEFING/}).click();
 await blocked.waitFor();
 assert.equal(await blocked.locator('h2').first().innerText(),title);
 console.log('Unified carry blocker opens the existing editor and returns to its briefing');
}finally{await browser?.close();await server.close();}
