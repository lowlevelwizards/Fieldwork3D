/** HA15: repeatable textual candidate census; not proof of reachability. */
import {readdirSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import assert from 'node:assert/strict';
const sources=[];
function scan(dir){for(const e of readdirSync(dir,{withFileTypes:true})){
 const path=join(dir,e.name);
 if(e.isDirectory())scan(path);
 else if(/\.(ts|tsx|mjs|js|html)$/.test(path))sources.push([path,readFileSync(path,'utf8')]);
}}
for(const dir of ['src','scripts','tests'])scan(dir);
const records=[
 ['poseV3Preview','retain: V3 coordinated contacts and body assist still used by production and older fixtures'],
 ['poseV4ReloadPreview','retain: production reload owner and comparative fixture controls'],
 ['choreographV3ReloadHand','retain: fallback corridor and actual remaining callers'],
 ['choreographV4ReloadWeapon','retain: current weapon reload presentation'],
 ['smoothHandling','retain API; shared cubic implementation'],
 ['lowReadyBlendPhase','retain API; shared cubic implementation'],
 ['movementImpulseSample','retain legacy archive behavior; shared event index'],
 ['movementImpulseCue','retain authored cue validity/strength policy; shared event index'],
 ['LabHistoricalMotionCache','retain explicit historical comparison fixture'],
 ['autoHandling','retain live passive handling bridge; not a replay clock'],
 ['idleLifeSeconds','retain pause-aware visual clock'],
 ['replayFeet','retain authoritative fixed contact input'],
 ['workbenchBodyPreview','retain isolated authoring input'],
 ['commitOperatorPoseOutput','retain single final publisher'],
 ['authoredTransportPreview','retain live and paired transport comparison'],
 ['authoredEquipmentWeightPreview','retain live and Lab equipment layer']
];
const results=records.map(([symbol,decision])=>{
 const re=new RegExp('\\b'+symbol+'\\b');
 const matches=sources.filter(([path])=>!path.endsWith('audit-ha15-animation-consumers.mjs')).flatMap(([path,source])=>source.split('\n').flatMap((line,i)=>re.test(line)?[{path,line:i+1,excerpt:line.trim().slice(0,180)}]:[]));
 assert.ok(matches.length,symbol+' unexpectedly has no consumers');
 return {symbol,decision,matches};
});
const report={schema:1,scope:'textual consumer candidates; inspect actual call conditions before deletion',results};
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(results.map(r=>({symbol:r.symbol,decision:r.decision,sourceFiles:new Set(r.matches.map(m=>m.path)).size})),null,2));
