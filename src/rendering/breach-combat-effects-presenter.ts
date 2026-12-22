import {visualReplayAge,visualReplayEffect,visualReplayUtility} from '../breach-replay-transients.ts';
import {informationVisible,MAX_INFORMATION_MARKERS,MAX_INSPECTION_REPORTS} from '../breach-information.ts';
/** Scene-owned transient combat-effects presentation.
 * Keeps authoritative projectile physics, impact evidence and observer
 * knowledge external. Pooled material/geometry lifetimes match the scene.
 */
import * as THREE from 'three';
import type {Session} from '../breach-game.ts';
import type {Pt} from '../breach-core.ts';
import {casingAt,CASING_LIMIT} from '../breach-effects.ts';
import {createCasingGeometry,casingVisualProfile,applyCasingBaseFinish} from './breach-casing-art.ts';
import {recordedEffectAllows,smokeEffectRow,utilityEffectRow,burstEffectRow,magazineEffectRow} from '../breach-replay-effect-evidence.ts';
import {smokeRegionRadius} from '../breach-utility-smoke.ts';
import {utilityVisualProfile} from '../breach-utility-kind.ts';
import {sampleThrow} from '../breach-flash.ts';
import {enableLocalIlluminationMaterial} from './breach-local-illumination.ts';
import {enableWorldGraphicMaterial} from '../breach-graphic-world-lighting.ts';
import {ShotVisualPool} from './breach-shot-visual-pool.ts';
import {presentTransientEvidence} from './breach-3d-disclosure-presenter.ts';
import {createDetonationGeometry,sampleDetonationArt,type DetonationArtSample} from './breach-detonation-art.ts';
/** Retain at most this many dropped-magazine visual meshes. The physical
 * inventory, evidence and replay history remain unmodified. */
export const MAX_DROPPED_MAGAZINE_VISUALS=64;
export const MAX_TRANSIENT_EFFECT_SPARES=32;
type MagazineSlot={id:number;x:number;y:number;t:number};
export class BreachCombatEffectsPresenter{
  private lastCasingTime=-Infinity;
  private magazineMesh:THREE.InstancedMesh|null=null;
  private readonly magazineMatrix=new THREE.Object3D();
  private readonly magazineSlots:MagazineSlot[]=[];
  private grenadeGeometry:THREE.IcosahedronGeometry|null=null;
  private grenadeMaterial:THREE.MeshStandardMaterial|null=null;
  private utilityMaterials=new Map<string,THREE.MeshStandardMaterial>();
  private flashGeometry:THREE.BufferGeometry|null=null;
  private informationMarkers:THREE.InstancedMesh|null=null;
  private inspectionMarkers:THREE.InstancedMesh|null=null;
  private readonly informationMatrix=new THREE.Matrix4();
  private smokeGeometry:THREE.IcosahedronGeometry|null=null;
  private smokeMaterial:THREE.MeshBasicMaterial|null=null;
  private readonly smokeMeshes=new Map<number,THREE.Mesh>();
  private readonly frameSmokeIds=new Set<number>();
  private readonly flashSample:DetonationArtSample={scale:0,verticalScale:0,opacity:0};
  private readonly pool=new ShotVisualPool<THREE.Mesh>(MAX_TRANSIENT_EFFECT_SPARES);
  private geometryCreates=0;
  private materialCreates=0;
  private meshCreates=0;
  private matrixWrites=0;
  private casingMesh:THREE.InstancedMesh|null=null;
  private casingIds:number[]=[];
  private casingSettled:boolean[]=[];
  private casingMatrix=new THREE.Object3D();
  private casingColor=new THREE.Color();
  private thrown=new Map<number,THREE.Mesh>();
  private detonations=new Map<number,THREE.Mesh>();
  private readonly frameGrenadeIds=new Set<number>();
  private readonly frameFlashIds=new Set<number>();
  private readonly effects:THREE.Group;
  private readonly mats:THREE.Material[];
  private readonly graphicLookEnabled:boolean;
  constructor(effects:THREE.Group,mats:THREE.Material[],
    graphicLookEnabled:boolean){
    this.effects=effects;this.mats=mats;
    this.graphicLookEnabled=graphicLookEnabled;
  }
  stats(){return {casings:this.casingMesh?.count??0,
    magazines:this.magazineMesh?.count??0,grenades:this.thrown.size,
    flashes:this.detonations.size};}
  /** Cumulative presenter resource counters; not GPU timings. */
  resourceStats(){return {geometryCreates:this.geometryCreates,
    materialCreates:this.materialCreates,meshCreates:this.meshCreates,
    matrixWrites:this.matrixWrites,spares:this.pool.spareCount};}
  private retire(cache:Map<number,THREE.Mesh>,active:Set<number>,style:string):void{
    for(const [id,mesh] of cache)if(!active.has(id)){
      this.effects.remove(mesh);mesh.visible=false;
      this.pool.release(style,mesh,discard=>{
        if(style==='flash')(discard.material as THREE.Material).dispose();
      });
      cache.delete(id);
    }
  }
  /** Mission reset retains bounded, scene-owned resources, never visible evidence. */
  reset():void{
    if(this.informationMarkers)this.informationMarkers.count=0;
    if(this.inspectionMarkers)this.inspectionMarkers.count=0;
    if(this.casingMesh)this.casingMesh.count=0;
    this.casingIds.length=0;this.casingSettled.length=0;this.lastCasingTime=-Infinity;
    if(this.magazineMesh){
      this.magazineMesh.count=0;this.effects.remove(this.magazineMesh);
    }
    this.magazineSlots.length=0;
    this.frameGrenadeIds.clear();this.frameFlashIds.clear();
    this.retire(this.thrown,this.frameGrenadeIds,'grenade');
    this.retire(this.detonations,this.frameFlashIds,'flash');
    this.frameSmokeIds.clear();this.retire(this.smokeMeshes,this.frameSmokeIds,'smoke');
  }
  /** Terminal presenter disposal; scene-level mats remain scene-owned. */
  dispose():void{
    this.reset();
    this.pool.clear(mesh=>{
      // Flash instances have unique opacity materials. Other pooled
      // materials and geometries are shared by this presenter.
      if(mesh.geometry===this.flashGeometry)(mesh.material as THREE.Material).dispose();
    });
    for(const mesh of [this.magazineMesh,this.casingMesh,this.informationMarkers,this.inspectionMarkers]){
      if(!mesh)continue;mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();
    }
    (this.magazineMesh?.material as THREE.Material|undefined)?.dispose();
    this.grenadeGeometry?.dispose();this.grenadeMaterial?.dispose();
    this.flashGeometry?.dispose();this.smokeGeometry?.dispose();
    this.magazineMesh=this.casingMesh=this.informationMarkers=this.inspectionMarkers=null;
    this.grenadeGeometry=null;this.grenadeMaterial=null;this.flashGeometry=null;
    this.smokeGeometry=null;this.smokeMaterial=null;this.utilityMaterials.clear();
  }
  private makeMagazineBatch():THREE.InstancedMesh{
    const mat=new THREE.MeshStandardMaterial({color:0x313b37,roughness:.75});
    enableLocalIlluminationMaterial(mat);
    this.materialCreates++;this.geometryCreates++;
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(6,1.5,3),
      mat,MAX_DROPPED_MAGAZINE_VISUALS);
    mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }
  private updateMagazines(s:Session,omniscient:boolean,personal:boolean,
    visibleAt:(p:Pt)=>boolean,observerId?:string):void{
    let count=0,dirty=false;
    for(let i=Math.max(0,s.dropped.length-MAX_DROPPED_MAGAZINE_VISUALS);
      i<s.dropped.length;i++){
      const mag=s.dropped[i];
      if(personal?(!observerId||!recordedEffectAllows(s,observerId,magazineEffectRow(mag))):!presentTransientEvidence(mag.p,omniscient,false,visibleAt))continue;
      const mesh=this.magazineMesh??(this.magazineMesh=this.makeMagazineBatch());
      const t=Math.min(1.5,visualReplayAge(s,mag.age)),slot=this.magazineSlots[count];
      if(!slot||slot.id!==mag.id||slot.x!==mag.p.x||slot.y!==mag.p.y||slot.t!==t){
        const m=this.magazineMatrix;
        m.position.set(mag.p.x+Math.sin(mag.id)*t*3.5,
          Math.max(1.1,7+10*t-27*t*t),mag.p.y+Math.cos(mag.id)*t*2.7);
        m.rotation.set(.2*Math.min(1,t*8),mag.id*2.13,
          Math.min(1,t*4)*Math.PI*.40);
        m.updateMatrix();mesh.setMatrixAt(count,m.matrix);
        if(slot){slot.id=mag.id;slot.x=mag.p.x;slot.y=mag.p.y;slot.t=t;}
        else this.magazineSlots[count]={id:mag.id,x:mag.p.x,y:mag.p.y,t};
        dirty=true;this.matrixWrites++;
      }
      count++;
    }
    const mesh=this.magazineMesh;
    if(!mesh)return;
    if(mesh.count!==count)dirty=true;
    mesh.count=count;this.magazineSlots.length=count;
    if(dirty)mesh.instanceMatrix.needsUpdate=true;
    if(count&&mesh.parent!==this.effects)this.effects.add(mesh);
    else if(!count&&mesh.parent===this.effects)this.effects.remove(mesh);
  }
  private createGrenade():THREE.Mesh{
    if(!this.grenadeGeometry){
      this.grenadeGeometry=new THREE.IcosahedronGeometry(2.7,0);this.geometryCreates++;
    }
    if(!this.grenadeMaterial){
      this.grenadeMaterial=new THREE.MeshStandardMaterial({color:0x879184,roughness:.75});
      enableLocalIlluminationMaterial(this.grenadeMaterial);
      this.materialCreates++;
    }
    this.meshCreates++;
    return new THREE.Mesh(this.grenadeGeometry,this.grenadeMaterial);
  }
  private updateInformation(s:Session,personal:boolean,observerId?:string):void{
    const markers=s.intel?.information?.markers??[],reports=s.intel?.information?.reports??[];
    const update=(records:readonly {at:number;authorId:string;p:Pt}[],mesh:THREE.InstancedMesh|null,limit:number,report:boolean)=>{
      if(!mesh&&records.length){
        const material=new THREE.MeshBasicMaterial({color:report?0xa1c9da:0xc4efaa});
        this.mats.push(material);this.materialCreates++;this.geometryCreates++;
        mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(report?5:2,report?1:2,report?5:7),material,limit);
        mesh.frustumCulled=false;mesh.count=0;this.effects.add(mesh);
      }
      if(!mesh)return null;
      let count=0;
      for(const m of records){
        if(count>=limit||!informationVisible(m,s.seconds,personal,observerId))continue;
        mesh.setMatrixAt(count++,this.informationMatrix.makeTranslation(m.p.x,report?2:1.5,m.p.y));
      }
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
      return mesh;
    };
    this.informationMarkers=update(markers,this.informationMarkers,MAX_INFORMATION_MARKERS,false);
    this.inspectionMarkers=update(reports,this.inspectionMarkers,MAX_INSPECTION_REPORTS,true);
  }
  private createSmoke():THREE.Mesh{
    if(!this.smokeGeometry){this.smokeGeometry=new THREE.IcosahedronGeometry(1,1);this.geometryCreates++;}
    if(!this.smokeMaterial){this.smokeMaterial=new THREE.MeshBasicMaterial({color:0xa4aba5,transparent:true,opacity:.46,depthWrite:false});enableLocalIlluminationMaterial(this.smokeMaterial,true);this.materialCreates++;this.mats.push(this.smokeMaterial);}
    this.meshCreates++;
    return new THREE.Mesh(this.smokeGeometry,this.smokeMaterial);
  }
  private createFlash():THREE.Mesh{
    if(!this.flashGeometry){
      this.flashGeometry=createDetonationGeometry();this.geometryCreates++;
    }
    this.meshCreates++;this.materialCreates++;
    return new THREE.Mesh(this.flashGeometry,
      new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,
        opacity:.8,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}));
  }
  update(s:Session,omniscient:boolean,personal:boolean,
    visibleAt:(p:Pt)=>boolean,observerId?:string):void{
    const replayDisclosurePolicy=personal?{mode:'operator'}:null;
    const liveVisibility=(_session:Session,p:Pt)=>visibleAt(p);
    if(!this.casingMesh){
      // One scene-lit brass material keeps the pooled instancing and zero
      // casing shadows. Deeper copper/gold, rather than flat yellow paint.
      // The graphic world's three-band lighting can shade it at no extra draw.
      const brass=new THREE.MeshStandardMaterial({
        color:0xffffff,roughness:.48,metalness:.52,flatShading:true});
      if(this.graphicLookEnabled)enableWorldGraphicMaterial(brass);
      applyCasingBaseFinish(brass);
      enableLocalIlluminationMaterial(brass);
      this.mats.push(brass);
      this.casingMesh=new THREE.InstancedMesh(
        createCasingGeometry(),brass,CASING_LIMIT);
      this.casingMesh.castShadow=false;
      this.casingMesh.receiveShadow=false;
      this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.casingMesh.frustumCulled=false;
      this.effects.add(this.casingMesh);this.geometryCreates++;this.materialCreates++;
    }
    const casingDraw=this.casingMesh;
    let casingCount=0,casingDirty=false;
    for(const brass of s.casings){
      // Casing positions could reveal a shooter who was never confirmed
      // by the selected observer. Contact review has no shot forensics.
      if(replayDisclosurePolicy?.mode==='operator'||s.seconds<brass.at)continue;
      if(!omniscient&&!liveVisibility(s,{x:brass.x,y:brass.z}))continue;
      if(casingCount>=CASING_LIMIT)break;
      // Stop writing immediately on the actual settled sample. A backward
      // seek, changed visible slot or mission reset invalidates this cache.
      const changed=this.casingIds[casingCount]!==brass.id||s.seconds<this.lastCasingTime;
      if(changed||(s.seconds!==this.lastCasingTime&&!this.casingSettled[casingCount])){
        const p=casingAt(brass,s.seconds);
        this.casingSettled[casingCount]=p.settled;
        this.casingMatrix.position.set(p.x,p.y,p.z);
        this.casingMatrix.rotation.set(p.tiltX??.9,p.rotation,p.tiltZ??1.2,'YXZ');
        const profile=casingVisualProfile(brass),scale=brass.visualScale??1;
        this.casingMatrix.scale.set(profile.width*scale,profile.length*scale,profile.width*scale);
        if(changed)casingDraw.setColorAt(casingCount,this.casingColor.setHex(profile.color));
        this.casingMatrix.updateMatrix();
        casingDraw.setMatrixAt(casingCount,this.casingMatrix.matrix);
        casingDirty=true;this.matrixWrites++;
      }
      this.casingIds[casingCount++]=brass.id;
    }
    if(casingDraw.count!==casingCount)casingDirty=true;
    casingDraw.count=casingCount;
    this.casingIds.length=casingCount;this.casingSettled.length=casingCount;
    if(casingDirty){casingDraw.instanceMatrix.needsUpdate=true;
      if(casingDraw.instanceColor)casingDraw.instanceColor.needsUpdate=true;}
    this.lastCasingTime=s.seconds;
    this.updateMagazines(s,omniscient,personal,visibleAt,observerId);
    this.updateInformation(s,personal,observerId);
    const liveGrenades=this.frameGrenadeIds;liveGrenades.clear();
    for(const grenade of s.grenades)liveGrenades.add(grenade.id);
    this.retire(this.thrown,liveGrenades,'grenade');
    for(const grenade of s.grenades){
      const visual=visualReplayUtility(s,grenade,personal?observerId:undefined);
      const visible=personal?!!observerId&&recordedEffectAllows(s,observerId,utilityEffectRow(grenade)):
        presentTransientEvidence(grenade.p,omniscient,false,visibleAt)&&
        (visual===grenade||presentTransientEvidence(visual.p,omniscient,false,visibleAt));
      let mesh=this.thrown.get(grenade.id);
      if(!visible&&!mesh)continue;
      if(!mesh){
        mesh=this.pool.acquire('grenade',()=>this.createGrenade());
        this.thrown.set(grenade.id,mesh);this.effects.add(mesh);
      }
      mesh.visible=visible;
      if(!visible)continue;
      const item=grenade.utilityItem??'flashbang',profile=utilityVisualProfile(item);
      if(item==='flashbang'){mesh.material=this.grenadeMaterial!;mesh.scale.set(1,1,1);}
      else{
        let material=this.utilityMaterials.get(item);
        if(!material){material=new THREE.MeshStandardMaterial({color:profile.color,roughness:.75});enableLocalIlluminationMaterial(material);this.utilityMaterials.set(item,material);this.mats.push(material);this.materialCreates++;}
        mesh.material=material;mesh.scale.set(profile.x,profile.y*1.5,profile.z);
      }
      const t=Math.min(1,visual.age/.55);
      const path=grenade.path?sampleThrow(grenade.path,t):null;
      mesh.position.set(visual.p.x,path?.height??(1+20*4*t*(1-t)),
        visual.p.y);
    }
    const smokeIds=this.frameSmokeIds;smokeIds.clear();
    for(const region of s.smokeRegions??[])smokeIds.add(region.id);
    this.retire(this.smokeMeshes,smokeIds,'smoke');
    for(const region of s.smokeRegions??[]){
      const visible=personal?!!observerId&&recordedEffectAllows(s,observerId,smokeEffectRow(region)):(omniscient||region.ownerSide==='blue'||visibleAt(region.p));
      let mesh=this.smokeMeshes.get(region.id);
      if(!visible&&!mesh)continue;
      if(!mesh){mesh=this.pool.acquire('smoke',()=>this.createSmoke());this.smokeMeshes.set(region.id,mesh);this.effects.add(mesh);}
      mesh.visible=visible;
      if(!visible)continue;
      const radius=smokeRegionRadius(visualReplayEffect(s,region));
      mesh.position.set(region.p.x,Math.max(1,radius*.3),region.p.y);
      mesh.scale.set(radius,radius*.65,radius);
    }
    const liveBursts=this.frameFlashIds;liveBursts.clear();
    for(const burst of s.flashBursts)
      if(sampleDetonationArt(visualReplayAge(s,burst.age),this.flashSample))liveBursts.add(burst.id);
    this.retire(this.detonations,liveBursts,'flash');
    for(const burst of s.flashBursts){
      if(!sampleDetonationArt(visualReplayAge(s,burst.age),this.flashSample))continue;
      const visible=personal?!!observerId&&recordedEffectAllows(s,observerId,burstEffectRow(burst)):
        presentTransientEvidence(burst.p,omniscient,false,visibleAt);
      let mesh=this.detonations.get(burst.id);
      if(!visible&&!mesh)continue;
      if(!mesh){
        mesh=this.pool.acquire('flash',()=>this.createFlash());
        this.detonations.set(burst.id,mesh);this.effects.add(mesh);
      }
      mesh.visible=visible;
      if(!visible)continue;
      mesh.position.set(burst.p.x,13,burst.p.y);
      const cue=this.flashSample;
      mesh.scale.set(cue.scale,cue.verticalScale,cue.scale);
      const mat=mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(burst.utilityItem==='frag'?0xd39b70:0xffffff);
      mat.opacity=cue.opacity*(typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches?.35:1);
    }
  }
}
