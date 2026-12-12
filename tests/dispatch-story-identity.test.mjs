import test from 'node:test';
import assert from 'node:assert/strict';
import {DISPATCH_D8_INCIDENT_IDS,dispatchIncidentDefinition} from '../src/dispatch-case-contract.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {composeDispatchStory,dispatchSetting} from '../src/briefing/dispatch-story-catalog.ts';
import {deriveDispatchNarrative,retainDispatchNarrative,validDispatchNarrative} from '../src/briefing/dispatch-narrative.ts';
import {readCampaign,acceptContract} from '../src/campaign-state.ts';
import {auditDispatchNarratives} from '../src/briefing/dispatch-narrative-audit.ts';
import {summarizeCareerCase} from '../src/ui/campaign/cases-summary.ts';

test('D: every compatible incident/building pair yields grounded prose with no unfilled tokens',()=>{
 const base=newDispatchPilotCampaign(811).contracts[0];
 const titles=new Set(),leads=new Set();
 for(const id of DISPATCH_D8_INCIDENT_IDS){
  const def=dispatchIncidentDefinition(id);
  for(const building of def.buildings){
   for(let seed=1;seed<=20;seed++){
    const k={...base,id:'d-'+id+'-'+building+'-'+seed,seed,kind:def.missions[0],narrative:undefined,
     dispatchCase:{version:1,incidentId:id,archetype:building}};
    const story=composeDispatchStory(k);
    assert.ok(story);assert.deepEqual(story,composeDispatchStory(k));
    assert.ok(story.lead.includes(k.region));assert.ok(story.lead.includes(dispatchSetting(building).place));
    assert.doesNotMatch(story.title+' '+story.lead+' '+story.context,/\{[^}]+\}|\ba (?:office|apartment)\b|\ban utility\b/);
    const alternative=composeDispatchStory(k,[story.title]);
    assert.notEqual(alternative.title,story.title);
    const retained=retainDispatchNarrative(k);
    assert.ok(validDispatchNarrative(retained.narrative,retained));
    assert.equal(retained.narrative.title,story.title);
    titles.add(story.title);leads.add(story.lead);
   }
  }
 }
 assert.ok(titles.size>80);assert.ok(leads.size>150);
 console.log('D authored matrix',JSON.stringify({titles:titles.size,leads:leads.size}));
});

test('D: persisted V1 remains stable, new V2 identity survives reload, case hook matches',()=>{
 const c=newDispatchPilotCampaign(1851),k=c.contracts[0];
 assert.equal(k.narrative.version,2);
 const old=deriveDispatchNarrative(k,1);
 const legacy={...c,contracts:c.contracts.map(x=>x.id===k.id?{...x,narrative:old}:x)};
 const loaded=readCampaign(JSON.stringify(legacy));
 assert.ok(loaded);
 assert.deepEqual(loaded.contracts[0].narrative,old);
 const active=acceptContract(c,k.id);
 assert.deepEqual(active.contracts.find(x=>x.id===k.id).narrative,k.narrative);
 const restored=readCampaign(JSON.stringify(active));
 assert.ok(restored);
 assert.deepEqual(restored.contracts.find(x=>x.id===k.id).narrative,k.narrative);
 const p=summarizeCareerCase(c,k);
 assert.equal(p.title,k.narrative.title);assert.equal(p.lead,k.narrative.lead);assert.equal(p.location,k.region);
});

test('D: offer-only census improves on C baseline without changing case policies',()=>{
 const audit=auditDispatchNarratives(10000);
 assert.deepEqual(audit.issues,[]);
 assert.ok(audit.uniqueTitles>19);
 assert.ok(audit.uniqueLeads>57);
 assert.ok(audit.repeatedAdjacent<1460);
 assert.ok(audit.bands[0].timing.planned>0&&audit.bands[0].timing.urgent>0);
 console.log('D policy census',JSON.stringify(audit));
});
