import {MAX_DRY_WEAPON_BYTES,MAX_AUDIO_PREWARM_CUES,renderPlaybackMaster} from './sound-synth.ts';
import type {WeaponPrewarmRequest,WeaponPrewarmResponse} from './sound-weapon-prewarm.ts';
const scope=self as unknown as {
 onmessage:((event:MessageEvent<WeaponPrewarmRequest>)=>void)|null;
 postMessage:(data:WeaponPrewarmResponse,transfer?:Transferable[])=>void;
};
scope.onmessage=({data:{sampleRate,tasks}})=>{
 for(const task of tasks.slice(0,MAX_AUDIO_PREWARM_CUES)){
  // A bad pack entry or unusually long sample has the normal playback
  // fallback; it does not stop other eligible cues in the same batch.
  try{
   const samples=renderPlaybackMaster(task.id,task.settings,sampleRate,task.tactile);
   if(!samples.length||samples.byteLength>MAX_DRY_WEAPON_BYTES)continue;
   scope.postMessage({kind:'ready',key:task.key,samples},[samples.buffer]);
  }catch{}
 }
 scope.postMessage({kind:'done'});
};
