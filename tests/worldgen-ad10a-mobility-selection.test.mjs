import test from 'node:test';
import assert from 'node:assert/strict';
import {preferNavigableCandidate,preferCompleteCandidate,measureSiteCompleteness} from '../src/worldgen/site-completeness.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditTacticalMobility} from '../src/worldgen/tactical-mobility-audit.ts';
test('new architecture candidate selection cannot exchange a clear passage for a better soft furnishing score',()=>{
 const clear={score:12,hardMobilityIssues:0},blocked={score:8,hardMobilityIssues:1};
 assert.equal(preferCompleteCandidate(blocked,clear),true);
 assert.equal(preferNavigableCandidate(blocked,clear),false);
 assert.equal(preferNavigableCandidate(clear,blocked),true);
 assert.equal(preferNavigableCandidate({score:9,hardMobilityIssues:0},clear),true);
});
test('retail 113 tracks the pre-frontage and final flow audit independently',()=>{
 const options={archetype:'retail',streetInfrastructure:false,vehiclePlacement:false};
 const site=generateSite(113,'medium',undefined,{},options);
 const final=generateSite(113,'medium',undefined,{}, {...options,streetInfrastructure:true});
 assert.deepEqual(final.rooms,site.rooms);
 assert.deepEqual(final.doors,site.doors);
 const a=auditTacticalMobility(site),b=auditTacticalMobility(final);
 for(const [label,s,m] of [['core',site,a],['frontage',final,b]]){
  const hard=m.blockedApproaches+m.blockedFlow+m.pinchedThresholds;
  assert.equal(measureSiteCompleteness(s,m).hardMobilityIssues,hard);
  console.log('AD10a retail flow',label,JSON.stringify({family:s.planFamily,hard,issues:m.issues.filter(i=>['blocked-flow','blocked-approach','pinched-threshold'].includes(i.kind))}));
 }
 assert.ok(b.blockedFlow+b.blockedApproaches<=a.blockedFlow+a.blockedApproaches,'frontage must not add blocked flow');
});
