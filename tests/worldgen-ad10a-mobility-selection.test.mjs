import test from 'node:test';
import assert from 'node:assert/strict';
import {preferNavigableCandidate,preferCompleteCandidate,measureSiteCompleteness} from '../src/worldgen/site-completeness.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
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

test('architecture opt-out preserves the established grammar independently of property pilot switches',()=>{
 for(const [seed,scale] of [[113,'medium'],[27,'small'],[11,'medium']]){
  const options={architecturalDiversity:false,vehiclePlacement:false,detachedStructures:true,connectedAnnexes:true,chamferPilot:true};
  const site=generateSite(seed,scale,undefined,{},options);
  assert.ok(!site.rooms.some(r=>r.structureId||r.polygon));
  assert.ok(!/circulation |compound alcove|staggered partitions|AD5 compact/.test(site.planFamily??''));
  assert.deepEqual(generateSite(seed,scale,undefined,{},options),site);
 }
});
test('ordinary grammar is a real distinct physical candidate for the retail regression',()=>{
 const before=compileArchitecturalSite('retail',113,'medium','',undefined,false,true);
 const control=compileArchitecturalSite('retail',113,'medium','',undefined,false,false);
 assert.notDeepEqual(before.rooms,control.rooms);
 assert.ok(before.doors.some(d=>d.id==='FRONT'));
 assert.ok(control.doors.some(d=>d.id==='FRONT'));
 const actual=generateSite(113,'medium');
 const a=auditTacticalMobility(actual);
 assert.equal(a.blockedFlow+a.blockedApproaches,0,'retail 113 must retain confirmed clear flow');
 console.log('AD10a fallback selection',JSON.stringify({family:actual.planFamily,blockedFlow:a.blockedFlow,blockedApproaches:a.blockedApproaches}));
});

test('garage 115 retains ordinary alternate comparison before emergency fallback',()=>{
 const attempts=[];
 const site=generateSite(115,'medium',(phase,n)=>{if(phase==='layout')attempts.push(n);});
 const a=auditTacticalMobility(site);
 console.log('AD10a garage 115',JSON.stringify({family:site.planFamily,attempts,blockedFlow:a.blockedFlow,blockedApproaches:a.blockedApproaches,issues:a.issues}));
 assert.ok(attempts.length<=6);
 assert.equal(a.blockedFlow+a.blockedApproaches,0,'garage 115 must not add blocked routes');
});
