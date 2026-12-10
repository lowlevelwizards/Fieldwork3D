import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {pageSlice} from '../src/ui/campaign/presentation.ts';
import {resolveCampaignPortraitTarget,targetFor} from '../src/ui/campaign/portrait-target.ts';
import {studioThumbnailKey} from '../src/studio/thumbnail-cache.ts';
test('CXR7 shared pagination is bounded, immutable and handles empty lists',()=>{
 const items=Array.from({length:17},(_,i)=>i);
 assert.deepEqual(pageSlice(items,99,8),{page:2,pages:3,items:[16]});
 assert.deepEqual(pageSlice(items,-1,8).items,items.slice(0,8));
 assert.deepEqual(pageSlice([],9,8),{page:0,pages:1,items:[]});
 assert.equal(pageSlice(items,NaN,8).page,0);
 assert.equal(items.length,17);
});
test('CXR7 preview targets are committed, explicit and unknown assets do not become portraits',()=>{
 const c=newDispatchPatrolCareer(812),p=c.operators[0],raw=JSON.stringify(c);
 assert.deepEqual(resolveCampaignPortraitTarget(p,{}),targetFor(p,false));
 assert.deepEqual(resolveCampaignPortraitTarget(p,{campaignPortraitFrame:'full'}),targetFor(p,true));
 assert.deepEqual(resolveCampaignPortraitTarget(p,{campaignAsset:'ammo'}),{kind:'magazine'});
 assert.equal(resolveCampaignPortraitTarget(p,{campaignAsset:'unknown-asset'}),null);
 assert.equal(resolveCampaignPortraitTarget(p,{campaignAsset:'issued-primary'}),null);
 const pistol=resolveCampaignPortraitTarget(p,{campaignAsset:'sidearm:glock-g19-gen3'});
 assert.equal(pistol.secondaryPreview.model,'glock-g19-gen3');
 assert.equal(studioThumbnailKey('a',pistol),studioThumbnailKey('b',pistol));
 assert.equal(JSON.stringify(c),raw);
});
