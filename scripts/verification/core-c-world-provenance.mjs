/** CORE C: distinguish intentional site compiler changes from motor
 * regressions. Generate immutable input manifests on each EXACT tree.
 * No lock manipulation, no motor ticks, no gate threshold changes. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {generateSite} from '../../src/breach-site.ts';
import {newSession} from '../../src/breach-game.ts';
import {activateSite} from '../../src/breach-core.ts';
import {D318_FRESH_22} from '../lib/d3-18-eleventh-fresh22.mjs';
import {D315B4_HOLDOUT_22} from '../lib/d3-15b4-tenth-blind22.mjs';
const names=['house','townhouse','apartment','retail','office','garage',
 'warehouse','restaurant','motel','utility','clinic'];
const cohorts={historical11:names.map((archetype,i)=>({
 seed:31045+i*13,archetype,scale:i%2===0?'small':'standard'})),
 fresh22:D318_FRESH_22,frozen22:D315B4_HOLDOUT_22};
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function locks(doors){
 return doors.map(d=>({id:d.id,a:d.a,b:d.b,kind:d.kind??null,
  locked:!!d.locked,lockSide:d.lockSide??null,open:!!d.open,
  fraction:d.openFraction??(d.open?1:0),wedged:!!d.wedged,jammed:!!d.jammed,
  pairedWith:d.pairedWith??null,operatingMode:d.operatingMode??null}));
}
function capture(cohort){
 assert.ok(cohorts[cohort],'unknown cohort');
 const rows=[];
 for(const spec of cohorts[cohort]){
  const {seed,scale,archetype}=spec;
  try{
   const site=generateSite(seed,scale,undefined,{mission:'intel'},{archetype});
   // Immutable JSON site is the input, including actual compiler-created
   // geometry and configuration, never the mutated live Session.
   const saved=JSON.parse(JSON.stringify(site));
   const s=newSession(0,seed,'full-view',site.scale??'small','intel',
    {...site,training:true,enemies:[],encounter:undefined},{enableCivilians:false});
   const geometry={walls:saved.walls,cover:saved.cover,doors:saved.doors,
    rooms:saved.rooms,spawn:saved.spawn,bounds:saved.bounds??null,
    entrance:saved.entrance,objective:saved.objective};
   const liveDoors=locks(s.doors);
   rows.push({seed,scale,archetype,site:saved,siteHash:hash(saved),
    geometryHash:hash(geometry),initialDoorHash:hash(liveDoors),initialDoors:liveDoors,
    counts:{walls:saved.walls.length,cover:saved.cover.length,rooms:saved.rooms.length,
     doors:liveDoors.length,locked:liveDoors.filter(d=>d.locked).length}});
  }finally{activateSite(null);}
 }
 return {schema:1,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  cohort,rows};
}
function compare(base,candidate){
 assert.equal(base.schema,1);assert.equal(candidate.schema,1);
 assert.equal(base.cohort,candidate.cohort);
 const specs=r=>r.rows.map(x=>[x.seed,x.scale,x.archetype]);
 assert.deepEqual(specs(base),specs(candidate),'seed/scale/archetype cohort changed');
 const rows=candidate.rows.map((after,i)=>{
  const before=base.rows[i];
  return {seed:after.seed,archetype:after.archetype,scale:after.scale,
   sameGeometry:before.geometryHash===after.geometryHash,
   sameInitialDoors:before.initialDoorHash===after.initialDoorHash,
   before:before.counts,after:after.counts};
 });
 return {schema:1,cohort:base.cohort,base:base.commit,candidate:candidate.commit,
  geometryChanged:rows.filter(x=>!x.sameGeometry).length,
  initialDoorStateChanged:rows.filter(x=>!x.sameInitialDoors).length,rows};
}
const [command,a,b,c]=process.argv.slice(2);
if(command==='capture'){
 const report=capture(a);writeFileSync(b,JSON.stringify(report,null,2)+'\n');
 console.log('CORE_C_WORLD_CAPTURE',JSON.stringify({commit:report.commit,cohort:a,sites:report.rows.length}));
}else if(command==='compare'){
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const report=compare(read(a),read(b));writeFileSync(c,JSON.stringify(report,null,2)+'\n');
 console.log('CORE_C_WORLD_PROVENANCE',JSON.stringify(report));
}else throw Error('Expected capture COHORT OUT or compare BASE CANDIDATE OUT');
