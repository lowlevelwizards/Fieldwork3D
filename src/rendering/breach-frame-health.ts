/** Synchronous readback only at a new tactical view's first actual draw.
 * Sample rows of the default framebuffer before the browser composites it.
 * RGB variation, not average brightness: a genuinely dark map can pass.
 * The 2D floor plan remains the independent fallback if native 3D is blank.
 */
export function tacticalFramebufferReadable(gl:WebGL2RenderingContext):boolean{
 if(gl.isContextLost())return false;
 const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
 if(width<2||height<2)return false;
 const row=new Uint8Array(width*4);
 const lo=[255,255,255],hi=[0,0,0];
 for(const fraction of [.10,.22,.35,.48,.61,.74,.88]){
   gl.readPixels(0,Math.min(height-1,Math.floor(height*fraction)),width,1,
     gl.RGBA,gl.UNSIGNED_BYTE,row);
   for(let i=0;i<row.length;i+=4){
     for(let c=0;c<3;c++){
       lo[c]=Math.min(lo[c],row[i+c]);hi[c]=Math.max(hi[c],row[i+c]);
     }
     if(hi.some((v,c)=>v-lo[c]>=6))return true;
   }
 }
 return false;
}
