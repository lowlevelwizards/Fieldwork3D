/** EIE9: one resolved electrical program per Session and power revision.
 * Pure fixture authoring remains available for editors, tests and previews.
 * Weak session ownership prevents cross-operation or replay contamination. */
import type {Session} from './breach-game.ts';
import {planSiteLighting,emergencyLightPhase,type SiteLightingProgram,type LightingMode} from './equipment-site-lighting.ts';
import {roomFixtureAmbient} from './equipment-room-daylight.ts';
type Program={
 site:NonNullable<Session['site']>;mode:LightingMode;power:Session['sitePower'];
 revision:number;phase:number;program:SiteLightingProgram;
 indirect:ReadonlyMap<string,number>;temperature:ReadonlyMap<string,number>;
};
const cache=new WeakMap<Session,Program>();
export function resolvedLightingProgram(s:Session):Program|null{
 const site=s.site;if(!site)return null;
 const mode=s.lightingMode,power=s.sitePower?.mode===mode?s.sitePower:undefined;
 const revision=power?.revision??-1,phase=emergencyLightPhase(power,s.seconds);
 const previous=cache.get(s);
 if(previous&&previous.site===site&&previous.mode===mode&&previous.power===power&&
  previous.revision===revision&&previous.phase===phase)return previous;
 const program=planSiteLighting(site,mode,power,s.seconds);
 const temperature=new Map<string,number>();
 for(const f of program.fixtures)if(f.kelvin!==undefined)temperature.set(f.roomId,f.kelvin);
 const next={site,mode,power,revision,phase,program,indirect:roomFixtureAmbient(program),temperature};
 cache.set(s,next);return next;
}
