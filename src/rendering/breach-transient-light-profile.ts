/** Pure cosmetic light timing and intensity shared by 2D and 3D. */
export type Channel='muzzle'|'flash';
export const TRANSIENT_LIGHT_PROFILES={muzzle:{color:0xffd5a0,range:24,peak:240,life:.09},
 flash:{color:0xfff1ce,range:58,peak:1650,life:.30}} as const;
export function transientVisualScale(kind:string|undefined,reduced:boolean):number{
 return (kind==='frag'?.52:1)*(reduced?.25:1);
}
export function transientLightIntensity(channel:Channel,age:number,strength=1):number{
 const p=TRANSIENT_LIGHT_PROFILES[channel];
 if(!Number.isFinite(age)||age<0||age>=p.life||!Number.isFinite(strength))return 0;
 const t=1-age/p.life;
 return p.peak*t*t*Math.max(0,Math.min(1,strength));
}
