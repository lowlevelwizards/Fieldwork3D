/** SD0 offline corpus. Default production generation options, explicit kind. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {withTemporarySiteGeometry,passable,route} from '../src/breach-core.ts';
import {straightWorkApproach} from '../src/worldgen/operational-route-audit.ts';
import {inspectScopedJourneys} from '../src/worldgen/scoped-human-journeys.ts';
import {walkingNetwork} from '../src/worldgen/circulation-network.ts';
import {inspectCirculationTopology,inspectWalkingPassages} from '../src/worldgen/circulation-quality.ts';
import {inspectSpecializedInstallations} from '../src/worldgen/specialized-installations.ts';
import {wholeZonePlan,inspectWholeZoneFurnishing} from '../src/worldgen/whole-zone-furnishing.ts';
import {inspectIndustrialArchitecture} from '../src/worldgen/industrial-architecture-audit.ts';
import {inspectPublicArchitecture} from '../src/worldgen/public-architecture-audit.ts';
import {inspectResidential} from '../src/worldgen/residential-audit.ts';
import {describeBoundaries} from '../src/worldgen/architectural-boundaries.ts';
import {inspectCounterInterfaces} from '../src/worldgen/service-counter-boundaries.ts';
import {inspectSiteProgram} from '../src/worldgen/functional-program.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {roomBoundary} from '../src/worldgen/room-footprint.ts';
import {corpusCases,fingerprint,spatialMetrics,summarizeTimes} from './sd0-spatial-metrics.mjs';
const scales=['small','medium','large'];
const colors=['#d8e9dc','#f3e4c9','#d8e3f2','#e7dbea','#e7e4d8'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const points=r=>roomBoundary(r).map(p=>p.x+','+p.y).join(' ');
const line=(d,color,width)=>'<line x1="'+d.a.x+'" y1="'+d.a.y+'" x2="'+d.b.x+'" y2="'+d.b.y+'" stroke="'+color+'" stroke-width="'+width+'"/>';
export function schematic(site){
 const vertices=site.rooms.flatMap(r=>roomBoundary(r));
 const minX=Math.min(...vertices.map(p=>p.x))-15,minY=Math.min(...vertices.map(p=>p.y))-28;
 const maxX=Math.max(...vertices.map(p=>p.x))+15,maxY=Math.max(...vertices.map(p=>p.y))+15;
 const roles=[...new Set(site.rooms.map(r=>r.purpose))].sort();
 const roomShapes=site.rooms.map(r=>'<polygon points="'+points(r)+'" fill="'+colors[roles.indexOf(r.purpose)%colors.length]+'" stroke="#a2a2a2" stroke-width=".7"/>').join('');
 const fixtures=site.cover.filter(o=>o.fixture&&site.rooms.some(r=>o.x>=r.x&&o.x<=r.x+r.w&&o.y>=r.y&&o.y<=r.y+r.h)).map(o=>'<rect x="'+(o.x-o.w/2)+'" y="'+(o.y-o.h/2)+'" width="'+o.w+'" height="'+o.h+'" fill="#85776b" fill-opacity=".7"><title>'+esc(o.fixture)+'</title></rect>').join('');
 const labels=site.rooms.map(r=>'<text x="'+(r.x+r.w/2)+'" y="'+(r.y+r.h/2)+'" font-size="10" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="2" fill="#263139">'+esc(r.id+' '+r.purpose)+'</text>').join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[minX,minY,maxX-minX,maxY-minY].join(' ')+'"><rect x="'+minX+'" y="'+minY+'" width="'+(maxX-minX)+'" height="'+(maxY-minY)+'" fill="#fff"/><text x="'+(minX+5)+'" y="'+(minY+13)+'" font-size="10" fill="#222">'+esc(site.archetype+' / '+site.scale+' / seed '+site.seed)+'</text>'+roomShapes+fixtures+site.walls.map(d=>line(d,'#242d33',3)).join('')+site.doors.map(d=>line(d,'#ba6438',2)).join('')+(site.openings??[]).map(d=>line(d,'#438b86',2)).join('')+labels+'</svg>';
}
const write=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n');
function parse(args){
 const options={samples:3,out:'artifacts/sd0',kinds:ARCHITECTURAL_FAMILIES,scales,policy:'default'};
 for(let i=0;i<args.length;i+=2){
  const flag=args[i],value=args[i+1];if(!value)throw Error('missing value for '+flag);
  if(flag==='--samples')options.samples=Number(value);
  else if(flag==='--out')options.out=value;
  else if(flag==='--kind'&&ARCHITECTURAL_FAMILIES.includes(value))options.kinds=[value];
  else if(flag==='--scale'&&scales.includes(value))options.scales=[value];
  else if(flag==='--policy'&&['default','sd8','sd7','sd6','sd5','sd4','sd3','sd2','sd1','legacy'].includes(value))options.policy=value;
  else throw Error('unknown option '+flag+' '+value);
 }
 return options;
}
export function runCorpus(options){
 const {samples,out,kinds,scales,policy='default'}=options;
 const control=policy==='sd8'?{specializedInstallations:false}:policy==='sd7'?{wholeZoneFurnishing:false}:policy==='sd6'?{industrialDesign:false}:policy==='sd5'?{publicDesign:false,industrialDesign:false}:policy==='sd4'?{residentialDesign:false,publicDesign:false,industrialDesign:false}:policy==='sd3'?{circulationDesign:false}:policy==='sd2'?{architecturalTransitions:false}:policy==='sd1'?{functionalProgram:false}:policy==='legacy'?{spatialDesign:false}:{};
 const cases=corpusCases(kinds,scales,samples);
 mkdirSync(join(out,'witnesses'),{recursive:true});
 const results=[],worst=new Map(),generation=[],inspection=[];
 const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const witness=(id,site)=>{
  write(join(out,'witnesses',id+'.json'),site);
  writeFileSync(join(out,'witnesses',id+'.svg'),schematic(site));
 };
 for(const c of cases){
  const id=c.kind+'-'+c.scale+'-'+c.seed,stratum=c.kind+'-'+c.scale;
  let site,started=performance.now(),generationMs;
  try{
   site=generateSite(c.seed,c.scale,undefined,{}, {archetype:c.kind,...control});
   generationMs=performance.now()-started;generation.push(generationMs);
  }catch(error){
   results.push({...c,id,status:'generation-error',generationMs:performance.now()-started,error:String(error?.stack??error)});continue;
  }
  started=performance.now();
  let row;
  try{
   const metrics=spatialMetrics(site),audit=auditSite(site);
   const programIssues=audit.functionalProgramIssues??inspectSiteProgram(site);
   const boundaries=audit.architecturalBoundaries??describeBoundaries(site);
   const counters=audit.counterInterfaces??inspectCounterInterfaces(site);
   const scopedJourneys=audit.scopedJourneys??withTemporarySiteGeometry(site,()=>inspectScopedJourneys(site,passable,(a,b)=>straightWorkApproach(a,b,passable)?[b]:route(a,b)));
   const circulationTopology=audit.circulationTopology??inspectCirculationTopology(walkingNetwork(site));
   const walkingPassages=audit.walkingPassages??inspectWalkingPassages(site);
   const gateCount=site.doors.filter(d=>d.id==='PROPERTY-GATE').length;
   const residentialQuality=audit.residentialQuality??inspectResidential(site);
   const publicQuality=audit.publicQuality??inspectPublicArchitecture(site);
   const industrialQuality=audit.industrialQuality??inspectIndustrialArchitecture(site);
   const wholeZoneQuality=audit.wholeZoneQuality??inspectWholeZoneFurnishing(site);
   const installationQuality=audit.installationQuality??inspectSpecializedInstallations(site,wholeZonePlan(site));
   const boundaryCounts={};
   for(const b of boundaries)for(const piece of b.pieces)boundaryCounts[piece.kind]=(boundaryCounts[piece.kind]??0)+1;
   const auditMs=performance.now()-started;inspection.push(auditMs);
   row={...c,id,status:'ok',fingerprint:fingerprint(site),family:site.planFamily??null,
    generationMs,auditMs,metrics,audit,programIssues,boundaryCounts,scopedJourneys,circulationTopology,walkingPassages,gateCount,residentialQuality,publicQuality,publicPolicy:site.publicDesign===1,industrialQuality,industrialPolicy:site.industrialDesign===1,wholeZoneQuality,wholeZonePolicy:site.wholeZoneFurnishing===1,installationQuality,installationPolicy:site.specializedInstallations===1,
    alignedCounters:counters.filter(c=>c.customerClear&&c.staffClear).length};
   const severity=audit.errors.length*1000+metrics.observations.length*10+
    audit.missingWorkflowLinks.length*10+audit.humanJourneys.issues.length*5+
    (100-audit.compositeQuality.score);
   if(!worst.has(stratum)||severity>worst.get(stratum).severity)worst.set(stratum,{severity,id,site});
  }catch(error){
   row={...c,id,status:'audit-error',generationMs,auditMs:performance.now()-started,error:String(error?.stack??error)};
  }
  results.push(row);
  if(c.seed<3||row.status!=='ok')witness(id,site);
 }
 for(const [key,value] of worst)witness(key+'-worst-'+value.id,value.site);
 const groups=kinds.flatMap(kind=>scales.map(scale=>{
  const rows=results.filter(r=>r.kind===kind&&r.scale===scale),ok=rows.filter(r=>r.status==='ok');
  return {kind,scale,attempted:rows.length,completed:ok.length,
   generationErrors:rows.filter(r=>r.status==='generation-error').length,auditErrors:rows.filter(r=>r.status==='audit-error').length,
   gameplayErrorMaps:ok.filter(r=>r.audit.errors.length).length,
   fragmentedKitchenMaps:ok.filter(r=>r.metrics.observations.some(o=>o.code==='fragmented-role'&&o.role==='kitchen')).length,
   fragmentedRoleMaps:ok.filter(r=>r.metrics.observations.some(o=>o.code==='fragmented-role')).length,
   duplicateKitchenFixtureMaps:ok.filter(r=>r.metrics.observations.some(o=>o.code==='duplicate-kitchen-fixtures')).length,
   missingWorkflowMaps:ok.filter(r=>r.audit.missingWorkflowLinks.length).length,
   incompleteZoneMaps:ok.filter(r=>r.audit.incompleteZones.length).length,
   legacyIncompleteZoneMaps:ok.filter(r=>(r.audit.legacyIncompleteZones??r.audit.incompleteZones).length).length,
   legacyMissingWorkflowMaps:ok.filter(r=>(r.audit.legacyMissingWorkflowLinks??r.audit.missingWorkflowLinks).length).length,
   mixedUseSpaceMaps:ok.filter(r=>r.audit.spatialDesign?.spaces.some(s=>new Set(r.audit.spatialDesign.zones.filter(z=>z.spaceId===s.id).map(z=>z.role)).size>1)).length,
   programIssueMaps:ok.filter(r=>r.programIssues?.length).length,
   programKitchenFragmentationMaps:ok.filter(r=>r.programIssues?.some(i=>i.code==='fragmented-role'&&i.role==='kitchen')).length,
   programCapacityIssueMaps:ok.filter(r=>r.programIssues?.some(i=>i.code==='capacity-balance')).length,
   boundaryCounts:ok.reduce((total,r)=>{for(const [k,n] of Object.entries(r.boundaryCounts))total[k]=(total[k]??0)+n;return total;},{}),
   alignedCounters:ok.reduce((n,r)=>n+r.alignedCounters,0),
   journeyLegs:ok.reduce((n,r)=>n+r.scopedJourneys.attempted,0),
   completedJourneyLegs:ok.reduce((n,r)=>n+r.scopedJourneys.completed,0),
   privateTransitMaps:ok.filter(r=>r.scopedJourneys.legs.some(l=>l.privateTransit?.length)).length,
   privateThroughMaps:ok.filter(r=>r.circulationTopology.privateThroughRooms.length).length,
   walkingPassageIssueMaps:ok.filter(r=>r.walkingPassages.issues.some(i=>['blocked-flow','blocked-approach','pinched-threshold'].includes(i.kind))).length,
   propertyGates:ok.reduce((n,r)=>n+r.gateCount,0),
   sharedSpaceCounts:ok.reduce((n,r)=>n+(r.audit.spatialDesign?.spaces.length??0),0),
   mobilityIssueMaps:ok.filter(r=>r.audit.designQuality.mobilityIssues>0).length,
   generationMs:summarizeTimes(rows.map(r=>r.generationMs)),auditMs:summarizeTimes(ok.map(r=>r.auditMs)),
   worstWitness:worst.get(kind+'-'+scale)?.id??null};
 }));
 const report={schema:1,revision,node:process.version,platform:process.platform,options:{samples,kinds,scales,policy,productionDefaults:policy==='default'},attempted:cases.length,
  generationMs:summarizeTimes(generation),auditMs:summarizeTimes(inspection),groups,results};
 write(join(out,'report.json'),report);
 write(join(out,'summary.json'),{...report,results:undefined});
 console.log(JSON.stringify({revision,attempted:cases.length,groups},null,2));
 // Existing generation exceptions are baseline evidence. A broken audit is a tooling failure.
 if(results.some(r=>r.status==='audit-error'))process.exitCode=1;
 return report;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])runCorpus(parse(process.argv.slice(2)));
