/** Floor Plan fog and recorded personal-discovery masks.
 * Mask generation uses authoritative intel from the current session.
 * Does not discover ground, query historic actor LOS, or alter sim state.
 */
import type {Session} from './breach-game.ts';
import type {ViewMode} from './breach-3d.ts';
import {FogRefreshGate} from './breach-fog-cache.ts';
import {composeFogLayers,maskBounds,FOG_WIDTH,FOG_HEIGHT} from './breach-fog-mask.ts';
import {paintReplayPersonalGround} from './breach-replay-ground-overlay.ts';
import type {ReplayKnowledgeController} from './breach-replay-knowledge-controller.ts';
import type {ReplayPlaybackController} from './breach-replay-playback-controller.ts';
export function createBreach2DVisibilityRenderer(config:{
 draw:CanvasRenderingContext2D;
 getState:()=>Session;isReplaying:()=>boolean;getViewMode:()=>ViewMode;
 replayKnowledge:ReplayKnowledgeController;
 replayPlayback:ReplayPlaybackController;
 debugPalette:boolean;
}){
 const {draw,getState,isReplaying,getViewMode,replayKnowledge,
 replayPlayback,debugPalette}=config;
const fogCanvas=document.createElement('canvas');
fogCanvas.width=FOG_WIDTH;fogCanvas.height=FOG_HEIGHT;
const fogContext=fogCanvas.getContext('2d');
if(!fogContext)throw Error('Fog canvas unavailable');
const replayGroundCanvas=document.createElement('canvas');
const replayGroundContext=replayGroundCanvas.getContext('2d');
if(!replayGroundContext)throw Error('Replay ground canvas unavailable');
const fogMemoryCanvas=document.createElement('canvas');
fogMemoryCanvas.width=FOG_WIDTH;fogMemoryCanvas.height=FOG_HEIGHT;
const fogMemoryContext=fogMemoryCanvas.getContext('2d');
if(!fogMemoryContext)throw Error('Fog memory canvas unavailable');
const fogRefresh=new FogRefreshGate();
let fogTime=-1;
function renderReplayPersonalGround():void{
  const state=getState(),replaying=isReplaying(),viewMode=getViewMode();
  if(!replaying||!replayKnowledge.groundLensOn||viewMode!=='plan2d'||
    !replayKnowledge.observerId||!replayKnowledge.personalGround)return;
  const observed=replayKnowledge.personalGround.at(
    replayPlayback.time,replayKnowledge.observerId);
  if(!observed)return;
  // A historical rewind reconstructs a new evidence Set. Two distinct
  // timelines may contain the same number of discovered cells; count alone
  // is not a valid canvas-cache identity.
  if(replayKnowledge.groundCacheObserver!==replayKnowledge.observerId||
     replayKnowledge.groundCacheEvidence!==observed||
     replayKnowledge.groundCacheCount!==observed.size||
     replayKnowledge.groundCacheSite!==state.site){
    paintReplayPersonalGround(replayGroundContext!,state.site,observed);
    replayKnowledge.groundCacheObserver=replayKnowledge.observerId;
    replayKnowledge.groundCacheEvidence=observed;
    replayKnowledge.groundCacheCount=observed.size;
    replayKnowledge.groundCacheSite=state.site;
  }
  const b=maskBounds(state.site);
  draw.drawImage(replayGroundCanvas,b.minX,b.minY,
    b.maxX-b.minX,b.maxY-b.minY);
}
function fog(){
  const state=getState(),replaying=isReplaying();
  if(replaying&&replayKnowledge.omniscient){
    // Returning from unrestricted playback to squad sight must rebuild the
    // mask even when the recorded timestamp has not changed.
    fogRefresh.invalidate();fogTime=-1;
    return;
  }
  const dt=fogTime<0?0:Math.max(0,state.seconds-fogTime);
  const stationary=state.seconds===fogTime;
  fogTime=state.seconds;
  // Paused aim changes at the same simulation timestamp must still be
  // noticed. Only changed signatures actually repaint the texture.
  const decision=fogRefresh.poll(state,dt,.055,replaying,stationary);
  if(decision.paint)composeFogLayers(fogContext!,fogMemoryContext!,state,
    decision.memoryInvalid,debugPalette?'palette':'normal');
  // Site-specific mask resolution and envelope must map back to the same
  // site-space coordinates as floors, doors and the 3D texture. Generated
  // maps are not restricted to the historical 640 x 740 practice bounds.
  const b=maskBounds(state.site);
  draw.drawImage(fogCanvas,b.minX,b.minY,
    b.maxX-b.minX,b.maxY-b.minY);
}

 return {renderPersonalGround:renderReplayPersonalGround,renderFog:fog,
   invalidate:()=>{fogRefresh.invalidate();fogTime=-1;}};
}
