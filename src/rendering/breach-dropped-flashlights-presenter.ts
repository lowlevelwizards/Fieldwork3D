/** C5 world props and fallback cones; no gameplay or disclosure writes.
 * Shared geometry/material, bounded by roster size; pooled across seeks. */
import * as THREE from 'three';
import type {Session,TeamActor} from '../breach-game.ts';
import {droppedFlashlightBeam,lightBeamFootprint,lightBeamBlockers} from '../equipment-weapon-light-beam.ts';
import {sessionWorldGeometry} from '../breach-world-context.ts';
import {windowCoveringSightSegments} from '../breach-window-covering-optics.ts';
export class DroppedFlashlightsPresenter{
 private readonly entries=new Map<string,{root:THREE.Group;beam:THREE.Mesh;key:string}>();
 private readonly body=new THREE.BoxGeometry(6,2,2);
 private readonly lens=new THREE.BoxGeometry(.8,2.5,2.5);
 private readonly dark=new THREE.MeshStandardMaterial({color:0x333b3c});
 private readonly lit=new THREE.MeshBasicMaterial({color:0xd8e8dc});
 private readonly off=new THREE.MeshStandardMaterial({color:0x687273});
 private readonly glow=new THREE.MeshBasicMaterial({color:0xd8e8dc,vertexColors:true,transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
 constructor(private readonly scene:THREE.Scene){}
 update(s:Session,localLighting:boolean,visible:(owner:TeamActor)=>boolean){
  const live=new Set<string>();let blockers:ReturnType<typeof lightBeamBlockers>|undefined;
  for(const owner of s.operators){
   const item=owner.droppedFlashlight;if(!item||!visible(owner))continue;live.add(owner.id);
   let e=this.entries.get(owner.id);
   if(!e){
    const root=new THREE.Group();root.name='dropped-flashlight:'+owner.id;
    root.add(new THREE.Mesh(this.body,this.dark));
    const lens=new THREE.Mesh(this.lens,this.lit);lens.name='lens';lens.position.x=3;root.add(lens);
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(90),3));
    const colors=new Float32Array(90);for(let i=0;i<10;i++)colors.set([1,1,1,0,0,0,0,0,0],i*9);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const beam=new THREE.Mesh(geo,this.glow);beam.frustumCulled=false;beam.renderOrder=4;
    this.scene.add(root,beam);e={root,beam,key:''};this.entries.set(owner.id,e);
   }
   e.root.visible=true;e.root.position.set(item.p.x,1.2,item.p.y);e.root.rotation.y=-item.heading;
   (e.root.getObjectByName('lens') as THREE.Mesh).material=item.on?this.lit:this.off;
   e.beam.visible=item.on&&!localLighting;
   if(!e.beam.visible)continue;
   const key=[item.p.x,item.p.y,item.heading,Math.floor(s.seconds*8),s.objectRevision].join('/');
   if(key===e.key)continue;e.key=key;
   blockers??=lightBeamBlockers(sessionWorldGeometry(s).walls,s.doors,s.coverState,windowCoveringSightSegments(s));
   const b=droppedFlashlightBeam(item),p=lightBeamFootprint(b.p,b.heading,blockers,b.range,b.halfAngle,11);
   const positions=e.beam.geometry.getAttribute('position') as THREE.BufferAttribute;
   for(let i=0;i<10;i++){const a=p[0],v=p[i+1],w=p[i+2];positions.setXYZ(i*3,a.x,.38,a.y);positions.setXYZ(i*3+1,v.x,.38,v.y);positions.setXYZ(i*3+2,w.x,.38,w.y);}
   positions.needsUpdate=true;
  }
  for(const [id,e] of this.entries)if(!live.has(id)){e.root.visible=false;e.beam.visible=false;e.key='';}
 }
 clear(){for(const e of this.entries.values()){this.scene.remove(e.root,e.beam);e.beam.geometry.dispose();}this.entries.clear();}
 dispose(){this.clear();this.body.dispose();this.lens.dispose();this.dark.dispose();this.lit.dispose();this.off.dispose();this.glow.dispose();}
}
