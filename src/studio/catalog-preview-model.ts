import type {Object3D} from 'three';
/** Borrow authored geometry/materials without changing the live attachment.
 * Only reveal the selected root; internal optional/alternate parts retain
 * their original visibility. Never use this for physical carry inspection. */
export function detachedCatalogModel(source:Object3D|null|undefined):Object3D|null{
 if(!source)return null;
 const model=source.clone(true);
 model.visible=true;
 model.position.set(0,0,0);
 model.quaternion.identity();
 model.updateMatrix();
 model.updateMatrixWorld(true);
 return model;
}
