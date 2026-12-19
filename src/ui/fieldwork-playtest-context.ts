import type {ViewMode} from '../breach-3d.ts';
import type {Session} from '../breach-game.ts';
import {initialEnvironmentLabel} from '../equipment-operation-environment.ts';

type ContextSession=Pick<Session,'site'|'variant'|'missionType'|'phase'|'seconds'|
 'lightingMode'|'sitePower'|'deploymentMinute'>;
type PlaytestContext={session:ContextSession;build?:string;mode:string;view:ViewMode;replay:boolean;entry?:string};

/** An explicit allowlist, not a save or film export. No actor or map state,
 * personal data, URLs, storage, or network access. Called only on request. */
export function playtestContextText({session:s,build,mode,view,replay,entry}:PlaytestContext):string{
 const stamp=build&&/^(?:[a-f0-9]{12}|local)-[a-z0-9]{1,20}$/.test(build)?build:'local or unstamped';
 const source=replay?'Replay':mode;
 const camera=view==='plan2d'?'2D':view.toUpperCase();
 const site=s.site;
 const identity=site?[
  site.archetype??(site.training?'training':'authored'),
  site.scale,site.planFamily,'seed '+site.seed,
 ].filter(Boolean).join(' · '):'variant '+s.variant;
 const time=Number.isFinite(s.seconds)?Math.max(0,s.seconds).toFixed(2)+'s':'unknown time';
 const environment=initialEnvironmentLabel(s.lightingMode,s.sitePower,s.deploymentMinute);
 return [
  'FIELDWORK PLAYTEST · '+stamp,
  source+' · '+s.missionType+' · '+identity,
  time+' · '+(replay?'replay position':s.phase)+' · '+camera+
   (!replay&&entry&&/^[\w-]{1,32}$/.test(entry)?' · entry '+entry:''),
  environment,
 ].join('\n');
}
