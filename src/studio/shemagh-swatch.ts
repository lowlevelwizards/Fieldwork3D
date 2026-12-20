import {shemaghWeaveTexture} from '../operator-d2-shemagh-v2.ts';
import type {ShemaghColor} from '../operator-shemagh-palette.ts';

/** Crop the open woven field, away from the hem and overlap. */
export function createShemaghSwatch(doc:Document,color:ShemaghColor,className:string):HTMLCanvasElement{
 const canvas=doc.createElement('canvas');
 const source=shemaghWeaveTexture(color).image;
 const density=source.width/64;
 canvas.width=24*density;canvas.height=12*density;
 canvas.className=className;canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');
 if(ctx){
  const sample=ctx.createImageData(canvas.width,canvas.height);
  for(let row=0;row<canvas.height;row++){
   // DataTexture rows increase upward; canvas rows go down.
   const start=((28*density-1-row)*source.width+8*density)*4;
   sample.data.set(source.data.subarray(start,start+canvas.width*4),row*canvas.width*4);
  }
  ctx.putImageData(sample,0,0);
 }
 return canvas;
}
