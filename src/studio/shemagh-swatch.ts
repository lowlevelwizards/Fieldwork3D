import {shemaghWeaveTexture} from '../operator-d2-shemagh-v2.ts';
import type {ShemaghColor} from '../operator-shemagh-palette.ts';

/** Crop the open woven field, away from the hem and overlap. */
export function createShemaghSwatch(doc:Document,color:ShemaghColor,className:string):HTMLCanvasElement{
 const canvas=doc.createElement('canvas');
 canvas.width=24;canvas.height=12;
 canvas.className=className;canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 if(ctx){
  const source=shemaghWeaveTexture(color).image;
  const sample=ctx.createImageData(canvas.width,canvas.height);
  for(let row=0;row<canvas.height;row++){
   // DataTexture rows increase upward; canvas rows go down.
   const start=((27-row)*source.width+8)*4;
   sample.data.set(source.data.subarray(start,start+canvas.width*4),row*canvas.width*4);
  }
  ctx.putImageData(sample,0,0);
 }
 return canvas;
}
