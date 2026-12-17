import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const loader=read('src/breach-quickplay-controller.ts');
const campaign=read('src/breach-campaign-flow.ts');
const host=read('src/breach-main.ts');
const html=read('index.html');

test('Campaign shares Quick Play progress UI and the tactical startup pause',()=>{
 assert.equal(html.match(/<progress id="quickPlayBar"/g)?.length,1);
 assert.match(loader,/showStartup\('quick',chosenIncident/);
 assert.match(loader,/showStartup\('campaign',start.title,false\)/);
 assert.match(host,/loadCampaignMission:quickPlayController.loadCampaign/);
 assert.match(host,/missionLoading:\(\)=>quickPlayController.busy/);
 assert.match(campaign,/resumeContract:\(\)=>deployCampaignContract\(\)/);
 assert.match(campaign,/if\(!career\?\.activeContractId\|\|config\.missionLoading\(\)\)return/);
});

test('Campaign paints before costly preparation, then renders before exposing its briefing',()=>{
 const launch=loader.slice(loader.indexOf('async function loadCampaign('),loader.indexOf('function restoreFavorite('));
 assert.match(launch,/showStartup\('campaign'[\s\S]*?await allowQuickPlayPaint\(\);\s*if\(!start.prepare\(\)\)return/);
 assert.match(launch,/start.prepare\(\)[\s\S]*?await allowQuickPlayPaint\(\);\s*try\{stage\?\.applySite/);
 assert.match(launch,/config.renderFirstFrame\(\);[\s\S]*?quickPlayCheckpoint\(100,[\s\S]*?start.enter\(\);/);
 assert.match(launch,/quickPlayPanel.hidden=true;\s*start.onError\(error\);/);
 assert.match(launch,/finally\{\s*finishQuickPlayClock\(\);\s*quickPlayPanel.hidden=true;\s*quickPlayBusy=false/);
 assert.match(campaign,/enter:\(\)=>\{\s*campaignScreen.hide\(\);\s*preGoPrep.setAvailable\(true\);\s*config.showBriefing\(\);/);
 assert.match(host,/resetContract:job=>reset\(0,job.seed,job.kind,undefined,job.risk,\s*true,/);
});
