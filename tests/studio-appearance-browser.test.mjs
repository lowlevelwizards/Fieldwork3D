import test from 'node:test';
import assert from 'node:assert/strict';
import {browseStudioPrintChoices,isStudioPrint} from '../src/studio/appearance-browser.ts';
const choice=(id,camo)=>({id,camo,label:id,selected:false,change:w=>w});
const options=[choice('camo:m81-woodland','m81-woodland'),choice('camo:three-color-desert','three-color-desert'),choice('match','m81-woodland'),choice('reroll',undefined),choice('auto',undefined)];
test('browser filters only compatible print cards and never utility actions',()=>{
 assert.equal(isStudioPrint(options[2]),false);
 assert.deepEqual(browseStudioPrintChoices(options,{state:{search:'dcu'},prefs:{favorites:[],recents:[]}}).map(c=>c.id),['camo:three-color-desert']);
 assert.deepEqual(browseStudioPrintChoices(options,{state:{favoritesOnly:true},prefs:{favorites:['m81-woodland','multicam'],recents:[]}}).map(c=>c.id),['camo:m81-woodland']);
 assert.deepEqual(browseStudioPrintChoices(options,{state:{search:'unknown'},prefs:{favorites:[],recents:[]}}),[]);
});
test('existing smart order prioritizes equipped, favorite and recent choices',()=>{
 const result=browseStudioPrintChoices(options,{active:'three-color-desert',prefs:{favorites:['m81-woodland'],recents:[]}});
 assert.deepEqual(result.map(c=>c.camo),['three-color-desert','m81-woodland']);
});
