import type {SoundPack,SoundSettings} from './sound-catalog.ts';
import {dryWeaponMasterKey,hasDryWeaponMaster,MAX_DRY_WEAPON_BYTES,MAX_AUDIO_PREWARM_CUES,
 packPlaybackSettings,rememberDryWeaponMaster,usesTactileSound} from './sound-synth.ts';

export const PLANNING_AUDIO_SAMPLE_RATE=48_000;
export const MAX_WEAPON_PREWARM_CUES=4;
export const COMMON_AUDIO_PREWARM_IDS=['movement.boot','impacts.body_hit','equipment.reload','doors.close'] as const;
export {MAX_AUDIO_PREWARM_CUES};
export type WeaponMasterTask={key:string;id:string;settings:SoundSettings;tactile:boolean};
export type WeaponPrewarmRequest={sampleRate:number;tasks:WeaponMasterTask[]};
export type WeaponPrewarmResponse={kind:'ready';key:string;samples:Float32Array}|{kind:'done'};
type WorkerPort=Pick<Worker,'onerror'|'onmessage'|'onmessageerror'|'postMessage'|'terminate'>;
export type CreateWeaponWarmWorker=()=>WorkerPort|null;
const createWorker:CreateWeaponWarmWorker=()=>typeof Worker==='undefined'?null:
 new Worker(new URL('./sound-weapon-prewarm-worker.ts',import.meta.url),{type:'module'});

export function weaponWarmTasks(pack:SoundPack,ids:readonly string[],
 sampleRate:number,liveTactile:boolean):WeaponMasterTask[]{
 const tasks:WeaponMasterTask[]=[];
 let weapons=0;
 if(!Number.isInteger(sampleRate)||sampleRate<8_000||sampleRate>96_000)return tasks;
 for(const id of new Set(ids)){
  const weapon=id.startsWith('weapons.');
  if(weapon?weapons>=MAX_WEAPON_PREWARM_CUES:
    !COMMON_AUDIO_PREWARM_IDS.some(common=>common===id))continue;
  const settings=packPlaybackSettings(pack,id);
  if(!settings)continue;
  const tactile=usesTactileSound(id,liveTactile);
  const key=dryWeaponMasterKey(id,settings,sampleRate,tactile);
  if(hasDryWeaponMaster(key))continue;
  tasks.push({key,id,settings,tactile});
  if(weapon)weapons++;
  if(tasks.length>=MAX_AUDIO_PREWARM_CUES)break;
 }
 return tasks;
}

/** Planning only; failure and cancellation fall back to exact playback.
 * No AudioContext is created, armed, resumed, or fed dummy sounds here. */
export function createWeaponAudioPrewarm(makeWorker=createWorker){
 let active:WorkerPort|null=null,key='',failed=false;
 function retire(){
  if(!active)return;
  const worker=active;active=null;
  worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;
  worker.terminate();
 }
 function cancel(){retire();key='';}
 function start(pack:SoundPack,ids:readonly string[],sampleRate:number,liveTactile:boolean){
  if(failed)return;
  // Repeated planning calls cannot retry or fork this batch.
  const signature=JSON.stringify([sampleRate,liveTactile,ids,
   ids.map(id=>packPlaybackSettings(pack,id))]);
  if(signature===key)return;
  cancel();key=signature;
  const tasks=weaponWarmTasks(pack,ids,sampleRate,liveTactile);
  if(!tasks.length)return;
  try{
   const worker=makeWorker();if(!worker){failed=true;return;}
   active=worker;
   const pending=new Set(tasks.map(task=>task.key));
   worker.onmessage=({data}:MessageEvent<WeaponPrewarmResponse>)=>{
    if(active!==worker)return;
    if(data?.kind==='done'){retire();return;}
    if(data?.kind!=='ready'||!pending.delete(data.key)||
       !(data.samples instanceof Float32Array)||data.samples.byteLength>MAX_DRY_WEAPON_BYTES)return;
    rememberDryWeaponMaster(data.key,data.samples);
   };
   worker.onerror=event=>{if(active===worker){event.preventDefault();failed=true;retire();}};
   worker.onmessageerror=()=>{if(active===worker){failed=true;retire();}};
   worker.postMessage({sampleRate,tasks} satisfies WeaponPrewarmRequest);
  }catch{failed=true;retire();}
 }
 return {start,cancel};
}
