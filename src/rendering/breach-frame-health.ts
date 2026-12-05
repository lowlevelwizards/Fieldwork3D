/** Synchronous readback only at a new tactical view's first actual draw.
 * Sample rows of the default framebuffer before the browser composites it.
 * Require broad RGB contrast rather than absolute brightness, or a single
 * isolated silhouette. A genuinely dark map can still pass.
 */
export function tacticalFramebufferReadable(gl:WebGLRenderingContext|WebGL2RenderingContext):boolean{
 if(gl.isContextLost())return false;
 const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
 if(width<2||height<2)return false;
 const row=new Uint8Array(width*4);
 let reference:number[]|null=null,contrastingRows=0;
 for(const fraction of [.10,.22,.35,.48,.61,.74,.88]){
   gl.readPixels(0,Math.min(height-1,Math.floor(height*fraction)),width,1,
     gl.RGBA,gl.UNSIGNED_BYTE,row);
   if(!reference)reference=[row[0],row[1],row[2]];
   let different=0;
   for(let i=0;i<row.length;i+=4){
     if(Math.abs(row[i]-reference[0])>=6||Math.abs(row[i+1]-reference[1])>=6||
        Math.abs(row[i+2]-reference[2])>=6)different++;
   }
   if(different>=Math.max(2,Math.ceil(width*.02)))contrastingRows++;
   if(contrastingRows>=2)return !gl.isContextLost();
 }
 return false;
}
