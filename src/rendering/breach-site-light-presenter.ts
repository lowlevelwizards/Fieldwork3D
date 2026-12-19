/** L1.3: one pooled site-light draw and one instanced fixture-head draw.
 * Only power/geometry/disclosure changes rewrite GPU buffers. The actual
 * illumination and fog algorithms remain in the simulation and fog owners.
 */
import * as THREE from 'three';
import type {Session} from '../breach-game.ts';
import {WALL_VISUAL_HEIGHT} from '../breach-door-proportions.ts';
import {presentDecor} from './breach-3d-disclosure-presenter.ts';
import {fixtureLightingVisuals,fixtureVisualColor,
 FIXTURE_POOL_RAYS,FIXTURE_VISUAL_CAP,LIGHT_VISUAL_CAP,type FixtureVisual}
 from '../equipment-lighting-visuals.ts';
import {enableLocalIlluminationMaterial} from './breach-local-illumination.ts';
import {roomAwareLighting,roomShadeOpacity} from '../equipment-room-daylight.ts';
import {roomFloorTriangles} from '../worldgen/room-footprint.ts';
import {spatialSurfaceState} from '../breach-presentation.ts';

const VERTICES_PER_FIXTURE=FIXTURE_POOL_RAYS*12; // floor falloff and one local lamp halo triangle per sector
const MAX_VERTICES=LIGHT_VISUAL_CAP*VERTICES_PER_FIXTURE;
const MAX_SHADE_VERTICES=128*18;
type DisplayHead={position:{x:number;y:number};microKey:string;fineKey:string};
const detailAt=(f:FixtureVisual):DisplayHead=>({
 position:f.p,
 microKey:'micro:'+Math.floor(f.p.x/10)+','+Math.floor(f.p.y/10),
 fineKey:'fine:'+Math.floor(f.p.x/20)+','+Math.floor(f.p.y/20)
});

export class SiteFixtureLightingPresenter{
 private readonly mesh:THREE.Mesh;
 private readonly geometry:THREE.BufferGeometry;
 private head:THREE.InstancedMesh;
 private headCapacity=FIXTURE_VISUAL_CAP;
 private readonly scene:THREE.Scene;
 private readonly shadeGeometry:THREE.BufferGeometry;
 private readonly shadeMesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
 private readonly scratch=new THREE.Object3D();
 private readonly tint=new THREE.Color();
 private lastVisuals:ReturnType<typeof fixtureLightingVisuals>|null=null;
 private lastSession:Session|null=null;
 private lastSeenRevision=-1;
 private lastIntelMode='';
 private lastOmniscient=false;
 private lastPersonal=false;
 private lastLocalLighting=false;
 private lastEvidence:ReadonlySet<string>|null=null;
 private readonly descriptors:DisplayHead[]=[];
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.geometry=new THREE.BufferGeometry();
  this.geometry.setAttribute('position',
   new THREE.BufferAttribute(new Float32Array(MAX_VERTICES*3),3)
    .setUsage(THREE.DynamicDrawUsage));
  this.geometry.setAttribute('color',
   new THREE.BufferAttribute(new Float32Array(MAX_VERTICES*3),3)
    .setUsage(THREE.DynamicDrawUsage));
  this.geometry.setDrawRange(0,0);
  const poolMaterial=new THREE.MeshBasicMaterial({
   vertexColors:true,transparent:true,opacity:.52,depthWrite:false,
   depthTest:true,blending:THREE.AdditiveBlending,
   side:THREE.DoubleSide,toneMapped:false
  });
  this.mesh=new THREE.Mesh(this.geometry,poolMaterial);
  this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
  // A single stylized physical ceiling head for every potential fixture,
  // including dark and failed units. Instance colors convey supply state.
  const headGeometry=new THREE.BoxGeometry(1,1,1);
  const headMaterial=new THREE.MeshBasicMaterial({
   color:0xffffff,depthTest:true,toneMapped:false
  });
  enableLocalIlluminationMaterial(headMaterial,true);
  this.head=new THREE.InstancedMesh(headGeometry,headMaterial,FIXTURE_VISUAL_CAP);
  this.head.count=0;this.head.frustumCulled=false;
  this.head.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  this.shadeGeometry=new THREE.BufferGeometry();
  this.shadeGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(MAX_SHADE_VERTICES*3),3).setUsage(THREE.DynamicDrawUsage));
  this.shadeGeometry.setDrawRange(0,0);
  this.shadeMesh=new THREE.Mesh(this.shadeGeometry,new THREE.MeshBasicMaterial({
   color:0x02070b,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,toneMapped:false
  }));
  this.shadeMesh.frustumCulled=false;this.shadeMesh.renderOrder=1;this.shadeMesh.visible=false;
  scene.add(this.mesh,this.head,this.shadeMesh);
 }
 reset():void{
  this.lastVisuals=null;this.lastSession=null;this.descriptors.length=0;
  this.lastSeenRevision=-1;this.lastEvidence=null;
  this.geometry.setDrawRange(0,0);this.head.count=0;this.shadeGeometry.setDrawRange(0,0);this.shadeMesh.visible=false;
 }
 /** Render-only. Historical personal footage uses recorded fine ground
  * evidence, never a newly calculated current-time LOS result.
  */
 update(s:Session,omniscient:boolean,personal:boolean,
  evidence:ReadonlySet<string>|null,localLighting=false):void{
  const visuals=fixtureLightingVisuals(s);
  const visualsChanged=visuals!==this.lastVisuals;
  if(!visualsChanged&&this.lastSession===s&&
   this.lastSeenRevision===s.seenGroundRevision&&
   this.lastIntelMode===s.intel.mode&&
   this.lastOmniscient===omniscient&&this.lastPersonal===personal&&
   this.lastLocalLighting===localLighting&&
   this.lastEvidence===evidence)return;
  this.lastVisuals=visuals;this.lastSession=s;
  this.lastSeenRevision=s.seenGroundRevision;
  this.lastIntelMode=s.intel.mode;this.lastOmniscient=omniscient;
  this.lastPersonal=personal;this.lastLocalLighting=localLighting;this.lastEvidence=evidence;
  if(visualsChanged){
   this.descriptors.length=0;
   for(const f of visuals.fixtures)this.descriptors.push(detailAt(f));
  }
  const positions=this.geometry.getAttribute('position') as THREE.BufferAttribute;
  const colors=this.geometry.getAttribute('color') as THREE.BufferAttribute;
  let vertex=0,headIndex=0,fanCount=0;
  if(s.site?.electricalLayout){
   const required=visuals.fixtures.filter(f=>f.kind!=='daylight'&&!f.propertyExterior).length;
   if(required>this.headCapacity){
    this.headCapacity=Math.max(required,this.headCapacity*2);
    const old=this.head;
    this.head=new THREE.InstancedMesh(old.geometry,old.material,this.headCapacity);
    this.head.count=0;this.head.frustumCulled=false;this.head.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.remove(old);old.dispose();this.scene.add(this.head);
   }
  }
  const shade=!localLighting&&roomAwareLighting(s)?roomShadeOpacity(s.lightingMode,s.deploymentMinute):0;
  const shadePositions=this.shadeGeometry.getAttribute('position') as THREE.BufferAttribute;
  let shadeVertex=0;
  // Same architectural disclosure; no hidden fixture or power inference.
  // Historical personal film may shade only already recorded ground.
  if(shade>0&&s.site&&!personal)for(const room of s.site.rooms.slice(0,128)){
   if(spatialSurfaceState(s,'room',room.id,omniscient)==='unknown')continue;
   for(const tri of roomFloorTriangles(room))for(const p of tri){
    if(shadeVertex<MAX_SHADE_VERTICES)shadePositions.setXYZ(shadeVertex++,p.x,.16,p.y);
   }
  }
  this.shadeMesh.material.opacity=shade;
  this.shadeGeometry.setDrawRange(0,shadeVertex);
  this.shadeMesh.visible=shadeVertex>0;
  if(shadeVertex)shadePositions.needsUpdate=true;
  for(let i=0;i<visuals.fixtures.length;i++){
   const f=visuals.fixtures[i],detail=this.descriptors[i];
   const known=presentDecor(s,detail,omniscient,personal,evidence,
    ()=>false);
   const size=f.kind==='fluorescent'?[16,2.0,5]:
    f.kind==='worklight'?[10,3.2,9]:
    f.kind==='emergency'?[7,1.8,4]:f.kind==='street'?[10.5,1.05,6.6]:[8,1.4,8];
   if(f.kind!=='daylight'&&!f.propertyExterior&&headIndex<this.headCapacity){
    this.scratch.position.set(f.p.x,f.height??WALL_VISUAL_HEIGHT-5,f.p.y);
    this.scratch.scale.set(known?size[0]:0,known?size[1]:0,known?size[2]:0);
    this.scratch.rotation.set(0,0,0);this.scratch.updateMatrix();
    this.head.setMatrixAt(headIndex,this.scratch.matrix);
    this.head.setColorAt(headIndex++,this.tint.setHex(fixtureVisualColor(f)).multiplyScalar(f.intensity>0?.86:1));
   }
   if(!known||!f.intensity||fanCount>=LIGHT_VISUAL_CAP||f.footprint.length!==FIXTURE_POOL_RAYS+1)
    continue;
   fanCount++;
   // The center/ring/outer falloff represents the same quadratic drop as
   // illuminationAt(). A real opaque blocker truncates each outer ray.
   const r=this.tint.setHex(fixtureVisualColor(f));
   const color=[r.r*f.intensity,r.g*f.intensity,r.b*f.intensity];
   const center=f.p;
   const write=(p:{x:number;y:number},gain:number,height=.19)=>{
    positions.setXYZ(vertex,p.x,height,p.y);
    colors.setXYZ(vertex,color[0]*gain,color[1]*gain,color[2]*gain);
    vertex++;
   };
   for(let j=0;j<FIXTURE_POOL_RAYS;j++){
    const a=f.footprint[j+1],b=f.footprint[(j+1)%FIXTURE_POOL_RAYS+1];
    const nearA={x:center.x+(a.x-center.x)*.38,
     y:center.y+(a.y-center.y)*.38};
    const nearB={x:center.x+(b.x-center.x)*.38,
     y:center.y+(b.y-center.y)*.38};
    if(!localLighting){
     write(center,1.35);write(nearA,.44);write(nearB,.44);
     write(nearA,.44);write(a,0);write(b,0);
     write(nearA,.44);write(b,0);write(nearB,.44);
    }
    // Small source-centered glow in the existing additive draw, not an
    // image-wide blur or an extra per-light render pass. Respect head disclosure.
    if(f.kind!=='daylight'){
     const height=(f.height??WALL_VISUAL_HEIGHT-5)-1.5;
     const radius=Math.min(11,f.range*.075);
     const t=j*Math.PI*2/FIXTURE_POOL_RAYS,u=(j+1)*Math.PI*2/FIXTURE_POOL_RAYS;
     write(center,1.15,height);
     write({x:center.x+Math.cos(t)*radius,y:center.y+Math.sin(t)*radius},0,height);
     write({x:center.x+Math.cos(u)*radius,y:center.y+Math.sin(u)*radius},0,height);
    }
   }
  }
  this.head.count=headIndex;
  this.head.instanceMatrix.needsUpdate=true;
  if(this.head.instanceColor)this.head.instanceColor.needsUpdate=true;
  this.geometry.setDrawRange(0,vertex);
  if(vertex){positions.needsUpdate=true;colors.needsUpdate=true;}
 }
 dispose(scene:THREE.Scene):void{
  scene.remove(this.mesh,this.head,this.shadeMesh);
  this.shadeGeometry.dispose();this.shadeMesh.material.dispose();
  this.geometry.dispose();
  (this.mesh.material as THREE.Material).dispose();
  this.head.dispose();this.head.geometry.dispose();
  (this.head.material as THREE.Material).dispose();
 }
}
