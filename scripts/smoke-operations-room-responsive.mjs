/** Operations R21 browser smoke: layout, overflow, keyboard navigation and screenshots. */
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
const port=4195, origin='http://127.0.0.1:'+port;
const out=process.env.OPERATIONS_ACCEPTANCE_DIR??'artifacts/operations-room';
mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,[
 'node_modules/vite/bin/vite.js','--host','127.0.0.1',
 '--port',String(port),'--strictPort'
],{stdio:'ignore'});
const check=(condition,message)=>{if(!condition)throw Error(message);};
// C9: build reproducible acceptance data with the published domain transitions.
// These are synthetic test operation reports, never claims about a real player's
// campaign. Persist through the actual Dispatch save slot and reload normally.
async function seedCareerScenario(page){
 return page.evaluate(async()=>{
  const domain=await import('/src/campaign-state.ts');
  const key='fieldwork3d.dispatch-campaign.v1';
  const raw=localStorage.getItem(key);
  let campaign=domain.readCampaign(raw);
  if(!campaign||campaign.rules?.template!=='dispatch')
   throw Error('C9 requires a valid saved Dispatch campaign');
  for(let i=0;i<10;i++){
   const contract=campaign.contracts.find(k=>k.status==='available'&&k.deadline>=campaign.day);
   if(!contract)throw Error('No open case for simulated operation '+i);
   const accepted=domain.acceptContract(campaign,contract.id);
   campaign=domain.resolveOperation(accepted,{
    id:'c9-acceptance-'+i,contractId:contract.id,day:campaign.day,
    outcome:'success',grade:i%2?'A':'B',elapsed:90+i*7,
    participatingIds:[...campaign.squadIds],casualties:[],objective:true,events:[]
   });
   if(campaign.history.length!==i+1)
    throw Error('Domain did not settle simulated operation '+i);
  }
  for(let i=0;i<4;i++){
   const previous=campaign.operators.length;
   campaign=domain.hireRecruit(campaign);
   if(campaign.operators.length!==previous+1)
    throw Error('Could not populate reserves '+i);
  }
  campaign={
   ...campaign,
   supplies:{...campaign.supplies,ammo:0,medical:0,flash:0},
   operators:campaign.operators.map((operator,i)=>i===0?
    {...operator,recoveryDays:3,injuries:1}:operator)
  };
  if(!domain.readCampaign(JSON.stringify(campaign)))
   throw Error('Synthesized C9 campaign failed save validation');
  localStorage.setItem(key,JSON.stringify(campaign));
  localStorage.setItem('fieldwork3d.campaign-active-slot.v1','dispatch');
  return {day:campaign.day,total:campaign.history.length,
   operators:campaign.operators.length,open:campaign.contracts.filter(c=>
    c.status==='available'&&c.deadline>=campaign.day).length};
 });
}
async function acceptSavedScenario(page){
 return page.evaluate(async()=>{
  const domain=await import('/src/campaign-state.ts');
  const key='fieldwork3d.dispatch-campaign.v1';
  const campaign=domain.readCampaign(localStorage.getItem(key));
  if(!campaign)throw Error('Saved scenario unavailable');
  const contract=campaign.contracts.find(c=>c.status==='available'&&c.deadline>=campaign.day);
  if(!contract)throw Error('No open contract to accept');
  const next=domain.acceptContract(campaign,contract.id);
  if(next.activeContractId!==contract.id)throw Error('Domain contract acceptance failed');
  localStorage.setItem(key,JSON.stringify(next));
  return contract.id;
 });
}
// C9.2: exercise a saved, nonempty campaign after full-page reload.
async function assessEstablishedCareer(page,name,mobile){
 const expected=await seedCareerScenario(page);
 check(expected.total===10&&expected.operators===8,
  name+' fixture should contain ten resolved operations and eight operators');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Continue DISPATCH CAMPAIGN'}).click();
 await page.locator('#campaign-tab-overview').waitFor({timeout:30000});
 check((await page.locator('.campaign-day').textContent())?.includes(String(expected.day)),
  name+' saved campaign day did not survive reload');
 for(const tab of ['overview','personnel','contracts','logistics','chronicle']){
  await page.locator('#campaign-tab-'+tab).click();
  const dimensions=await page.locator('.campaign-screen').evaluate(el=>({
   width:el.clientWidth,scroll:el.scrollWidth
  }));
  check(dimensions.scroll<=dimensions.width+3,
   name+' established '+tab+' horizontal overflow');
  if(tab==='overview'){
   check((await page.locator('.campaign-duty-banner').textContent())?.includes('RESTORE TEAM READINESS'),
    name+' career did not surface recovery as next priority');
   check(await page.locator('.campaign-duty-return').count()===1,
    name+' latest response context missing after saved career reload');
   check(await page.locator('.campaign-readiness-warning').count()>=2,
    name+' depleted supplies or recovery warnings missing');
  }
  if(tab==='personnel'){
   check(await page.locator('.campaign-person-expand').count()===8,
    name+' full roster did not render');
   check(await page.locator('.campaign-person-expand').first()
    .locator(':scope > summary').isVisible(),name+' roster summary unreachable');
   check(await page.locator('#campaign-panel-personnel .campaign-uxr-slot').count()===4,
    name+' visual deployment slots missing');
   check(await page.locator('.campaign-uxr-reserve').count()===4,
    name+' reserve selector missing or incomplete');
  }
  if(tab==='contracts'){
   check(await page.locator('.campaign-contract-review').count()>0,
    name+' continuing campaign has no reviewable cases');
   // C10: preflight has more focusable content than Cancel and Deploy. Make
   // the real case-to-logistics-to-case loop and focus trap part of acceptance.
   await page.locator('.campaign-contract-review').first().click();
   const sheet=page.locator('.campaign-preflight[role="dialog"]');
   check(await sheet.count()===1,name+' preflight dialog unavailable');
   const warnings=sheet.locator('.campaign-preflight-warning');
   check(await warnings.count()===1,name+' readiness advisories absent');
   const warnBeforeRoster=await sheet.evaluate(el=>{
    const warn=el.querySelector('.campaign-preflight-warning');
    const roster=el.querySelector('.campaign-preflight-roster');
    return !!warn&&!!roster&&!!(warn.compareDocumentPosition(roster)&Node.DOCUMENT_POSITION_FOLLOWING);
   });
   check(warnBeforeRoster,name+' preflight advisories buried after roster');
   check(await sheet.locator('[data-briefing-role="objective"]').count()===1,name+' missing briefing objective hierarchy');
   check(await sheet.locator('.campaign-inline-briefing-intel dialog').count()===0,name+' briefing intelligence still opens nested dialog');
   const summary=sheet.locator('.campaign-preflight-extra > summary').filter({hasText:'ADDITIONAL INTELLIGENCE'});
   const readiness=sheet.locator('.campaign-preflight-extra > summary').filter({hasText:'STARTING WEAPON READINESS'});
   check(await readiness.count()===1,name+' missing starting readiness disclosure');
   const deploy=sheet.getByRole('button',{name:'ACCEPT & DEPLOY'});
   check(await deploy.isDisabled(),name+' injured squad must not be deployable');
   const cancel=sheet.getByRole('button',{name:'RETURN TO CONTRACTS',exact:true});
   await cancel.focus();
   await cancel.press('Tab');
   check(await summary.evaluate(el=>el===document.activeElement),
    name+' preflight forward Tab escaped interactive sheet');
   await summary.press('Shift+Tab');
   check(await cancel.evaluate(el=>el===document.activeElement),
    name+' preflight reverse Tab escaped interactive sheet');
   await sheet.getByRole('button',{name:'CHECK LOGISTICS'}).click();
   check(await page.locator('#campaign-tab-logistics').getAttribute('aria-selected')==='true',
    name+' check logistics did not open Supply');
   await page.locator('#campaign-panel-logistics .campaign-preparation-return button').click();
   check(await page.locator('.campaign-preflight[role="dialog"]').count()===1,
    name+' return-to-case did not restore briefing');
   await page.getByRole('button',{name:'RETURN TO CONTRACTS'}).click();
   check(await page.locator('.campaign-preflight[role="dialog"]').count()===0,
    name+' closing case review failed');
  }
  if(tab==='logistics'){
   const stock=await page.locator('.campaign-logistics-stat strong')
    .allTextContents();
   check(stock.length>=4&&stock.slice(0,3).every(count=>count.trim()==='0'),
    name+' exhausted reserves were not restored');
   check(await page.locator('.campaign-uxr-stock-button[aria-pressed="true"]').count()===1,
    name+' selected HQ resource is not identifiable');
   // Zero stock is not automatically an alert: only an actual refill deficit
   // requires a warning. The four authoritative quantities remain visible.
  }
  if(tab==='chronicle'){
   const recent=page.locator('.campaign-chronicle>.campaign-uxr-record-index');
   check(await recent.locator('.campaign-uxr-record-row').count()===8,
    name+' Records should show only eight recent operations');
   const earlier=page.locator('.campaign-operation-more');
   check(await earlier.count()===1,name+' missing older record disclosure');
   check(await earlier.locator('.campaign-operation-record').count()===0,
    name+' earlier records should be lazy before opening');
   await earlier.locator(':scope > summary').click();
   // Native details toggles dispatch asynchronously after the click. Await the
   // lazy-rendered cards rather than reading the DOM in the same event turn.
   await earlier.locator('.campaign-operation-record').nth(1)
    .waitFor({state:'attached',timeout:5000});
   check(await earlier.locator('.campaign-operation-record').count()===2,
    name+' earlier history failed to load remaining two records');
   await earlier.locator('dialog[open] .campaign-detail-back').click();
   const detail=page.locator('.campaign-uxr-record-inspector .campaign-operation-detail').first();
   await detail.locator(':scope > summary').click();
   check(await detail.locator('.campaign-operation-participants').isVisible(),
    name+' saved operation participants inaccessible');
   await detail.locator(':scope > summary').click();
   const archiveRoute=page.locator('.campaign-career-archive-route');
   await archiveRoute.locator(':scope > summary').click();
   const milestones=page.locator('.campaign-career-timeline');
   check(await milestones.count()===1,name+' recorded milestones missing');
   await milestones.locator(':scope > summary').click();
   check(await milestones.locator('.campaign-career-event').count()>0,
    name+' saved personnel milestones inaccessible');
   await archiveRoute.locator('dialog[open] .campaign-detail-back').click();
  }
  if(mobile){
   const tabs=page.locator('.campaign-tab');
   const heights=await tabs.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));
   check(heights.every(h=>h>=44),name+' established tab target below 44px');
  }
 }
 await page.screenshot({path:out+'/'+name+'-established-records.png',animations:'disabled'});
 return expected;
}
// C9.3: a second reload must resume an accepted case without unlocking squad edits.
async function assessActiveDeployment(page,name,expected){
 const acceptedId=await acceptSavedScenario(page);
 await page.reload({waitUntil:'domcontentloaded'});
 // The cold-start menu intentionally receives save-availability flags only;
 // campaign metadata/status is rendered when an explicit savedCampaigns map is
 // passed. Verify persistence from the authoritative save, then enter normally.
 await page.locator('.campaign-landing-primary').waitFor({state:'visible'});
 const persisted=await page.evaluate(async()=>{
  const {readCampaign}=await import('/src/campaign-state.ts');
  const saved=readCampaign(localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
  return {active:saved?.activeContractId??null,history:saved?.history.length??0};
 });
 check(persisted.active===acceptedId,
  name+' accepted deployment was not retained in saved campaign');
 check(persisted.history===expected.total,
  name+' accepting a case unexpectedly changed saved operation history');
 await page.getByRole('button',{name:'Continue DISPATCH CAMPAIGN'}).click();
 await page.locator('#campaign-tab-overview').waitFor({timeout:30000});
 check((await page.locator('.campaign-overview-primary-action').textContent())
  ?.includes('CONTINUE DEPLOYMENT'),name+' active mission resume action missing');
 await page.locator('#campaign-tab-personnel').click();
 const disabled=await page.locator('.campaign-uxr-slot-change')
  .evaluateAll(els=>els.length===4&&els.every(el=>el.disabled));
 check(disabled,name+' squad slots editable during an active deployment');
 const lockedKit=await page.locator('.campaign-person:visible .campaign-quick-kit button.qe-slot-button, .campaign-person:visible .campaign-quick-kit button.campaign-quick-kit-refill').evaluateAll(els=>els.length>=4&&els.every(el=>el.disabled));
 check(lockedKit,name+' quick mission kit bypassed the active deployment lock');
 await page.locator('#campaign-tab-chronicle').click();
 check(await page.locator('.campaign-chronicle>.campaign-uxr-record-index .campaign-uxr-record-row')
  .count()===Math.min(8,expected.total),
  name+' accepting a contract altered recent operation history');
 check(await page.locator('.campaign-operation-more').count()===(expected.total>8?1:0),
  name+' accepting a contract altered older operation access');
 check((await page.locator('.campaign-funds .campaign-day').textContent())
  ?.includes(String(expected.day)),name+' active deployment changed saved day');
 await page.screenshot({path:out+'/'+name+'-active-deployment.png',animations:'disabled'});
 console.log(name+' passed: 8-operator saved career, 10 reports, depleted reserves, active '+acceptedId);
}
async function assess(browser,{name,width,height,mobile}){
 const context=await browser.newContext({
  viewport:{width,height},deviceScaleFactor:mobile?2:1,
  isMobile:mobile,hasTouch:mobile
 });
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('.campaign-landing:not(.campaign-landing-subpage)').waitFor({timeout:30000});
  const hero=await page.locator('.campaign-landing-hero').boundingBox();
  const actions=await page.locator('.campaign-landing-actions').boundingBox();
  check(hero&&actions,name+' main-menu components are missing');
  check(mobile?hero.y+hero.height<=actions.y+8:
   hero.x+hero.width<=actions.x+8,name+' main-menu panels overlap');
  await page.screenshot({path:out+'/'+name+'-menu.png',animations:'disabled'});
  // Main menu's accessible primary name is deliberately 'Create a new campaign';
  // the visible NEW CAMPAIGN heading is not the button's accessible name.
  await page.locator('.campaign-landing-primary').click();
  await page.getByRole('button',{name:/^DISPATCH —/}).click();
  // This existing acceptance fixture exercises the four-officer tactical career.
   await page.locator('summary').filter({hasText:'CUSTOMIZE CAMPAIGN RULES'}).click();
   await page.getByRole('checkbox',{name:'Start with legacy tactical team'}).check();
   await page.getByRole('dialog',{name:'CAMPAIGN SETTINGS'}).getByRole('button',{name:'BACK',exact:true}).click();
   await page.getByRole('button',{name:'CREATE DISPATCH',exact:true}).click();
  await page.getByRole('heading',{name:'MEET YOUR TEAM',exact:true}).waitFor();
  const initialDispatchSave=await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
  check(!!initialDispatchSave,name+' introduction shown before successful save');
  check(await page.locator('.campaign-ce-team-rail .campaign-uxr-slot').count()===4,name+' introduction roster missing');
  check(await page.locator('.campaign-ce-team-rail [data-campaign-portrait]').count()===4,
   name+' real model portrait targets missing');
  check(await page.locator('.campaign-ce-team-rail .campaign-uxr-silhouette-head').count()===0,
   name+' placeholder silhouette still mounted');
  // Explicitly require actual model readback where the browser supports WebGL.
  // Headless software GL may be unavailable; no false image is manufactured.
  const supportsGL=await page.evaluate(()=>{
   const gl=document.createElement('canvas').getContext('webgl2');
   if(!gl)return false;gl.getExtension('WEBGL_lose_context')?.loseContext();return true;
  });
  if(supportsGL)await page.waitForFunction(()=>document.querySelectorAll(
   '.campaign-ce-team-rail img.campaign-operator-portrait').length===4,{},{timeout:30000});
  if(supportsGL)check(await page.locator('.campaign-ce-team-rail img.campaign-operator-portrait').evaluateAll(imgs=>imgs.every(img=>img.naturalWidth===320&&img.naturalHeight===320)),name+' campaign portraits have incorrect capture resolution');
  check(await page.locator('.campaign-intro-compact .campaign-creator-actions button').count()===2,
   name+' redundant introduction actions');

  await page.getByRole('button',{name:'REVIEW FIRST ASSIGNMENT',exact:true}).click();
  check(await page.locator('.campaign-preflight[role="dialog"]').count()===1,name+' first assignment review did not open');
  const firstSheet=page.locator('.campaign-preflight[role="dialog"]');
  const firstTitle=await firstSheet.locator('#campaign-preflight-title').textContent();
  check(!!firstTitle,name+' opening incident title absent');
  const initialCases=JSON.parse(initialDispatchSave).contracts;
  check(initialCases.length===3&&initialCases.every(k=>k.scale==='small'&&k.graph?.nodeId==='opening'),
   name+' opening choices are not compact graph roots');
  await firstSheet.locator('button.campaign-preflight-member').first().click();
  check(await page.locator('#campaign-tab-personnel').getAttribute('aria-selected')==='true',name+' optional team preparation failed');
  const returnControl=page.locator('#campaign-panel-personnel .campaign-preparation-return button');
  if(mobile){const visible=await returnControl.boundingBox();const header=await page.locator('.campaign-cx-status').boundingBox();check(visible&&header&&visible.y>=header.y+header.height-2,name+' return-to-case control overlaps header');}
  await returnControl.click();
  check(await firstSheet.locator('#campaign-preflight-title').textContent()===firstTitle,name+' preparation changed case identity');
  await firstSheet.getByRole('button',{name:/^SUPPLY · /}).click();
  await page.locator('#campaign-panel-logistics .campaign-preparation-return button').click();
  check(await firstSheet.locator('#campaign-preflight-title').textContent()===firstTitle,name+' supply return changed case identity');
  await page.getByRole('button',{name:'RETURN TO HQ',exact:true}).click();
  await page.getByRole('button',{name:'REVIEW ASSIGNMENT',exact:true}).click();
  check(await page.locator('.campaign-preflight[role="dialog"]').count()===1,name+' HQ assignment review did not open');
  await page.getByRole('button',{name:'RETURN TO HQ',exact:true}).click();
  await page.locator('#campaign-tab-overview').waitFor({timeout:30000});
  check(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))===initialDispatchSave,
   name+' reviewing an assignment mutated the saved campaign');
  check((await page.locator('.campaign-duty-banner').textContent())?.includes('FIRST SHIFT'),
   name+' initial headquarters duty context missing');
  let c12SavedProcurement=null;
  for(const tab of ['overview','personnel','contracts','logistics','chronicle']){
   const trigger=page.locator('#campaign-tab-'+tab);
   await trigger.click();
   check(await trigger.getAttribute('aria-selected')==='true',name+' '+tab+' selection failed');
   const d=await page.locator('.campaign-screen').evaluate(el=>({
    scroll:el.scrollWidth,width:el.clientWidth,
    panel:el.querySelector('.campaign-grid>.campaign-section:not([hidden])')
     ?.getBoundingClientRect().width
   }));
   check(d.scroll<=d.width+3,name+' '+tab+' horizontal overflow '+d.scroll+'/'+d.width);
   check((d.panel??0)>0,name+' '+tab+' panel hidden or zero width');
   if(mobile){
    const fit=await page.locator('.campaign-cx-screen .campaign-grid').evaluate(el=>({h:el.clientHeight,scroll:el.scrollHeight}));
    console.log(name+' primary '+tab+' fit',JSON.stringify(fit));
    if(tab==='personnel'&&fit.scroll>fit.h+3){
     // The single-page team/roster workspace may scroll on a short phone.
     // Verify real access to its end without losing the persistent tabs.
     const access=await page.locator('.campaign-cx-screen .campaign-grid').evaluate(el=>{
      const start=el.scrollTop,overflow=getComputedStyle(el).overflowY;
      el.scrollTop=el.scrollHeight;
      const reached=el.scrollTop+el.clientHeight>=el.scrollHeight-3;
      const nav=document.querySelector('.campaign-tabs').getBoundingClientRect();
      const tabsVisible=nav.top>=0&&nav.bottom<=innerHeight+1;
      el.scrollTop=start;
      return {overflow,reached,tabsVisible};
     });
     check(['auto','scroll'].includes(access.overflow)&&access.reached&&access.tabsVisible,
      name+' personnel workspace cannot scroll without losing navigation '+JSON.stringify(access));
    }else check(fit.scroll<=fit.h+3,name+' primary '+tab+' requires vertical scrolling '+fit.scroll+'/'+fit.h);
    const rect=await trigger.boundingBox();
    check(rect&&rect.height>=44,name+' '+tab+' tap target too short');
   }
   const pair=tab==='overview'?['.campaign-overview-priority','.campaign-overview-support']:
    tab==='personnel'?['.campaign-assignment','.campaign-personnel-roster-panel']:
    tab==='logistics'?['.campaign-logistics-supply-panel','.campaign-uxr-procurement']:null;
   if(pair){
    const a=await page.locator(pair[0]).boundingBox();
    const b=await page.locator(pair[1]).boundingBox();
    check(a&&b,name+' '+tab+' workspace missing');
    check(b.width>=90&&b.height>=40,name+' '+tab+' workspace inaccessible');
    check(mobile?b.y>=a.y+a.height-8:
     (b.x>=a.x+a.width-8||b.y>=a.y+a.height-8),
     name+' '+tab+' workspace ordering changed');
   }
   // C1–C4 progressive-disclosure regressions: information stays accessible
   // without forcing every roster and case detail into the initial scroll.
   if(tab==='overview'){
    check(await page.locator('.campaign-context-label').count()===1&&await page.locator('.campaign-context').count()===0,
     name+' campaign identity must be passive metadata');
    check(await page.locator('.campaign-funds .campaign-day').count()===1,
     name+' current day must remain visible');
    check(await page.locator('.campaign-context-label').isVisible(),name+' campaign identity missing');
   }
   if(tab==='personnel'){
    const row=page.locator('.campaign-person-expand').first();
    check(await row.count()===1,name+' missing operator disclosures');
    check(await row.locator('.campaign-skill-glance .campaign-skill-metric').count()===6,name+' all six operator skills not integrated');
    check(await page.locator('.campaign-assignment .campaign-uxr-slot-main[aria-pressed="true"]').count()===1,name+' selected operator not clearly identified');
    check(await row.locator('.campaign-person-profile').count()===0,name+' duplicate service dossier button remains');
    const visual=row.locator('.campaign-person-visual-detail');
    check(await visual.count()===1,name+' model and skills disclosure missing');
    await visual.locator(':scope > summary').click();
    if(supportsGL){
     await page.locator('.campaign-selected-model:visible img').waitFor({state:'visible',timeout:30000});
     const shot=await page.locator('.campaign-selected-model:visible img').evaluate(img=>({w:img.naturalWidth,h:img.naturalHeight,fit:getComputedStyle(img).objectFit}));
     check(shot.w===480&&shot.h===672&&shot.fit==='contain',name+' full body image is cropped or low resolution');
    }
    await visual.locator(':scope > summary').click();
    check(await row.getAttribute('open')!==null,name+' selected operator inspector starts closed');
    await row.locator(':scope > summary').click();
    check(await row.getAttribute('open')===null,name+' operator inspector did not close');
    await row.locator(':scope > summary').click();
    check(await row.getAttribute('open')!==null,name+' operator inspector did not reopen');
    check(await row.locator('.campaign-person-actions button').first().isVisible(),
     name+' operator loadout action inaccessible');
    const kit=row.locator('.campaign-quick-kit');
    check(await kit.isVisible(),name+' quick mission kit missing');
    const kitControls=kit.locator('button.fw-select-trigger');
    check(await kitControls.count()>=4,name+' common mission kit controls missing');
    for(const kind of ['weapon','secondary','armor','tool','medical kit']){
     const pick=kit.getByRole('button',{name:new RegExp('Change '+kind+' for ')});
     await pick.click();
     const menu=page.locator('.fw-select-menu[role="listbox"]');
     await menu.waitFor({state:'visible'});
     check(await menu.locator('[role="option"]').count()>0,name+' '+kind+' choices missing');
     await page.keyboard.press('Escape');
     check(await menu.count()===0,name+' quick choice did not close');
    }
    check(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))===initialDispatchSave,
     name+' inspecting quick gear mutated campaign');
    check(await row.locator('.campaign-person-actions button').first().textContent()==='EDIT IN OPERATOR STUDIO ›',name+' Studio editing destination unclear');
    // Leave the selected operator expanded for the actual visual witness.
    check(await kit.isVisible(),name+' mission kit should remain visible after closing model details');
   }
   if(tab==='contracts'){
    check(await page.locator('.verdigris-map,.campaign-graph-board').count()===0,
     name+' redundant case map or investigation browser still mounted');
    const cards=page.locator('.campaign-incident-card:visible');
    check(await cards.count()===initialCases.length,name+' incident comparisons missing');
    const checkCaseMetadata=async()=>{
     const failures=await cards.evaluateAll(items=>items.flatMap(card=>{
      const title=card.querySelector('.campaign-contract-identity strong')?.textContent??'unknown';
      const selectors=['.campaign-contract-head','.campaign-contract-address','.campaign-contract-environment','.campaign-contract-terms'];
      const elements=selectors.map(selector=>card.querySelector(selector));
      if(elements.some(el=>!el||!el.textContent.trim()))return [title+': missing card metadata'];
      const rects=elements.map(el=>el.getBoundingClientRect());
      const bounds=card.getBoundingClientRect();
      if(rects.some(r=>r.height<=0||r.width<=0||r.left<bounds.left-1||r.right>bounds.right+1))
       return [title+': metadata is clipped or outside card'];
      for(let i=1;i<rects.length;i++){
       if(rects[i].top<rects[i-1].bottom-1)return [title+': overlapping '+selectors[i-1]+' and '+selectors[i]];
      }
      return [];
     }));
     check(failures.length===0,name+' case metadata geometry: '+failures.join('; '));
    };
    await checkCaseMetadata();
    check(await page.locator('.campaign-uxr-case-index').count()===0,name+' duplicate case selector remains');
    const selectedTitle=await cards.nth(1).locator('.campaign-contract-identity strong').textContent();
    await cards.nth(1).locator('.campaign-contract-review').click();
    check(await page.locator('#campaign-preflight-title').textContent()===selectedTitle,name+' selected incident review mismatch');
    check(await page.locator('.campaign-preflight[role="dialog"]').count()===1,name+' selected case review missing');
    await page.getByRole('button',{name:'RETURN TO CONTRACTS',exact:true}).click();
    check(await cards.count()===initialCases.length,name+' incident choices missing after review');
    check(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))===initialDispatchSave,
     name+' browsing cases mutated the saved campaign');
    const caseInfo=page.locator('.campaign-contract-intelligence').first();
    check(await caseInfo.count()===1,name+' no case intelligence disclosure');
    check(await caseInfo.getAttribute('open')===null,name+' case starts expanded');
    await caseInfo.locator('summary').click();
    check(await caseInfo.getAttribute('open')!==null,name+' case intelligence did not expand');
    await checkCaseMetadata();
    check(await caseInfo.locator('dialog').count()===0,name+' case details opened a redundant dialog');
    await caseInfo.locator('.campaign-case-intel-actions').waitFor({state:'visible',timeout:5000});
    check(await caseInfo.locator('.campaign-intel-fact').count()===2,name+' inline intel certainty missing');
    check(await caseInfo.locator('.campaign-contract-reference,.campaign-contract-emphasis').count()===0,name+' technical or duplicate case metadata remains');
    check(await caseInfo.locator('.campaign-case-objective').count()===1,name+' concise case objective missing');
    await cards.nth(1).locator('.campaign-inline-intel > summary').click();
    await page.waitForFunction(()=>document.querySelectorAll('.campaign-inline-intel[open]').length===1);
    check(await caseInfo.getAttribute('open')===null,name+' multiple case details expanded');
    await cards.nth(1).locator('.campaign-inline-intel > summary').click();
    check(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'))===initialDispatchSave,
     name+' inline case browsing mutated the saved campaign');
   }
   if(tab==='logistics'){
    const expectedStock=await page.evaluate(async()=>{const {FIELD_ITEMS}=await import('/src/equipment-field-inventory.ts');return 4+['smoke','frag','door-charge','chem-light'].filter(id=>FIELD_ITEMS[id].usable).length;});
     check(await page.locator('.campaign-supply-asset').count()===expectedStock,name+' supply model targets missing');
    check(await page.locator('.campaign-uxr-stock-button').count()===expectedStock,
     name+' four selectable HQ resources missing');
    check(await page.locator('.campaign-supply-offer button').count()===expectedStock,
     name+' replenishment actions missing');
    const stockManagement=page.locator('details[data-campaign-detail="stock-management"]');
    if(await stockManagement.count()&&await stockManagement.getAttribute('open')===null)
     await stockManagement.locator(':scope > summary').click();
    check(await page.locator('.campaign-supply-offer:visible').count()===1,
     name+' exactly one selected purchase option should be visible');
    await page.locator('.campaign-uxr-procurement > summary').click();
    check(await page.locator('.campaign-procurement-choice').count()>0,name+' visual procurement choices missing');
    if(supportsGL){
     await page.locator('.campaign-procurement-model-image img').waitFor({state:'visible',timeout:30000});
     check(await page.locator('.campaign-procurement-model-image img').evaluate(img=>img.complete&&img.naturalWidth>0),name+' selected catalog weapon image missing');
    }
    const procurement=page.locator('.campaign-procurement-item').first();
    check(await procurement.count()===1,name+' procurement item missing');
    check(await procurement.locator('button').count()===1,
     name+' purchase action missing');
    const requirements=procurement.locator('.campaign-procurement-eligibility');
    check(await requirements.count()===1,name+' requirements disclosure missing');
    check(await requirements.getAttribute('open')===null,
     name+' requirements should start collapsed');
    await requirements.locator(':scope > summary').click();
    check(await requirements.getAttribute('open')!==null,
     name+' requirements did not expand');
    check(await requirements.locator('.campaign-procurement-status').isVisible(),
     name+' purchase authorization explanation inaccessible');
    await page.locator('.campaign-uxr-procurement dialog[open] .campaign-detail-back').click();
    const purchase=page.locator('.campaign-supply-offer:visible button:enabled').first();
    if(await purchase.count()){
     const before=await page.evaluate(()=>
      localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
     await purchase.click();
     c12SavedProcurement=await page.evaluate(()=>
      localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
     check(c12SavedProcurement!==before,
      name+' procurement action did not update its authoritative campaign save');
     check(await page.locator('#fieldworkActionToast').isVisible(),
      name+' saved procurement action had no visible acknowledgement');
     check(await page.locator('.campaign-context-label').isVisible()&&await page.locator('.campaign-context').count()===0,
      name+' passive campaign identity changed after purchase');
     check(await page.locator('.campaign-contract-intelligence').first().getAttribute('open')===null,
      name+' closed case information reopened after purchase');
     check(await page.locator('.campaign-uxr-procurement').getAttribute('open')===null,
      name+' closed procurement route reopened after purchase');
    }
    await page.locator('.campaign-uxr-procurement > summary').click();
    await page.locator('.campaign-uxr-procurement dialog[open]').waitFor({state:'visible',timeout:5000});
    await page.locator('.campaign-procurement-item').first().waitFor({state:'visible',timeout:5000});
    await page.locator('.campaign-uxr-procurement dialog[open] .campaign-detail-back').click();
   }
   if(tab==='chronicle'){
    const history=page.locator('.campaign-operation-record').first();
    if(await history.count()){
     check(await history.locator('.campaign-operation-outcome').isVisible(),
      name+' operation outcome invisible');
     const record=history.locator('.campaign-operation-detail');
     check(await record.count()===1,name+' operation disclosure missing');
     check(await record.getAttribute('open')===null,
      name+' operation details should start collapsed');
     await record.locator(':scope > summary').click();
     check(await record.getAttribute('open')!==null,
      name+' operation details failed to expand');
     check(await record.locator('.campaign-operation-participants').isVisible(),
      name+' participating operators missing');
     await record.locator(':scope > summary').click();
    }else{
     check(await page.locator('.campaign-chronicle').getByText(
      'First shift · no completed responses recorded yet.').isVisible(),
      name+' empty campaign history state missing');
     check(await page.locator('.campaign-investigation-route').count()===0,name+' first shift repeats open assignments as investigation history');
    }
    const milestones=page.locator('.campaign-career-timeline');
    if(await milestones.count()){
     check(await milestones.getAttribute('open')===null,
      name+' milestones should start collapsed');
     const archiveRoute=page.locator('.campaign-career-archive-route');
     await archiveRoute.locator(':scope > summary').click();
     await milestones.locator(':scope > summary').click();
     check(await milestones.locator('.campaign-career-event').count()>0,
      name+' milestone history inaccessible');
     await milestones.locator(':scope > summary').click();
     await archiveRoute.locator('dialog[open] .campaign-detail-back').click();
    }
   }
   await page.screenshot({path:out+'/'+name+'-'+tab+'.png',animations:'disabled'});
  }
  const last=page.locator('#campaign-tab-chronicle');
  await last.focus();
  await last.press('Home');
  const first=page.locator('#campaign-tab-overview');
  check(await first.getAttribute('aria-selected')==='true',name+' Home navigation failed');
  check(await first.evaluate(el=>el===document.activeElement),name+' Home focus failed');
  await first.press('End');
  check(await last.getAttribute('aria-selected')==='true',name+' End navigation failed');
  await last.press('ArrowRight');
  check(await first.getAttribute('aria-selected')==='true',name+' Arrow wrap failed');
  // C12: the real procurement action, not an injected test save, survives cold reload.
  if(c12SavedProcurement!==null){
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.campaign-landing-primary').waitFor({state:'visible'});
   const reloaded=await page.evaluate(async()=>{
    const {readCampaign}=await import('/src/campaign-state.ts');
    const raw=localStorage.getItem('fieldwork3d.dispatch-campaign.v1');
    return {raw,valid:!!readCampaign(raw)};
   });
   check(reloaded.raw===c12SavedProcurement&&reloaded.valid,
    name+' saved procurement did not survive an actual browser reload');
   await page.getByRole('button',{name:'Continue DISPATCH CAMPAIGN'}).click();
   await page.locator('#campaign-tab-overview').waitFor({timeout:30000});
  }
  // Explicit test fixture: obtain an eligible spare through the real procurement
  // authority so weapon issue cannot silently skip on an empty starting armory.
  const originalKitSave=await page.evaluate(async()=>{
   const domain=await import('/src/campaign-state.ts');
   const quotes=await import('/src/campaign-weapon-procurement.ts');
   const key='fieldwork3d.dispatch-campaign.v1';
   const raw=localStorage.getItem(key);
   const c=domain.readCampaign(raw);
   if(!c)throw Error('Missing quick-kit test save');
   const id=c.squadIds[0];
   let fixture=c;
   if(!quotes.catalogWeaponIssueOptions(c,id).some(w=>w.enabled)){
    for(const offer of quotes.catalogWeaponOfferings(c).filter(q=>q.canPurchase)){
     const next=domain.buyCatalogWeapon(c,offer.presetId);
     if(quotes.catalogWeaponIssueOptions(next,id).some(w=>w.enabled)){fixture=next;break;}
    }
   }
   if(!quotes.catalogWeaponIssueOptions(fixture,id).some(w=>w.enabled))
    throw Error('Could not prepare an eligible spare weapon for the quick-kit witness');
   localStorage.setItem(key,JSON.stringify(fixture));
   return raw;
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Continue DISPATCH CAMPAIGN'}).click();
  await page.locator('#campaign-tab-overview').waitFor({timeout:30000});
  // Exercise real quick-kit issues from the selected case, not Studio.
  await page.locator('#campaign-tab-contracts').click();
  await page.locator('.campaign-incident-card:visible .campaign-contract-review').first().click();
  const prepSheet=page.locator('.campaign-preflight[role="dialog"]');
  const prepTitle=await prepSheet.locator('#campaign-preflight-title').textContent();
  await prepSheet.locator('button.campaign-preflight-member').first().click();
  const quick=page.locator('.campaign-person:visible .campaign-quick-kit');
  const beforeWeapon=JSON.parse(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1')));
  const operatorId=await page.locator('.campaign-person:visible').getAttribute('data-operator-id');
  await quick.getByRole('button',{name:/Change weapon for /}).click();
  const menu=page.locator('.fw-select-menu');
  const spare=menu.locator('[role="option"]:not(:disabled):not(.is-selected):not([data-value^="purchase:"]):not([data-value="primary-none"])').first();
  check(await spare.count()===1,name+' eligible spare weapon not exposed in quick kit');
  await spare.click();
  await page.locator('.qe-picker-confirm').click();
  const afterWeapon=JSON.parse(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1')));
  const oldOperator=beforeWeapon.operators.find(o=>o.id===operatorId);
  const armedOperator=afterWeapon.operators.find(o=>o.id===operatorId);
  check(oldOperator.weaponSerialId!==armedOperator.weaponSerialId,name+' quick weapon issue failed');
  check(beforeWeapon.inventory.serializedWeapons.length===afterWeapon.inventory.serializedWeapons.length&&beforeWeapon.funds===afterWeapon.funds,name+' weapon exchange created stock or charged funds');
  check(JSON.stringify(oldOperator.wardrobe)===JSON.stringify(armedOperator.wardrobe),name+' weapon exchange changed appearance');
  check(await page.locator('.campaign-person:visible').getAttribute('data-operator-id')===operatorId,name+' weapon exchange lost selected operator');
  // Exact quantity controls commit through the same saved campaign path.
  await quick.getByRole('button',{name:/Edit primary ammo for /}).click();
  const supplies=quick.getByRole('dialog',{name:'Carried supplies',exact:true});
  await supplies.waitFor({state:'visible'});
  const exact=supplies.getByRole('spinbutton',{name:/Primary rounds for /});
  check(await exact.isVisible(),name+' exact ammunition control missing');
  const initialRounds=armedOperator.magazine+armedOperator.reserve;
  const desired=initialRounds>0?initialRounds-1:1;
  await exact.fill(String(desired));
  const apply=supplies.getByRole('button',{name:/Apply primary rounds for /});
  if(await apply.isEnabled()){
   await apply.click();
   const afterExact=JSON.parse(await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1')));
   const issued=afterExact.operators.find(o=>o.id===operatorId);
   check(issued.magazine+issued.reserve===desired,name+' exact issue did not persist');
   check(afterExact.supplies.ammo+desired===afterWeapon.supplies.ammo+initialRounds,name+' exact issue did not conserve HQ rounds');
   await supplies.waitFor({state:'visible'});
   check(await quick.locator('[data-campaign-detail^="kit-quantities:"]').getAttribute('open')!==null,name+' quantity panel lost context');
  }
  await supplies.getByRole('button',{name:'BACK',exact:true}).click();
  await supplies.waitFor({state:'hidden'});
  const beforeQuick=await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
  let changedSlot=null;
  for(const [kind,slot] of [['armor','armor'],['tool','utility']]){
   await quick.getByRole('button',{name:new RegExp('Change '+kind+' for ')}).click();
   const menu=page.locator('.fw-select-menu[role="listbox"]');
   const alternative=menu.locator('[role="option"]:not(:disabled):not(.is-selected)').first();
   if(await alternative.count()){
    await alternative.click();await page.locator('.qe-picker-confirm').click();changedSlot=slot;break;
   }
   await page.keyboard.press('Escape');
  }
  if(changedSlot){
   const afterQuick=await page.evaluate(()=>localStorage.getItem('fieldwork3d.dispatch-campaign.v1'));
   const prior=JSON.parse(beforeQuick).operators.find(o=>o.id===operatorId);
   const next=JSON.parse(afterQuick).operators.find(o=>o.id===operatorId);
   check(prior.loadout.slots[changedSlot]!==next.loadout.slots[changedSlot],name+' quick issue did not change saved equipment');
   check(JSON.stringify(prior.wardrobe)===JSON.stringify(next.wardrobe),name+' quick issue changed appearance');
   check(await page.locator('#campaign-tab-personnel[aria-selected="true"]').count()===1,name+' quick issue left Team');
   check(await page.locator('.campaign-person:visible').getAttribute('data-operator-id')===operatorId,name+' quick issue lost selected operator');
  }
  await page.locator('#campaign-panel-personnel .campaign-preparation-return button').click();
  check(await prepSheet.locator('#campaign-preflight-title').textContent()===prepTitle,name+' quick issue lost pending assignment');
  await prepSheet.getByRole('button',{name:'RETURN TO CONTRACTS',exact:true}).click();
  console.log(name+' verified serialized quick weapon exchange'+(changedSlot?' and '+changedSlot+' issue':' (no eligible armor/tool alternative)')+'; preserved assignment');
  // Keep the separate established-career fixture independent of this spare purchase.
  await page.evaluate(raw=>localStorage.setItem('fieldwork3d.dispatch-campaign.v1',raw),originalKitSave);
  const established=await assessEstablishedCareer(page,name,mobile);
  await assessActiveDeployment(page,name,established);
  check(!errors.length,name+' runtime errors: '+errors.join('; '));
  console.log(name+' passed: main menu, five Operations panels, responsive layout, navigation');
 }finally{await context.close();}
}
// Use the actual Operations slot, not the legacy Dispatch fixture above.
async function assessOperationsTeam(browser){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  const page=await context.newPage();
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  const fixture=await page.evaluate(async()=>{
   const {newOperationsCampaign,hireRecruit}=await import('/src/campaign-state.ts');
   const {commitCampaignToSlot}=await import('/src/campaign-save-slots.ts');
   const before=newOperationsCampaign(503,'western');
   const recruited=hireRecruit(before);
   const reserve=recruited.operators.find(o=>!before.operators.some(p=>p.id===o.id));
   if(!reserve)throw Error('Operations Team fixture could not hire a reserve');
   const injured=recruited.squadIds[0],medical=Math.max(recruited.supplies.medical,1);
   const saved={...recruited,supplies:{...recruited.supplies,medical},
    operators:recruited.operators.map(o=>o.id===injured?{...o,injuries:1,recoveryDays:2}:o)};
   if(!commitCampaignToSlot(saved,'operations'))throw Error('Operations Team fixture failed save validation');
   return {injured,reserve:reserve.id,medical,funds:saved.funds};
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Continue OPERATIONS CAMPAIGN',exact:true}).click();
  await page.locator('#campaign-tab-personnel').click();
  const team=page.locator('#campaign-panel-personnel.cxr-touch-team');
  await team.waitFor({state:'visible'});
  check(await team.getByRole('button',{name:'Stand down · advance one day'}).isEnabled(),'Operations stand-down missing');
  check(await team.locator('.cxr-touch-recruit summary').isVisible(),'Operations recruitment missing');
  const assigned=team.locator('.cxr-team-deployment .cxr-touch-tile[data-operator-id="'+fixture.injured+'"] .campaign-uxr-slot-main');
  check(await assigned.getAttribute('data-readiness')==='restricted','Operations two-day injury must retain restricted-duty status');
  await team.locator('.cxr-touch-reserves .cxr-touch-tile[data-operator-id="'+fixture.reserve+'"] .campaign-uxr-slot-main').click();
  await assigned.click();
  const replacement=team.locator('.cxr-team-deployment .cxr-touch-tile[data-operator-id="'+fixture.reserve+'"]');
  await replacement.waitFor({state:'visible'});
  await team.locator('.cxr-touch-reserves .cxr-touch-tile[data-operator-id="'+fixture.injured+'"] .campaign-uxr-slot-main').click();
  await team.locator('.cxr-touch-controls').getByRole('button',{name:'Profile',exact:true}).click();
  await team.getByRole('button',{name:/^Treat /}).click();
  const after=await page.evaluate(async({injured})=>{
   const {loadCampaignSlot}=await import('/src/campaign-save-slots.ts');
   const saved=loadCampaignSlot('operations');
   return {first:saved?.squadIds[0],funds:saved?.funds,medical:saved?.supplies.medical,
    recovery:saved?.operators.find(o=>o.id===injured)?.recoveryDays};
  },fixture);
  check(after.first===fixture.reserve,'Operations portrait swap did not persist');
  check(after.medical===fixture.medical-1&&after.funds===fixture.funds&&after.recovery===0,
   'Operations treatment must spend a kit, not Dispatch credits');
  await page.screenshot({path:out+'/operations-shared-team-phone.png',animations:'disabled'});
 }finally{await context.close();}
}

try{
 let ready=false;
 for(let i=0;i<90;i++){
  try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 check(ready,'Vite server unavailable');
 const browser=await chromium.launch({headless:true});
 try{
  await assess(browser,{name:'desktop',width:1440,height:900,mobile:false});
  await assess(browser,{name:'phone',width:390,height:844,mobile:true});
  await assess(browser,{name:'large-phone',width:430,height:932,mobile:true});
  await assessOperationsTeam(browser);
 }finally{await browser.close();}
}finally{server.kill('SIGTERM');}
