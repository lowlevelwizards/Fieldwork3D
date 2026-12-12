/** B1: presentation scheduling only; never owns simulation time or a scene. */
export type RuntimeCadence='full'|'bounded'|'sleep';
export type RuntimeActivity=Readonly<{
 hidden:boolean;legacy:boolean;mode:'suspended'|'live'|'idle'|'replay';
 studio:boolean;briefingHeld:boolean;photo:boolean;photoDirty:boolean;
 replayPlaying:boolean;capture:boolean;interactive:boolean;
 settling:boolean;terminal:boolean;freeReplay:boolean;motion:boolean;
}>;
export const PRESENTATION_IDLE_MS=1000/30;
export const PRESENTATION_GRACE_MS=1200;
export const PRESENTATION_SETTLE_MS=5000;
export function runtimeCadence(x:RuntimeActivity):RuntimeCadence{
 if(x.hidden)return 'sleep';
 // Historical A/B and detailed capture retain the original callback stream.
 if(x.legacy)return 'full';
 if(x.mode==='suspended')return 'sleep';
 if(x.capture||x.mode==='live'||x.replayPlaying)return 'full';
 if(x.studio)return 'sleep';
 if(x.photo)return x.photoDirty?'full':'sleep';
 if(x.briefingHeld)return 'sleep';
 if(x.interactive||x.motion)return 'full';
 if(!x.settling&&(x.terminal||x.freeReplay))return 'sleep';
 // Planning idle poses and vegetation are authored continuous presentation.
 // Non-free paused cameras can also have presentation-only motion.
 return 'bounded';
}
