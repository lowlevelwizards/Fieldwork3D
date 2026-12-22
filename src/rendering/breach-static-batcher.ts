/** P6.1: Conservative static-box instancing across individually visible
 * decorative props and fixed door frames.
 *
 * Owner-level visibility is preserved by hiding only that owner's instances.
 * Moving leaves, thresholds, glass, wear overlays, cutaway walls, animated
 * furniture and non-shared geometries are NEVER collected.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {VisibleInstanceSlots} from './visible-instance-slots.ts';

type Candidate={owner:THREE.Object3D;
  mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  parent:THREE.Object3D;matrix:THREE.Matrix4};
type Batch={mesh:THREE.InstancedMesh;slots:VisibleInstanceSlots};
type FacadePart={owner:THREE.Object3D;parent:THREE.Object3D;mesh:THREE.Mesh;start:number;count:number};
type FacadeBatch={mesh:THREE.Mesh;parts:FacadePart[];
 source:Uint16Array|Uint32Array;visible:boolean[]};

type Instance={batch:Batch;index:number;matrix:THREE.Matrix4;visible:boolean};
export class StaticSceneBatches{
  private readonly eligible:Candidate[]=[];
  private readonly owners=new Map<THREE.Object3D,Instance[]>();
  private readonly batches:Batch[]=[];
  private readonly facades:FacadeBatch[]=[];
  originalMeshes=0;
  instancedMeshes=0;
  drawCallsAvoided=0;
  /** Only direct, opaque, simple boxes from explicitly approved ownership
   * domains. Full world matrices are captured before detaching the meshes. */
  collect(owner:THREE.Object3D,parent:THREE.Object3D,
      sharedGeometries:ReadonlySet<THREE.BufferGeometry>,
      exclude:ReadonlySet<THREE.Object3D>=new Set()){
    for(const child of [...parent.children]){
      if(!(child instanceof THREE.Mesh)||
         child instanceof THREE.InstancedMesh||
         exclude.has(child)||!child.visible||
         child.children.length||child.userData.patinaMaterial||
         child.customDepthMaterial||child.customDistanceMaterial||
         !(child.material instanceof THREE.MeshStandardMaterial)||
         child.material.transparent||!sharedGeometries.has(child.geometry))continue;
      this.eligible.push({owner,parent,
        mesh:child as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>,
        matrix:child.matrixWorld.clone()});
    }
  }
  flush(root:THREE.Object3D){
    const groups=new Map<string,Candidate[]>();
    for(const candidate of this.eligible){
      const mesh=candidate.mesh;
      const key=[mesh.geometry.uuid,mesh.material.uuid,
        mesh.castShadow,mesh.receiveShadow,mesh.renderOrder,
        mesh.layers.mask].join('/');
      const entries=groups.get(key)??[];
      entries.push(candidate);groups.set(key,entries);
    }
    for(const entries of groups.values()){
      if(entries.length<2)continue;
      const example=entries[0].mesh;
      const mesh=new THREE.InstancedMesh(example.geometry,
        example.material as THREE.Material,entries.length);
      mesh.castShadow=example.castShadow;
      mesh.receiveShadow=example.receiveShadow;
      mesh.renderOrder=example.renderOrder;
      mesh.layers.mask=example.layers.mask;
      mesh.frustumCulled=false; // disclosure changes the dense instance prefix
      const batch:Batch={mesh,slots:new VisibleInstanceSlots(mesh,entries.length)};
      for(const [index,entry] of entries.entries()){
        const active=entry.owner.visible;
        batch.slots.set(index,entry.matrix,active);
        const instances=this.owners.get(entry.owner)??[];
        instances.push({batch,index,matrix:entry.matrix,visible:active});
        this.owners.set(entry.owner,instances);
        entry.parent.remove(entry.mesh);
      }
      root.add(mesh);
      this.batches.push(batch);
      this.originalMeshes+=entries.length;this.instancedMeshes++;
    }
    this.drawCallsAvoided=this.originalMeshes-this.instancedMeshes;
    this.eligible.length=0;
  }
  /** Pack residual opaque W5 facade pieces sharing a material. Unlike
   * identical-box instancing, this accepts different authored shapes.
   * Only fixed frames qualify; glass, coverings, door leaves and tools
   * remain in their original independent presentation owners. */
  packOpaqueFacades(root:THREE.Object3D,owners:readonly {
    owner:THREE.Object3D;parent:THREE.Object3D;exclude?:ReadonlySet<THREE.Object3D>
  }[]):void{
    root.updateWorldMatrix(true,true);
    const rootInverse=root.matrixWorld.clone().invert();
    const groups=new Map<string,FacadePart[]>();
    for(const {owner,parent,exclude} of owners){
      for(const node of parent.children){
        if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||
           node instanceof THREE.SkinnedMesh||!node.visible||node.children.length||
           exclude?.has(node)||node.userData.fogFacade!==true||
           node.userData.fieldworkTransparencyRole!=='opaque'||
           node.customDepthMaterial||node.customDistanceMaterial||
           node.geometry.drawRange.start!==0||node.geometry.drawRange.count!==Infinity||
           !node.geometry.index||Object.keys(node.geometry.morphAttributes).length||
           !(node.material instanceof THREE.MeshStandardMaterial)||
           node.material.transparent||node.material.opacity!==1||
           !node.material.depthTest||!node.material.depthWrite||
           node.material.alphaTest!==0||node.material.alphaHash||
           node.material.blending!==THREE.NormalBlending||
           node.matrixWorld.determinant()<=0)continue;
        const schema=Object.keys(node.geometry.attributes).sort().map(name=>{
          const a=node.geometry.getAttribute(name);
          return [name,a.itemSize,a.normalized,a.array.constructor.name].join(':');
        }).join(',');
        const key=[node.material.uuid,node.castShadow,node.receiveShadow,
          node.renderOrder,node.layers.mask,schema].join('/');
        const parts=groups.get(key)??[];
        parts.push({owner,parent,mesh:node,start:0,count:node.geometry.index.count});
        groups.set(key,parts);
      }
    }
    const archives=new Map<THREE.Object3D,THREE.Group>();
    for(const parts of groups.values()){
      if(parts.length<2||new Set(parts.map(p=>p.owner)).size<2)continue;
      const clones=parts.map(p=>p.mesh.geometry.clone().applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(rootInverse,p.mesh.matrixWorld)));
      const geometry=mergeGeometries(clones,false);
      for(const clone of clones)clone.dispose();
      if(!geometry?.index)continue;
      const index=geometry.index;
      if(!(index.array instanceof Uint16Array||index.array instanceof Uint32Array)){
        geometry.dispose();continue;
      }
      let start=0;
      for(const part of parts){part.start=start;start+=part.count;}
      const source=index.array.slice();
      index.setUsage(THREE.DynamicDrawUsage);
      const first=parts[0].mesh;
      const mesh=new THREE.Mesh(geometry,first.material);
      mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
      mesh.layers.mask=first.layers.mask;mesh.renderOrder=first.renderOrder;
      mesh.frustumCulled=false;mesh.userData.fieldworkDrawFamily='static-facade-batch';
      mesh.userData.fieldworkTransparencyRole='opaque';
      for(const part of parts){
        const parent=part.mesh.parent!;
        let archive=archives.get(parent);
        if(!archive){
          archive=new THREE.Group();archive.visible=false;
          archive.name='static-facade-batch-sources';parent.add(archive);
          archives.set(parent,archive);
        }
        // Keep source geometry reachable for the existing site disposer.
        archive.add(part.mesh);
      }
      root.add(mesh);
      this.facades.push({mesh,parts,source,visible:[]});
    }
    this.syncOpaqueFacades();
  }
  /** Owner visibility remains authoritative. Compact the index buffer only
   * when an owner is revealed/hidden (including replay seeks), never on
   * ordinary unchanged frames. No hidden geometry is submitted. */
  syncOpaqueFacades():void{
    for(const batch of this.facades){
      const {mesh,parts,source,visible}=batch;
      let changed=false;
      for(let i=0;i<parts.length;i++){
        const next=parts[i].owner.visible&&parts[i].parent.visible;
        if(visible[i]!==next){visible[i]=next;changed=true;}
      }
      if(!changed)continue;
      const index=mesh.geometry.index!,target=index.array as Uint16Array|Uint32Array;
      let count=0;
      for(let i=0;i<parts.length;i++)if(visible[i]){
        const part=parts[i];
        target.set(source.subarray(part.start,part.start+part.count),count);
        count+=part.count;
      }
      mesh.geometry.setDrawRange(0,count);mesh.visible=count>0;
      index.needsUpdate=true;
    }
  }
  setVisible(owner:THREE.Object3D,visible:boolean){
    const instances=this.owners.get(owner);
    if(!instances)return;
    for(const instance of instances){
      if(instance.visible===visible)continue;
      instance.visible=visible;
      const batch=instance.batch;
      batch.slots.set(instance.index,instance.matrix,visible);
    }
  }
  stats(){return {original:this.originalMeshes,instances:this.instancedMeshes,
    avoided:this.drawCallsAvoided};}
  clear(){
    for(const {mesh} of this.facades){
      mesh.parent?.remove(mesh);mesh.geometry.dispose();
    }
    this.facades.length=0;
    for(const batch of this.batches){
      batch.mesh.parent?.remove(batch.mesh);
      // InstancedMesh owns an independent GPU instance buffer. Detaching it
      // from the graph does not release that allocation on a site swap.
      // This signals disposal WITHOUT disposing shared box geometry/material.
      batch.mesh.dispose();
    }
    this.batches.length=0;this.eligible.length=0;this.owners.clear();
    this.originalMeshes=0;this.instancedMeshes=0;this.drawCallsAvoided=0;
  }
}
