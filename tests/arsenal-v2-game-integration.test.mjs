import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('Campaign and Quick Play reach the shared Workbench through opt-in Studio or the A6 fallback',()=>{
 const main=src('src/breach-main.ts'),
  bridge=src('src/breach-equipment-editor-bridge.ts'),
  operations=src('src/breach-operations-board-controller.ts'),
  ui=src('src/campaign-ui.ts');
 // The A6 entrypoint only composes a shared permission/persistence owner.
 assert.match(main,/createBreachEquipmentEditorBridge\(/);
 assert.match(main,/openQuickArsenal=equipmentEditor\.openQuickArsenal/);
 assert.match(main,/openCampaignArsenal=equipmentEditor\.openCampaignArsenal/);
 assert.match(bridge,/async function openCampaignArsenal\(/);
 assert.match(bridge,/async function openQuickArsenal\(/);
 assert.match(bridge,/import\('\.\/arsenal\/workbench-screen\.ts'\)/);
 assert.match(bridge,/commitCampaignArsenalEdit/);
 assert.match(bridge,/applyQuickPlayArsenalEdit/);
 assert.match(ui,/OPEN ARSENAL/);
 assert.match(operations,/OPEN ARSENAL · FULL WORKBENCH/);
 // The new Studio is opt-in; both game routes must retain their mode-specific
 // A6 fallback on disabled/ineligible entry and on asynchronous mount failure.
 assert.match(main,/openArsenal:id=>\{if\(!studioBridge\.tryOpenUnified\(id,'campaign',\{workspace:'arsenal',slot:'primary',returnCategory:'primary'\},\(\)=>\{void openCampaignArsenal\(id\);\}\)\)void openCampaignArsenal\(id\);\}/);
 assert.match(main,/openArsenal:id=>\{if\(!studioBridge\.tryOpenUnified\(id,'quick',\{workspace:'arsenal',slot:'primary',returnCategory:'primary'\},\(\)=>\{void openQuickArsenal\(id\);\}\)\)void openQuickArsenal\(id\);\}/);
 const studio=src('src/operator-studio-bridge.ts');
 const host=src('src/studio/contextual-host.ts');
 assert.match(studio,/if\(!unifiedEnabled\(\)\)return false/);
 assert.match(studio,/if\(current\(\)\)fallback\(\)/);
 assert.match(studio,/mountContextualStudio\(container,config,mode,selected,cleanup,entry\)/);
 assert.match(host,/primary:openArsenalWorkbench/);
});

test('Both Workbench entrypoints preserve authorization, rollback, and legacy fallback',()=>{
 const main=src('src/breach-main.ts');
 const bridge=src('src/breach-equipment-editor-bridge.ts');
 assert.match(main,/createBreachEquipmentEditorBridge\(/);
 assert.match(bridge,/config\.getCampaign\(\)\?\.activeContractId/);
 assert.match(bridge,/current\.activeContractId\|\|!member/);
 assert.match(bridge,/config\.getSession\(\)\.phase!=='planning'/);
 assert.match(bridge,/config\.isReplaying\(\)/);
 assert.match(bridge,/config\.getMode\(\)!=='quick'/);
 assert.match(bridge,/if\(!config\.saveCampaign\(\)\)/);
 assert.match(bridge,/config\.setCampaign\(before\)/);
 assert.match(bridge,/EXISTING ARMORY STILL WORKS/);
 assert.match(bridge,/EXISTING LOADOUT EDITOR STILL WORKS/);
});
