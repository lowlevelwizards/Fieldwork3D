import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('live Studio defaults on with explicit opt-out and checks current mode, slot and epoch',()=>{
 const bridge=src('src/operator-studio-bridge.ts'),main=src('src/breach-main.ts');
 assert.match(bridge,/get\('unifiedStudio'\)!=='0'/);
 const gate=search=>new URLSearchParams(search).get('unifiedStudio')!=='0';
 assert.equal(gate(''),true);
 assert.equal(gate('?unifiedStudio=1'),true);
 assert.equal(gate('?unifiedStudio=0'),false);
 assert.match(bridge,/if\(!unifiedEnabled\(\)\)return false/);
 assert.match(bridge,/if\(epoch!==unifiedEpoch\)return/);
 assert.match(bridge,/config\.getCampaignSlot\?\.\(\)===openingSlot/);
 assert.match(main,/getCampaignSlot:\(\)=>String\(campaignSlot\)/);
 assert.match(bridge,/if\(!eligible\(\)\)return false/);
 assert.match(main,/tryOpenUnified\(id,'quick',\{workspace:'arsenal'/);
 assert.match(main,/tryOpenUnified\(id,'campaign',\{workspace:'arsenal'/);
});
test('contextual host explicitly commits detached mode state and does not grant campaign secondary issuance',()=>{
 const host=src('src/studio/contextual-host.ts');
 assert.match(host,/createStudioModeTransaction<StudioModeState>/);
 assert.match(host,/const result=tx\.commit\(\)/);
 assert.match(host,/secondary:mode==='quick'\?/);
 assert.match(host,/applyStudioCampaignKit\(s\.campaign,id,p\)/);
 assert.match(host,/config\.getCampaignSlot\?\.\(\)===slot/);
 assert.match(host,/validateHistoricalLoadoutProposal\(selection\.proposal,m\.loadout\)/);
});
