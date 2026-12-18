import * as THREE from 'three';
import type {LaserMode} from '../equipment-laser-device.ts';
import {LASER_GAME_TINT,type LaserGameTrace} from './breach-laser-game-trace.ts';
type Cue={line:THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>;dot:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>};
/** One pooled two-vertex line and dot per disclosed active device. */
export class LaserCuePresenter{
 private entries=new Map<string,Cue>();
 constructor(private scene:THREE.Scene){}
 begin(){for(const c of this.entries.values()){c.line.visible=false;c.dot.visible=false;}}
 show(id:string,t:LaserGameTrace,mode:LaserMode){
  let c=this.entries.get(id);
  if(!c){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
   const p=new THREE.BufferGeometry();p.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3),3));
   const line=new THREE.Line(g,new THREE.LineBasicMaterial({transparent:true,opacity:.23,depthWrite:false}));
   const dot=new THREE.Points(p,new THREE.PointsMaterial({size:3,sizeAttenuation:false,transparent:true,opacity:.85,depthWrite:false}));
   line.frustumCulled=false;dot.frustumCulled=false;this.scene.add(line,dot);c={line,dot};this.entries.set(id,c);
  }
  const a=c.line.geometry.getAttribute('position') as THREE.BufferAttribute,b=c.dot.geometry.getAttribute('position') as THREE.BufferAttribute;
  a.setXYZ(0,t.start.x,t.height,t.start.y);a.setXYZ(1,t.end.x,t.endHeight??t.height,t.end.y);a.needsUpdate=true;
  b.setXYZ(0,t.end.x,t.endHeight??t.height,t.end.y);b.needsUpdate=true;
  c.line.material.color.set(LASER_GAME_TINT[mode]);c.dot.material.color.set(LASER_GAME_TINT[mode]);c.line.visible=true;c.dot.visible=true;
 }
 clear(){for(const c of this.entries.values()){this.scene.remove(c.line,c.dot);c.line.geometry.dispose();c.line.material.dispose();c.dot.geometry.dispose();c.dot.material.dispose();}this.entries.clear();}
 dispose(){this.clear();}
}
