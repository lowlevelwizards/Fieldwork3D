import test from 'node:test';import assert from 'node:assert/strict';
import {studioThumbnailKey,readStudioThumbnail,rememberStudioThumbnail} from '../src/studio/thumbnail-cache.ts';
test('returning to an identical visual snapshot reuses the image; changed wardrobe or operator cannot',()=>{
 const cache=new Map(),target={kind:'gear',slot:'head',itemId:'head-helmet'};
 const first=studioThumbnailKey('rook:tan',target);rememberStudioThumbnail(cache,first,'image',3);
 assert.equal(readStudioThumbnail(cache,studioThumbnailKey('rook:tan',target)),'image');
 assert.equal(readStudioThumbnail(cache,studioThumbnailKey('rook:green',target)),undefined);
 assert.equal(readStudioThumbnail(cache,studioThumbnailKey('moss:tan',target)),undefined);
});
test('bounded LRU preserves recently revisited thumbnails',()=>{
 const cache=new Map();for(const k of ['a','b','c'])rememberStudioThumbnail(cache,k,k,3);
 readStudioThumbnail(cache,'a');rememberStudioThumbnail(cache,'d','d',3);
 assert.deepEqual([...cache.keys()],['c','a','d']);
});
