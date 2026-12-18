/** OV-08–10 / OV-12: legible miniature props mounted on the *existing*
 * equipped containers. No new gameplay inventory, collision or hand sockets. */
import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {EquipmentLoadout} from './equipment-loadouts.ts';
import {mapBoxPixelUV} from './rendering/pixel-materials.ts';
import {consolidateVisualGroup} from './operator-visual-mesh-merge.ts';
import {bakeGearGeometryAO} from './operator-baked-gear-ao.ts';

type ToolType='utility-camera'|'utility-light'|'utility-breach'|'utility-pry'|'utility-cutter'|'utility-wedge';
export type OperatorEquipmentDetails={
 tools:Record<ToolType,THREE.Group>;
 medicalMark:THREE.Group;traumaHardware:THREE.Group;webLight:THREE.Group;
 ensureWebLight:()=>void;
 radioTrim:THREE.Group;flashHardware:THREE.Group;smokeHardware:THREE.Group;
};
const box=(parent:THREE.Object3D,m:THREE.Material,
 x:number,y:number,z:number,w:number,h:number,d:number)=>{
 const geometry=mapBoxPixelUV(new THREE.BoxGeometry(w,h,d),w,h,d);
 bakeGearGeometryAO(geometry,m);
 const obj=new THREE.Mesh(geometry,m);
 obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;
 parent.add(obj);return obj;
};
const cylinder=(parent:THREE.Object3D,m:THREE.Material,
 x:number,y:number,z:number,rad:number,length:number,sides=7)=>{
 const obj=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,length,sides),m);
 obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;
 parent.add(obj);return obj;
};
const group=(parent:THREE.Object3D)=>{
 const g=new THREE.Group();parent.add(g);return g;
};
export function createOperatorEquipmentDetails(medical:THREE.Mesh,
 radio:THREE.Mesh,flash:THREE.Mesh,tool:THREE.Mesh,
 fabric:THREE.Material,dark:THREE.Material,steel:THREE.Material):OperatorEquipmentDetails{
 const mark=new THREE.MeshStandardMaterial({color:0xc2bb9d,roughness:1,flatShading:true});
 const red=new THREE.MeshStandardMaterial({color:0x986959,roughness:1,flatShading:true});
 const medicalMark=group(medical);
 // A visible fabric first-aid patch, deliberately made of chunky pixels.
 box(medicalMark,mark,1.75,0,0,.2,2.4,2.5);
 box(medicalMark,red,1.9,0,0,.25,1.65,.46);
 box(medicalMark,red,1.9,0,0,.25,.46,1.65);
 box(medicalMark,dark,1.65,1.65,0,.45,.38,3.0);
 // L2.9A: a single chunky top flap and short pull tabs make the compact
 // first-aid pouch read as a real carried kit instead of a flat sticker.
 box(medicalMark,fabric,1.63,1.9,0,.44,.67,3.05);
 for(const z of [-1.15,1.15])
  box(medicalMark,dark,1.85,2.21,z,.38,.55,.50);
 const traumaHardware=group(medical);
 for(const z of [-1.45,1.45])
  box(traumaHardware,dark,0,2.25,z,.9,1.55,.65);
 box(traumaHardware,fabric,-.3,-1.8,0,2.0,.5,3.0);
 // The trauma kit visibly carries one strapped roll above the enlarged bag.
 // This is art only: medical supply and treatment remain simulation-owned.
 const traumaRoll=cylinder(traumaHardware,dark,1.0,2.65,0,1.08,3.8,8);
 traumaRoll.rotation.x=Math.PI/2;
 box(traumaHardware,mark,2.08,2.65,0,.35,1.65,.70);
 // Optional chest-mounted light; unequipped rigs retain the cold mesh
 // signature. Construct once on first use, then reuse for appearance changes.
 const webLight=group(radio);webLight.visible=false;
 const ensureWebLight=()=>{
  if(webLight.children.length)return;
  box(webLight,dark,1.9,0,0,1.7,4.6,1.8);
  box(webLight,steel,2.65,1.7,0,1.5,1.6,1.9);
  box(webLight,mark,3.44,1.7,0,.18,1.2,1.35);
  box(webLight,fabric,2.7,-.8,0,.32,.8,2.05);
  consolidateVisualGroup(webLight);
 };
 const radioTrim=group(radio);
 cylinder(radioTrim,dark,-.45,4.1,0,.33,6.5,6);
 box(radioTrim,mark,1.85,1.15,0,.2,1.2,1.5);
 box(radioTrim,dark,1.9,-1.25,0,.25,.8,1.8);
 const flashHardware=group(flash);
 cylinder(flashHardware,dark,0,2.8,0,1.45,.75,8);
 box(flashHardware,mark,0,3.35,0,2.5,.45,.45);
 box(flashHardware,dark,0,2.15,1.2,.65,2.1,.35);
 const smokeHardware=group(flash);
 const stripe=new THREE.MeshStandardMaterial({
  color:0xb5a27c,roughness:.95,flatShading:true});
 cylinder(smokeHardware,stripe,0,.5,0,1.34,.85,8);
 cylinder(smokeHardware,dark,0,2.9,0,1.32,.65,8);
 box(smokeHardware,mark,0,3.4,0,2.4,.38,.5);
 const tools={
  'utility-light':group(tool),
  'utility-breach':group(tool),
  'utility-pry':group(tool),
  'utility-camera':group(tool),
  'utility-cutter':group(tool),
  'utility-wedge':group(tool)
 } satisfies Record<ToolType,THREE.Group>;
 // Chunky fictional inspection device; the visual does not implement optics.
 box(tools['utility-camera'],dark,0,0,0,2.4,3.6,1.8);
 box(tools['utility-camera'],fabric,0,1.4,.95,1.9,1.1,.5);
 // A short flashlight with a readable lens.
 const light=cylinder(tools['utility-light'],dark,0,0,0,1.1,6.2);
 light.rotation.z=Math.PI/2;
 const lens=cylinder(tools['utility-light'],mark,3.25,0,0,1.15,.6);
 lens.rotation.z=Math.PI/2;
 // Ram: sturdy short steel body and two side grips.
 const ram=cylinder(tools['utility-breach'],steel,0,0,0,1.25,11,7);
 ram.rotation.z=Math.PI/2;
 for(const x of [-2.6,2.6])
  box(tools['utility-breach'],dark,x,2.1,0,.8,3.7,1.0);
 box(tools['utility-breach'],dark,5.6,0,0,.85,3.15,3.15);
 // Pry bar: long steel shaft with a distinct hooked jaw.
 box(tools['utility-pry'],steel,0,0,0,10.5,.9,.85);
 box(tools['utility-pry'],steel,5.0,.8,0,.9,2.2,1.1);
 box(tools['utility-pry'],dark,-3.0,0,0,3,.98,.98);
 // Bolt cutters: paired handles and separated angular jaws.
 for(const z of [-.9,.9]){
  const handle=box(tools['utility-cutter'],dark,-2.6,-.6,z,7,.8,.8);
  handle.rotation.y=z>0?-.10:.10;
  const jaw=box(tools['utility-cutter'],steel,2.0,.2,z*.48,4.4,.8,.8);
  jaw.rotation.y=z>0?-.24:.24;
 }
 box(tools['utility-cutter'],steel,1,0,0,1.4,1.8,1.4);
 // A pair of small wedge-shaped modules, strapped as a single package.
 for(const z of [-.9,.9]){
  const wedge=box(tools['utility-wedge'],fabric,0,0,z,4.0,1.4,1.2);
  wedge.rotation.z=-.16;
 }
 for(const g of [medicalMark,traumaHardware,radioTrim,flashHardware,
  smokeHardware,...Object.values(tools)])
  consolidateVisualGroup(g);
 for(const g of Object.values(tools))g.visible=false;
 return {tools,webLight,ensureWebLight,medicalMark,traumaHardware,radioTrim,flashHardware,smokeHardware};
}
export function updateOperatorEquipmentDetails(
 d:OperatorEquipmentDetails,slots:EquipmentLoadout['slots']|undefined,
 showFlashes?:boolean,showSmoke?:boolean){
 const chosen=slots?.utility==='utility-ir'?'utility-light':slots?.utility??'utility-radio';
 for(const [id,obj] of Object.entries(d.tools))obj.visible=chosen===id;
 d.medicalMark.visible=slots?.medical==='medical-basic'||
  slots?.medical==='medical-trauma'||!slots;
 d.traumaHardware.visible=slots?.medical==='medical-trauma';
 d.radioTrim.visible=chosen==='utility-radio';
 d.webLight.visible=chosen==='utility-web-light';
 if(d.webLight.visible)d.ensureWebLight();
 d.flashHardware.visible=showFlashes??(slots?.tactical==='tactical-flash'||!slots);
 d.smokeHardware.visible=showSmoke??slots?.tactical==='tactical-smoke';
}

/** Lazy, bounded additional canisters. The default one-canister rig keeps
 * exactly the same cold mesh/UV/normal signature as the E6.7 baseline.
 * Only appearance changes requesting >1 flashes incur extra allocations;
 * no per-frame creation or independent animation/collision updates.
 */
export function ensureRigFlashCanisters(r:OperatorRig,count:number):void{
 const needed=Math.max(1,Math.min(4,Math.floor(count)));
 if(r.flashCanisters.length>=needed)return;
 const original=r.flashCanisters[1]?.children[0];
 const capGeometry=original instanceof THREE.Mesh?
  original.geometry:new THREE.CylinderGeometry(1.43,1.43,.8,8);
 for(let i=r.flashCanisters.length;i<needed;i++){
  const canister=new THREE.Mesh(r.flashCanister.geometry,r.weaponSteel);
  canister.name='fieldwork-carried-flash-'+i;
  canister.castShadow=true;canister.receiveShadow=true;
  canister.visible=false;r.hip.add(canister);
  const cap=new THREE.Mesh(capGeometry,r.weaponDark);
  cap.position.y=2.85;cap.castShadow=true;
  canister.add(cap);r.flashCanisters.push(canister);
 }
}

/** Only wedge-equipped rigs allocate physical pieces; default rigs retain the
 * exact original E6.7 geometry/mesh signature and no new animation work.
 */
export function ensureRigWedgeMeshes(r:OperatorRig,count:number):void{
 const needed=Math.max(0,Math.min(4,Math.floor(count)));
 if(r.wedgeMeshes.length>=needed)return;
 const geometry=r.wedgeMeshes[0]?.geometry??
  new THREE.BoxGeometry(3.9,1.45,1.5);
 for(let i=r.wedgeMeshes.length;i<needed;i++){
  const wedge=new THREE.Mesh(geometry,r.gearMaterial);
  wedge.name='fieldwork-carried-wedge-'+i;
  wedge.rotation.z=-.19;wedge.castShadow=true;wedge.receiveShadow=true;
  wedge.visible=false;r.hip.add(wedge);r.wedgeMeshes.push(wedge);
 }
}

/** Up to six individually countable flex cuff pairs; no mesh is created
 * on an empty/default loadout or during repeated pose evaluation.
 */
export function ensureRigFlexCuffMeshes(r:OperatorRig,count:number):void{
 const needed=Math.max(0,Math.min(6,Math.floor(count)));
 if(r.cuffMeshes.length>=needed)return;
 const geometry=r.cuffMeshes[0]?.geometry??
  new THREE.TorusGeometry(1.4,.29,3,6);
 for(let i=r.cuffMeshes.length;i<needed;i++){
  const cuff=new THREE.Mesh(geometry,r.weaponDark);
  cuff.name='fieldwork-carried-flex-cuff-'+i;
  cuff.rotation.x=Math.PI*.5;cuff.castShadow=false;
  cuff.visible=false;r.hip.add(cuff);r.cuffMeshes.push(cuff);
 }
}

