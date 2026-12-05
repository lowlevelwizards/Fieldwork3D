import test from 'node:test';
import assert from 'node:assert/strict';
import {tacticalFramebufferReadable} from '../src/rendering/breach-frame-health.ts';
function gl(color,variation=0,lost=false){
 return {drawingBufferWidth:40,drawingBufferHeight:60,RGBA:6408,UNSIGNED_BYTE:5121,
  isContextLost:()=>lost,readPixels(_x,_y,w,_h,_format,_type,row){
   for(let i=0;i<w;i++){row.set([color+(i>15?variation:0),color,color,255],i*4);}
  }};
}
test('rejects black, uniform cleared background, and lost context',()=>{
 assert.equal(tacticalFramebufferReadable(gl(0)),false);
 assert.equal(tacticalFramebufferReadable(gl(28)),false);
 assert.equal(tacticalFramebufferReadable(gl(25,20,true)),false);
});
test('accepts real dark world contrast without requiring bright lighting',()=>{
 assert.equal(tacticalFramebufferReadable(gl(3,8)),true);
 assert.equal(tacticalFramebufferReadable(gl(100,10)),true);
});
test('does not treat a single uniform color or tiny quantization differences as geometry',()=>{
 assert.equal(tacticalFramebufferReadable(gl(30,2)),false);
});

test('isolated bright marker does not qualify as a playable world',()=>{
 const isolated=gl(20);
 isolated.readPixels=(_x,_y,w,_h,_format,_type,row)=>{
  for(let i=0;i<w;i++)row.set([20,20,20,255],i*4);
  row.set([200,200,200,255],20*4);
 };
 assert.equal(tacticalFramebufferReadable(isolated),false);
});
