/** Observation-only parity: compare every original deterministic fact,
 * not just the physical and contact hashes. CPU wall timings are excluded.
 * New measurements are descriptive, not passing anatomical quality gates.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const cleanFrame=({cpuMs,anatomy,...rest})=>rest;
const cleanSummary=({p50PoseCpuMs,p95PoseCpuMs,...rest})=>rest;
const max=(a)=>a.length?Math.max(...a):null;
const min=(a)=>a.length?Math.min(...a):null;
const rad=(a,b)=>{
 const norm=q=>Math.hypot(...q);
 const dot=Math.abs(a.reduce((s,x,i)=>s+x*b[i],0)/(norm(a)*norm(b)));
 return 2*Math.acos(Math.min(1,dot));
};
function finiteTree(x,path){
 if(typeof x==='number')assert.ok(Number.isFinite(x),'nonfinite '+path);
 else if(Array.isArray(x))x.forEach((v,i)=>finiteTree(v,path+'.'+i));
 else if(x&&typeof x==='object')Object.entries(x).forEach(([k,v])=>finiteTree(v,path+'.'+k));
}
export function compareAnatomyObservation(base,observed){
 assert.equal(base.cases.length,13,'frozen scenario count');
 assert.equal(observed.cases.length,base.cases.length);
 for(const key of ['schema','stage','baseline','clock','environment','limitations','parity','worldControls'])
  assert.deepEqual(observed[key],base[key],key);
 return observed.cases.map((c,i)=>{
  const b=base.cases[i];assert.equal(c.name,b.name);
  for(const k of ['outcomeHash','contactHash','diagnostics','facing'])
   assert.deepEqual(c[k],b[k],c.name+' '+k);
  assert.deepEqual(cleanSummary(c.summary),cleanSummary(b.summary),c.name+' summary');
  assert.equal(c.frames.length,b.frames.length,c.name+' frame count');
  const groups=new Map(),rotations=new Map(),lengthErrors=[],seams=[],supportGrip=[],firingGrip=[],stock=[];
  let validSupportGap=0,validSwingGap=0;
  for(const [j,f] of c.frames.entries()){
   assert.deepEqual(cleanFrame(f),cleanFrame(b.frames[j]),c.name+' frame '+j);
   const a=f.anatomy;assert.ok(a,c.name+' missing anatomy '+j);
   finiteTree(a,c.name+'/'+j);
   assert.equal(a.legs.length,2);assert.equal(a.arms.length,2);
   const previous=c.frames[j-1];
   for(const [k,leg] of a.legs.entries()){
    const contact=f.feet[k],sourceValid=contact.validity==='valid';
    const label=[sourceValid?'source-valid':'source-other',f.legFrames[k].owner,contact.phase].join('/');
    const metric=groups.get(label)??{samples:0,residuals:[],soleY:[],nominalPoleAgreement:[],cuffFrames:0,soleBelowPoint001:0};
    metric.samples++;metric.residuals.push(leg.effectorToShoe);
    if(contact.sole){
     metric.soleY.push(contact.sole.minY);
     if(contact.sole.minY<-.001)metric.soleBelowPoint001++;
    }
    if(leg.pole)metric.nominalPoleAgreement.push(leg.pole.nominalAgreement);
    if(leg.ankleCuff)metric.cuffFrames++;
    groups.set(label,metric);
    if(sourceValid&&f.legFrames[k].owner==='ordinary'&&contact.ankleGap>.1){
     if(contact.contact)validSupportGap++;else validSwingGap++;
    }
    lengthErrors.push(Math.abs(leg.upper.localLength-11.25),Math.abs(leg.lower.localLength-11.25));
    seams.push(leg.kneeSeam);
   }
   if(a.contacts.resolvedGrip?.supportGap!=null)supportGrip.push(a.contacts.resolvedGrip.supportGap);
   if(a.contacts.resolvedGrip?.firingGap!=null)firingGrip.push(a.contacts.resolvedGrip.firingGap);
   if(a.context.weaponVisible)stock.push(a.contacts.stockResidual);
   // Adjacent exact ticks capture angular discontinuity, not a same-sample test.
   if(previous){
    const p=previous.anatomy;
    const add=(name,q,w)=>{
     const list=rotations.get(name)??[];list.push(rad(q.quaternion,w.quaternion));rotations.set(name,list);
    };
    for(const key of ['root','hip','chest','head','weapon']){
     if(a[key].visible&&p[key].visible)add(key,p[key],a[key]);
    }
    for(const key of ['legs','arms'])for(let k=0;k<2;k++){
     for(const limb of key==='legs'?['upper','lower','shoe']:['upper','lower','hand'])
      if(p[key][k][limb].visible&&a[key][k][limb].visible)
       add(key+'/'+k+'/'+limb,p[key][k][limb],a[key][k][limb]);
    }
   }
  }
  return {name:c.name,frames:c.frames.length,outcomeHash:c.outcomeHash,contactHash:c.contactHash,
   maxLegLengthError:max(lengthErrors),maxKneeSeam:max(seams),
   validSupportGapOverPoint1:validSupportGap,validSwingGapOverPoint1:validSwingGap,
   peakResolvedSupportGrip:max(supportGrip),peakResolvedFiringGrip:max(firingGrip),peakStockFitResidual:max(stock),
   phaseGroups:Object.fromEntries([...groups].map(([label,g])=>[label,{
    samples:g.samples,maxEffectorToShoe:max(g.residuals),minSoleY:min(g.soleY),
    minNominalPoleAgreement:min(g.nominalPoleAgreement),cuffFrames:g.cuffFrames,soleBelowPoint001:g.soleBelowPoint001
   }])),
   largestAdjacentWorldRotationRadians:Object.fromEntries([...rotations].map(([key,list])=>[key,max(list)]))};
 });
}
if(import.meta.main){
 const [base,observed,out]=process.argv.slice(2);
 assert.ok(base&&observed,'usage: c5-compare-observation.mjs base.json observed.json [report.json]');
 const report={observationParity:true,acceptance:'measurement only, not an anatomical quality gate',
  cases:compareAnatomyObservation(JSON.parse(readFileSync(base)),JSON.parse(readFileSync(observed)))};
 if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}
