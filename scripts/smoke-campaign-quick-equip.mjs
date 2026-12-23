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
