/** Navigation semantics only: neither the tactical Session nor its playback
 * recorder ever lives in this module. All presentation/worker side effects
 * remain with their existing mission, replay and UI controllers.
 */
import type {CampaignMode} from './breach-app-mode.ts';
import type {Session} from './breach-game.ts';

export type AppSurface='menu'|'home'|'briefing'|'tactical'|'debrief'|'replay';
export type AppOverlay='quick-play-creator'|'settings'|'replay-library'|null;
export type ReplayEntry='debrief'|'library';
export type AppFlowSnapshot=Readonly<{
 mode:CampaignMode;
 surface:AppSurface;
 overlay:AppOverlay;
 replayReturn:Exclude<AppSurface,'replay'>|null;
 replayEntry:ReplayEntry|null;
 libraryReturnsToMenu:boolean;
}>;

export function createBreachAppFlow(initialMode:CampaignMode,onChange?:()=>void){
 let mode=initialMode;
 let surface:AppSurface=mode==='menu'?'menu':mode==='home'?'home':'tactical';
 let overlay:AppOverlay=null;
 let replayReturn:Exclude<AppSurface,'replay'>|null=null;
 let replayEntry:ReplayEntry|null=null;
 let libraryReturnsToMenu=false;
 let publishedMode=mode,publishedSurface:AppSurface=surface,publishedOverlay:AppOverlay=overlay,
  publishedReturn:Exclude<AppSurface,'replay'>|null=replayReturn,publishedEntry:ReplayEntry|null=replayEntry,
  publishedLibrary=libraryReturnsToMenu;
 const publish=()=>{
  if(mode===publishedMode&&surface===publishedSurface&&overlay===publishedOverlay&&
   replayReturn===publishedReturn&&replayEntry===publishedEntry&&libraryReturnsToMenu===publishedLibrary)return;
  publishedMode=mode;publishedSurface=surface;publishedOverlay=overlay;
  publishedReturn=replayReturn;publishedEntry=replayEntry;publishedLibrary=libraryReturnsToMenu;onChange?.();
 };
 const inMission=()=>mode==='quick'||mode==='mission'||mode==='training';
 const snapshot=():AppFlowSnapshot=>Object.freeze({
  mode,surface,overlay,replayReturn,replayEntry,libraryReturnsToMenu
 });
 return {
  get mode(){return mode;},
  get surface(){return surface;},
  get overlay(){return overlay;},
  get replayReturn(){return replayReturn;},
  snapshot,
  /** Menu/Home are actual top-level surfaces; Quick/Campaign are mission
   * context labels and cannot independently create a new mission screen.
   */
  setMode(next:CampaignMode):void{
   mode=next;
   if(next==='menu'||next==='home'){
    surface=next;overlay=null;replayReturn=null;replayEntry=null;
    libraryReturnsToMenu=false;
   }
   publish();
  },
  /** Invoked only after the mission controller has actually mounted a
   * replacement Session; opening overlays never calls this method.
   */
  missionMounted():void{
   if(!inMission())return;
   surface='tactical';overlay=null;
   replayReturn=null;replayEntry=null;libraryReturnsToMenu=false;publish();
  },
  /** Reconcile terminal/deploy phases from the simulation's actual state.
   * Planning does not auto-close a briefing or invent a new one.
   */
  observePhase(phase:Session['phase']):void{
   if(!inMission()||surface==='replay')return;
   if(phase==='won'||phase==='lost')surface='debrief';
   else if(phase==='running')surface='tactical';
   else if(surface==='debrief')surface='tactical';publish();
  },
  briefingVisibility(visible:boolean):boolean{
   if(!inMission()||surface==='replay')return false;
   if(visible){surface='briefing';if(overlay==='settings')overlay=null;}
   else if(surface==='briefing')surface='tactical';
   publish();return true;
  },
  settingsVisibility(visible:boolean):boolean{
   if(!inMission()||surface==='replay')return false;
   if(visible){
    if(overlay&&overlay!=='settings')return false;
    overlay='settings';
   }else if(overlay==='settings')overlay=null;
   publish();return true;
  },
  creatorVisibility(visible:boolean):boolean{
   if(surface==='replay')return false;
   if(visible){
    if(overlay&&overlay!=='quick-play-creator')return false;
    overlay='quick-play-creator';
   }else if(overlay==='quick-play-creator')overlay=null;
   publish();return true;
  },
  /** A library opened from the front menu must continue to return there
   * through archive playback, but a debrief library must not force a menu.
   */
  openLibrary(fromMenu=false):boolean{
   if(surface==='replay')return false;
   if(overlay&&overlay!=='replay-library')return false;
   if(fromMenu)libraryReturnsToMenu=true;
   overlay='replay-library';publish();return true;
  },
  /** Returns true only when the caller needs to reveal the title menu.
   * The UI controller alone owns actual library/dialog closing and focus.
   */
  closeLibrary(restoreMenu=true):boolean{
   if(overlay==='replay-library')overlay=null;
   if(!restoreMenu){publish();return false;}
   const shouldRestore=libraryReturnsToMenu;
   libraryReturnsToMenu=false;
   if(shouldRestore){mode='menu';surface='menu';}
   publish();return shouldRestore;
  },
  beginReplay(entry:ReplayEntry):boolean{
   if(surface==='replay')return false;
   if(entry==='debrief'&&(surface==='menu'||surface==='home'))return false;
   if(entry==='library'&&(surface==='menu'||surface==='home')&&
      !libraryReturnsToMenu)return false;
   replayReturn=surface;
   replayEntry=entry;surface='replay';overlay=null;
   publish();return true;
  },
  /** Exit the historical view; library hooks may then reopen the library
   * overlay, while a debrief return restores its mounted workspace.
   */
  exitReplay():boolean{
   if(surface!=='replay'||!replayReturn)return false;
   surface=replayReturn;replayReturn=null;replayEntry=null;overlay=null;
   publish();return true;
  }
 };
}
export type BreachAppFlow=ReturnType<typeof createBreachAppFlow>;
