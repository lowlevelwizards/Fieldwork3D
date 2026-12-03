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

test('standalone pistol thumbnail is keyed by model and visible finish, not wearer, primary, holster or spare magazines',()=>{
 const recipe={model:'glock-g19-gen3',customization:{finish:'factory'},holster:'belt-right',spares:['belt']};
 const target={kind:'gear',slot:'primary',itemId:'primary-rifle',secondaryPreview:recipe};
 const first=studioThumbnailKey('rook',target);
 assert.equal(first,studioThumbnailKey('moss',{...target,itemId:'primary-smg',secondaryPreview:{...recipe,holster:'belt-left',spares:[]}}));
 assert.notEqual(first,studioThumbnailKey('rook',{...target,secondaryPreview:{...recipe,customization:{finish:'coyote'}}}));
 assert.notEqual(first,studioThumbnailKey('rook',{...target,secondaryPreview:{...recipe,model:'glock-g26'}}));
});

test('full operator snapshots are independent of the live selection but include the explicit outfit',()=>{const target={kind:'operator',appearanceSeed:1,weapon:'carbine',equipment:{slots:{head:'a'}},magazines:[]};assert.equal(studioThumbnailKey('live-a',target),studioThumbnailKey('live-b',target));assert.notEqual(studioThumbnailKey('live-a',target),studioThumbnailKey('live-a',{...target,equipment:{slots:{head:'b'}}}));});

test('appearance-only sidearm family cards have distinct cache keys independent of the operator',()=>{const target={kind:'gear',slot:'primary',itemId:'primary-carbine',sidearmReference:'beretta-m9'};assert.equal(studioThumbnailKey('a',target),studioThumbnailKey('b',target));assert.notEqual(studioThumbnailKey('a',target),studioThumbnailKey('a',{...target,sidearmReference:'beretta-m9a3'}));});
