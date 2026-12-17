import type * as THREE from 'three';
import {makeBloodDropletBatch,BLOOD_DROPLET_CAPACITY} from './breach-blood-preview.ts';
import {DustPuffBatch} from './breach-dust-puffs.ts';
import {MATERIAL_IMPACT_PARTICLE_LIMIT} from './breach-material-impact-atom.ts';

type Pool=ReturnType<typeof makeBloodDropletBatch>;
type ShotEffectFlags={pulses:boolean;smoke:boolean;blood:boolean;impacts:boolean};
function finish(pool:Pick<Pool,'finish'|'mesh'>|DustPuffBatch|null){
 if(!pool)return;
 pool.finish();pool.mesh.visible=pool.mesh.count>0;
}
function reset(pool:Pick<Pool,'reset'|'mesh'>|DustPuffBatch|null){
 if(!pool)return;
 pool.reset();pool.mesh.visible=false;
}

/** Scene-owned bounded instances, shared by planning and disclosed effects. */
export class ShotEffectPools{
 private tracer:Pool|null=null;
 private pulse:Pool|null=null;
 private particle:Pool|null=null;
 private dust:DustPuffBatch|null=null;
 private readonly group:THREE.Group;
 private readonly tracerGeometry:THREE.BufferGeometry;
 private readonly impactGeometry:THREE.BufferGeometry;
 private readonly flags:ShotEffectFlags;
 constructor(group:THREE.Group,tracer:THREE.BufferGeometry,impact:THREE.BufferGeometry,flags:ShotEffectFlags){
  this.group=group;this.tracerGeometry=tracer;this.impactGeometry=impact;this.flags=flags;
 }
 private add<T extends Pool|DustPuffBatch>(pool:T):T{
  pool.mesh.visible=false;
  this.group.add(pool.mesh);
  return pool;
 }
 tracers(){
  return this.tracer??=this.add(makeBloodDropletBatch(this.tracerGeometry,20,'shot-tracer-batch'));
 }
 pulses(){
  return this.pulse??=this.add(makeBloodDropletBatch(this.impactGeometry,20,'shot-pulse-batch'));
 }
 particles(){
  return this.particle??=this.add(makeBloodDropletBatch(this.tracerGeometry,
   this.flags.impacts?MATERIAL_IMPACT_PARTICLE_LIMIT:BLOOD_DROPLET_CAPACITY));
 }
 puffs(){
  return this.dust??=this.add(new DustPuffBatch());
 }

 /** One allocation per eligible RAF; no render, samples or disclosure. */
 prewarmOne(){
  if(this.flags.pulses&&!this.tracer)this.tracers();
  else if(this.flags.pulses&&!this.pulse)this.pulses();
  else if(this.flags.smoke&&!this.dust)this.puffs();
  else if((this.flags.blood||this.flags.impacts)&&!this.particle)this.particles();
 }
 begin(){this.tracer?.begin();this.pulse?.begin();this.particle?.begin();this.dust?.begin();}
 finish(){finish(this.tracer);finish(this.pulse);finish(this.particle);finish(this.dust);}
 reset(){reset(this.tracer);reset(this.pulse);reset(this.particle);reset(this.dust);}
 dispose(){
  this.tracer?.dispose();this.pulse?.dispose();this.particle?.dispose();this.dust?.dispose();
  this.tracer=this.pulse=this.particle=this.dust=null;
 }
}
