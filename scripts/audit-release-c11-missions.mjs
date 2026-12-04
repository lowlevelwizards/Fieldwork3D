/** C11 exact generated mission population/state corpus.
 * Built from real authority, not anticipated spawn positions or mock props.
 * CI-host generation timings are not gameplay FPS.
 */
import {writeFileSync} from 'node:fs';
import {generateSite} from '../src/breach-site.ts';
import {auditMissionScenario} from '../src/breach-mission-semantics.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {activateSite} from '../src/breach-core.ts';
const seedList=[16,21,38],missions=['clear','hold','intel','rescue','capture'];
const rows=[];
const architectureControl=process.env.C11_ARCHITECTURE_CONTROL==='1';
const spatialControl=process.env.C11_SPATIAL_CONTROL==='1';
const transitionControl=process.env.C11_TRANSITION_CONTROL==='1';
const circulationControl=process.env.C11_CIRCULATION_CONTROL==='1';
const residentialControl=process.env.C11_RESIDENTIAL_CONTROL==='1';
const publicControl=process.env.C11_PUBLIC_CONTROL==='1';
const industrialControl=process.env.C11_INDUSTRIAL_CONTROL==='1';
const wholeZoneControl=process.env.C11_WHOLE_ZONE_CONTROL==='1';
const installationControl=process.env.C11_INSTALLATION_CONTROL==='1';
try{
 for(const mission of missions)for(const seed of seedList){
  const site=generateSite(seed,'small',undefined,{mission},installationControl?{specializedInstallations:false}:wholeZoneControl?{wholeZoneFurnishing:false}:industrialControl?{industrialDesign:false,wholeZoneFurnishing:false}:publicControl?{publicDesign:false,industrialDesign:false}:residentialControl?{residentialDesign:false}:circulationControl?{circulationDesign:false}:transitionControl?{architecturalTransitions:false}:spatialControl?{spatialDesign:false}:architectureControl?{architecturalDiversity:false}:{});
  const audits=auditMissionScenario(site,{mission});
  const observed=auditSite(site);
  const plan=site.encounter;
  rows.push({seed,mission,archetype:site.archetype,quality:observed.compositeQuality.score,
   blockedRoutes:observed.mobilityQuality.blockedApproaches+
     observed.mobilityQuality.blockedFlow,
   errors:observed.errors,
   objective:site.objective,extract:site.extract,
   targetCount:plan?.actors.filter(a=>a.role==='target').length??0,
   hostiles:plan?.actors.map(a=>({id:a.id,role:a.role,groupId:a.groupId,
     position:a.position,heading:a.heading,roomId:a.roomId,zoneId:a.zoneId,
     activity:a.activity,readiness:a.readiness,weaponProfile:a.weaponProfile}))??[],
   civilians:plan?.neutrals?.map(c=>({id:c.id,position:c.position,
     roomId:c.roomId,role:c.role,activity:c.activity,
     isRescueTarget:c.isRescueTarget}))??[],
   groups:plan?.groups,
   semanticErrors:audits.filter(a=>a.severity==='error').map(a=>a.code)
  });
 }
}finally{activateSite(null);}
const summary={sampled:rows.length,operations:missions,invalid:rows.filter(r=>r.errors.length).length,
 semanticInvalid:rows.filter(r=>r.semanticErrors.length).length};
console.log('C11 mission world corpus',JSON.stringify(summary));
if(process.argv[2])writeFileSync(process.argv[2],
 JSON.stringify({summary,rows},null,2)+'\n');
if(summary.invalid||summary.semanticInvalid||rows.length!==15)process.exitCode=1;
