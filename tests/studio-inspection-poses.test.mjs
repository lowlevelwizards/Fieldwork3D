import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INSPECTION_POSES,inspectionPose,inspectionPoseFrame} from '../src/operator-inspection-poses.ts';
test('inspection defaults preserve existing preview and reject unknown poses',()=>{
 assert.equal(new Set(INSPECTION_POSES.map(p=>p.id)).size,INSPECTION_POSES.length);
 assert.equal(inspectionPose('unknown'),undefined);
 assert.deepEqual(inspectionPoseFrame('low',true),{posture:'stand',handlingOverride:'low',unarmedPreview:false});
 assert.deepEqual(inspectionPoseFrame('crouch',false),{posture:'crouch',handlingOverride:'low',unarmedPreview:true});
});
test('thumbnail capture is stable across player inspection poses',()=>{
 for(const pose of INSPECTION_POSES)assert.deepEqual(inspectionPoseFrame(pose.id,false,true,true),{posture:'stand',handlingOverride:'low',unarmedPreview:false});
});
