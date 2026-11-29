/** Conservative perspective fit for a centered axis-aligned visible rig box.
 * No allocations or scene traversal; use cached bounds on resize/orbit. */
export const STUDIO_OVERVIEW_PITCH=Math.atan(.12);
export function studioFullViewDistance(x:number,y:number,z:number,azimuth:number,fov:number,aspect:number):number{
 const cx=Math.cos(azimuth),sz=Math.sin(azimuth),cp=Math.cos(STUDIO_OVERVIEW_PITCH),sp=Math.sin(STUDIO_OVERVIEW_PITCH);
 const v=Math.tan(fov*Math.PI/360),h=v*Math.max(.01,aspect);
 let required=0;
 for(let i=0;i<8;i++){
  const px=x*(i&1?.5:-.5),py=y*(i&2?.5:-.5),pz=z*(i&4?.5:-.5);
  const along=px*cx+pz*sz;
  const depth=along*cp+py*sp;
  const horizontal=-px*sz+pz*cx;
  const vertical=py*cp-along*sp;
  required=Math.max(required,depth+Math.abs(horizontal)/h,depth+Math.abs(vertical)/v);
 }
 return Math.max(1,required*1.12);
}
