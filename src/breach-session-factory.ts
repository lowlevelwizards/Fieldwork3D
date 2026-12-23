/** One authoritative Session assembly path. The public newSession API
 * performs the first intel observation after this completes. Do not move
 * RNG draws or global presentation adoption across these boundaries.
 */
import {newTacticalState,initialWorldCover,initialWorldWalls,initialDoors,type Pt} from './breach-core.ts';
import {copyPoint,length,targetAngle} from './breach-plan.ts';
import {generateSite,type Site,type SiteScale} from './breach-site.ts';
import {seeded} from './worldgen/seeded-rng.ts';
import type {EncounterContext} from './worldgen/encounter-types.ts';
import type {OperationKind} from './breach-operations.ts';
import {resolveMissionKind,captureTargetIndex} from './breach-mission-semantics.ts';
import type {IntelMode} from './breach-intel.ts';
import {initialIntel,bindIntelWorld} from './breach-intel.ts';
import {createObjectiveKnowledge} from './breach-objective-intel.ts';
import {threatGroupFacts} from './briefing/threat-dossier.ts';
import {attachIntelEvidence,generateOptionalIntel,generatePrimaryIntel} from './breach-optional-intel.ts';
import {withActions} from './breach-actor-initial-state.ts';
import {issueStarterWeapon} from './breach-weapon-issue.ts';
import {freshMagazineIssue} from './arsenal/live-magazine-capacity.ts';
import {issueNpcAmbientLight} from './breach-npc-ambient-light.ts';
import {enemyKitForEncounter} from './breach-enemy-loadouts.ts';
import {encounterDoctrine,doctrinePersonality,doctrineInitialMorale} from './breach-ai-doctrine.ts';
import {personalityOpeningDwell} from './breach-ai-routine-dwell.ts';
import {initializeNpcConversations} from './breach-npc-routine-state.ts';
import {npcIdentity} from './breach-ai-identity.ts';
import {oppositionShootingSkills} from './breach-skills.ts';
import {createCivilian} from './breach-civilian-types.ts';
import {civilianRefugePoints} from './breach-civilian-refuge.ts';
import {materialForFixture} from './breach-materials.ts';
import {coverInitialIntegrity} from './breach-reactive-cover.ts';
import {initializeWindows} from './breach-windows.ts';
import {withCoverPropIds,withSitePropIds} from './worldgen/site-object-identity.ts';
import {initDoor,doorSwingBlocked} from './breach-door.ts';
import {applySeededDoorStarts} from './worldgen/door-initial-states.ts';
import {registerSessionWorldGeometry,sessionWorldGeometry} from './breach-world-context.ts';
import {OBJECTIVE,EXTRACTION,SCENARIOS} from './breach-scenario-defaults.ts';
import type {Session,TeamActor} from './breach-game.ts';
import {createSitePowerState} from './equipment-site-power.ts';

const d=(a:Pt,b:Pt)=>length(a,b);
const angle=(a:Pt,b:Pt)=>targetAngle(a,b);

/** Omitted seed keeps 052's historic static study for regression tests.
 * The actual game passes a unique seed on each newly loaded site.
 */
export function assembleSession(index=0,siteSeed?:number,
  intelMode:IntelMode='floor-plan',scale:SiteScale='medium',
  missionOverride?:OperationKind,prebuiltSite?:Site,
  encounterContext:EncounterContext={}):Session{
  const loadedSite=prebuiltSite??(siteSeed===undefined?undefined:
    generateSite(siteSeed>>>0,scale,undefined,
      {...encounterContext,mission:missionOverride??encounterContext.mission},
      {archetype:encounterContext.archetype,propertyPlanV1:encounterContext.propertyPlanV1,electricalInfrastructure:encounterContext.electricalInfrastructure}));
  // Normalize archived or authored sites once at session creation. No
  // extra work in collision, rendering or the 60 Hz simulation loop.
  const site=loadedSite?withSitePropIds(loadedSite):undefined;
  const seed=newTacticalState(site??null);
  const variant=((index%SCENARIOS.length)+SCENARIOS.length)%SCENARIOS.length;
  const sample=SCENARIOS[variant];
  const operators=seed.operators.map(withActions);
  if(site){
    // Two more independently commanded operators, not cloned simulations.
    const rook=operators.find(a=>a.id==='rook')!;
    for(const [id,name] of [['ash','ASH'],['vale','VALE']]){
      const base={...rook,id,name,p:{...rook.p},path:[],
        lastSpotted:null,shots:0,fireCd:0,health:2};
      operators.push(withActions(base));
    }
    const friendly=operators.filter(a=>a.side==='blue');
    friendly.forEach((a,i)=>{
      const issue=issueStarterWeapon(a.id);
       a.weapon=issue.weapon;a.weaponConfiguration=issue.weaponConfiguration;
      const issueRounds=freshMagazineIssue(a.id,a.weapon,a.weaponConfiguration);
      a.magazine=issueRounds.magazine;a.reserve=issueRounds.reserve;
      a.insertedMagazineId=issueRounds.loadedMagazineId;
      a.spareMagazines=issueRounds.magazines;
      a.health=4;a.injuryStage=0;
      a.p={...site.spawn[i]};
      // Entry teams face the nearest actual interior, not a hard-coded
      // compass direction that is wrong for rotated/generated buildings.
      const room=[...site.rooms].sort((u,v)=>
        d(a.p,{x:u.x+u.w/2,y:u.y+u.h/2})-
        d(a.p,{x:v.x+v.w/2,y:v.y+v.h/2}))[0];
      a.heading=room?angle(a.p,{x:room.x+room.w/2,y:room.y+room.h/2}):
        angle(a.p,site.entrance);
      a.weaponYaw=a.heading;
      a.priorP={...a.p};
    });
    // Site danger scales gently with room count; guards never spawn outside
    // their generated rooms, and every corpse uses the actual site geometry.
    const old=operators.filter(a=>a.side==='red');
    const enemyRng=seeded(site.seed^0x8bd7812f);
    for(let i=0;i<site.enemies.length;i++){
      let a:TeamActor;
      if(i<old.length)a=old[i];
      else{
        const source=old[i%old.length];
        a=withActions({...source,id:'guard'+i,
          name:'GUARD '+(i+1),p:{...source.p},path:[],
          lastSpotted:null,shots:0,fireCd:0,health:2});
        operators.push(a);
      }
      a.p={...site.enemies[i]};a.priorP={...a.p};
      a.heading=site.encounter?.actors[i]?.heading??
        site.enemyHeadings?.[i]??enemyRng()*Math.PI*2;
      a.weaponYaw=a.heading;
      const spec=site.encounter?.actors[i];
      if(spec){a.encounterActivity=spec.activity;a.encounterReadiness=spec.readiness;
        a.encounterRole=spec.role;a.encounterGroupId=spec.groupId;
        a.encounterRoutine=spec.routine?.map(p=>({...p}));
        if(site.encounter?.livingNpc===true)a.npcRoutineV2=true;
        a.routineIndex=a.npcRoutineV2&&a.encounterRoutine&&a.encounterRoutine.length>1&&d(a.p,a.encounterRoutine[0])<13?1:0;
        const pauseRoll=enemyRng();
        a.routinePauseUntil=site.encounter?.careerBand!==undefined&&spec.role==='occupant'&&!!spec.routine?.length?
          .5+pauseRoll*1.5:1.5+pauseRoll*3;
        a.encounterReactionUntil=Number.POSITIVE_INFINITY;}
      a.health=enemyRng()<.18?3:4;
      const group=site.encounter?.groups.find(g=>g.id===spec?.groupId);
      const issued=enemyKitForEncounter(spec,site.seed,i,group?.behaviorProfile?
        {kind:group.behaviorProfile,id:group.id,...(group.organizationId?{organizationId:group.organizationId}:{})}:undefined,
        {careerAppearance:site.encounter?.careerBand!==undefined,operationsOpposition:site.encounter?.operationsOpposition});
      a.weapon=issued.weapon;
      a.weaponConfiguration=issued.weaponConfiguration;
      a.equipment=issued.equipment;a.wardrobe=issued.wardrobe;
      a.appearanceSeed=issued.appearanceSeed;
      a.armorIntegrity=issued.armorIntegrity;
      a.helmetIntegrity=issued.helmetIntegrity;
      const issueRounds=freshMagazineIssue(a.id,a.weapon,a.weaponConfiguration);
      a.magazine=issueRounds.magazine;a.reserve=issueRounds.reserve;
      a.insertedMagazineId=issueRounds.loadedMagazineId;
      a.spareMagazines=issueRounds.magazines;
      a.injuryStage=0;
      // One seeded draw for temperament when applicable, one for resolve:
      // no extra random draws or coupling between unrelated actors.
      const purpose=group?.purpose;
      const doctrine=encounterDoctrine(group);
      a.npcIdentity=npcIdentity(site.seed,a.id,purpose,spec?.role,site.encounter?.premise,
        group?.behaviorProfile,group?.competenceOverride,group?.organizationId);
      if(group?.behaviorProfile||group?.competenceOverride)a.skills=oppositionShootingSkills(a.npcIdentity);
      if(spec&&a.npcRoutineV2)issueNpcAmbientLight(a,site.seed);
      if(site.encounter?.ambientPersonality===1&&spec?.role==='occupant'&&a.encounterRoutine?.length&&
        (spec.readiness==='relaxed'||spec.readiness==='unaware')&&a.routinePauseUntil!==undefined)
        a.routinePauseUntil=personalityOpeningDwell(a.routinePauseUntil,a.npcIdentity.patience);
      a.routineExtensionAttempted=false;
      a.personality=spec?.role==='investigator'?'aggressor':
        spec?.role==='reserve'||spec?.role==='target'?'cautious':
        doctrinePersonality(doctrine,spec?.role,enemyRng());
      a.morale=doctrineInitialMorale(doctrine,enemyRng());
    }
    // Generated sites may legitimately have one or no armed occupants.
    // Remove unused legacy defenders: no invisible off-map enemies.
    if(site.enemies.length<old.length){
      const unused=new Set(old.slice(site.enemies.length));
      for(let i=operators.length-1;i>=0;i--)
        if(unused.has(operators[i]))operators.splice(i,1);
    }
  }else operators.filter(a=>a.side==='red').forEach((a,i)=>{
    const pos=sample.spots[i];a.p={x:pos.x,y:pos.y};a.heading=pos.h;
    const issued=enemyKitForEncounter(undefined,index,i);
    a.weapon=issued.weapon;a.weaponConfiguration=issued.weaponConfiguration;
    a.equipment=issued.equipment;a.wardrobe=issued.wardrobe;
    a.appearanceSeed=issued.appearanceSeed;
    a.armorIntegrity=issued.armorIntegrity;
    a.helmetIntegrity=issued.helmetIntegrity;
    const issueRounds=freshMagazineIssue(a.id,a.weapon,a.weaponConfiguration);
    a.health=2;a.magazine=issueRounds.magazine;
    a.reserve=issueRounds.reserve;a.weaponYaw=a.heading;
    a.insertedMagazineId=issueRounds.loadedMagazineId;
    a.spareMagazines=issueRounds.magazines;
  });
  if(site?.encounter)initializeNpcConversations(operators,site.encounter);
  // The base tactical study carries two legacy defenders. An explicit
  // training site must remove them rather than spawning hostile AI off-map.
  if(site?.training){
    for(let i=operators.length-1;i>=0;i--)
      if(operators[i].side==='red')operators.splice(i,1);
  }
  // Civilian activation is an explicit session policy. The current UI opts
  // in by default, while old tests/replays and ?civilians=0 stay empty.
  const civilians=encounterContext.enableCivilians?
    (site?.encounter?.neutrals??[]).map(createCivilian):[];
  if(site)for(const person of civilians)
    person.refugePoints=civilianRefugePoints(site,person);
  const initialCover=withCoverPropIds(initialWorldCover(site??null).map(o=>({...o,
    material:materialForFixture(o.fixture),
    integrity:coverInitialIntegrity({...o,material:materialForFixture(o.fixture)})})));
  // Security first, seeded starting openness second, then actual swept
  // geometry certification. Never consumes the encounter/worldgen RNG.
  const baseDoorRecords=initialDoors(site??null).map((d,i)=>({
    ...d,locked:d.locked??!!(site&&i>2&&i%7===0&&
      d.kind!=='shutter'&&d.id!=='FRONT'&&d.pairedWith!=='FRONT'&&
      d.operatingMode!=='automatic'&&d.operatingMode!=='coupled')
  }));
  const proceduralDoors=!!site&&prebuiltSite===undefined&&!site.training;
  const initialDoorRecords=proceduralDoors?
    applySeededDoorStarts(site!,baseDoorRecords):baseDoorRecords;
  const spawnBodies=operators.filter(a=>a.health>0).map(a=>a.p);
  const initializedDoors=initialDoorRecords.map((d,i)=>{
    const leaf=initDoor(d,i);
    if(!proceduralDoors||d.openFraction===undefined||!leaf.open)return leaf;
    const fromClosed={...leaf,open:false,openFraction:0};
    // Never place a seeded open leaf through architecture or actor capsules.
    if(doorSwingBlocked(fromClosed,leaf.openFraction??0,spawnBodies))
      return {...leaf,open:false,openFraction:0,pushTarget:1,angularVelocity:0};
    return leaf;
  });
  const state:Session={...seed,operators,civilians,trainingHits:{},
    npcRoomChanges:encounterContext.forceContext!=='survival',
    civilianHarmEvents:[],objectRevision:0,
    coverState:initialCover,
    windows:initializeWindows(site?.windows??[]),
    passageLeases:{},squadEntryUndo:null,squadEntryRedo:null,
    doors:initializedDoors,variant,nextId:1,
    scenario:{index:variant,name:site?.name??sample.name,
      objective:copyPoint(site?.objective??OBJECTIVE),
      extract:copyPoint(site?.extract??EXTRACTION)},
    mission:'clear',noise:[],nextNoiseId:1,reports:[],nextReportId:1,shots:[],casings:[],nextShotId:1,known:new Map(),
    seenGround:new Set(),seenGroundRevision:0,
    intel:initialIntel(intelMode,site,initializedDoors,{
      walls:initialWorldWalls(site??null),cover:initialCover
    }),
    objectiveIntel:createObjectiveKnowledge(site,'unknown'),
    intelObservedAt:-1,timesPaused:0,deaths:0,started:false,
    syncCode:0,report:[],movementNoiseAt:0,site,lightingMode:'day',
    sitePower:site?createSitePowerState(site,'day'):undefined,
    illuminationRevision:0,
    dropped:[],droppedFirearms:[],grenades:[],flashBursts:[],flashRemaining:2,nextEffectId:1,
    impactMarks:[],battleEvents:[],nextBattleId:1,
    executionEvents:[],nextExecutionId:1,
    semanticAudioEvents:[],nextSemanticAudioId:1,
    missionType:resolveMissionKind(site,missionOverride,encounterContext.mission),
    holdTime:0,rescue:null,captureTarget:null,captureSecured:false,
    intelCarrierId:null,optionalIntel:generateOptionalIntel(site),intelGather:null,
    extractedOperators:[],pendingExtractionIds:[]};
  if(state.missionType==='intel'){
    state.primaryIntel=generatePrimaryIntel(site);
    if(state.primaryIntel){
      state.scenario.objective=copyPoint(state.primaryIntel.p);
      state.optionalIntel=generateOptionalIntel(site,state.primaryIntel.roomId);
    }
  }
  attachIntelEvidence(state.optionalIntel,threatGroupFacts(state.operators));
  if(state.missionType==='capture'){
    // Respect the mission-specific target role from the actual encounter.
    // Fallback to the legacy first defender for older saved/practice maps.
    const fighters=operators.filter(a=>a.side==='red');
    const targetIndex=captureTargetIndex(site,state.missionType,fighters.length);
    const target=targetIndex>=0?fighters[targetIndex]:undefined;
    state.captureTarget=target?.id??null;
    if(target)state.scenario.objective=copyPoint(target.p);
  }
  if(state.missionType==='rescue'){
    // The developer-gated migration creates ONE authoritative rescued
    // person. Ordinary gameplay keeps the legacy escort until N4 release.
    if(encounterContext.enableCivilians&&site){
      const point=state.scenario.objective;
      const room=site.rooms.find(r=>r.kind==='room'&&
        point.x>=r.x&&point.x<=r.x+r.w&&
        point.y>=r.y&&point.y<=r.y+r.h);
      const rescuePerson=createCivilian({
        id:'civ:rescue:'+site.seed,role:'rescue',persona:'cautious',
        activity:'waiting',position:copyPoint(point),heading:0,
        roomId:room?.id??'objective',
        zoneId:room?.zoneId??room?.id,
        appearanceSeed:site.seed^0x57eb,
        isRescueTarget:true
      });
      // EQA3.14: rescue people are appended after the ordinary civilian
      // refuge-initialization pass above. Give this same real person its
      // local, deterministic building refuge options before first GO.
      // Without this, even an unwounded hostage who witnessed firefights
      // always froze because their candidate array was empty.
      rescuePerson.refugePoints=civilianRefugePoints(site,rescuePerson);
      state.civilians.push(rescuePerson);
    }
    state.rescue={p:copyPoint(state.scenario.objective),following:null,trail:[]};
  }
  if(state.missionType==='intel'||state.missionType==='rescue'||
     state.missionType==='hold')state.mission='secure';
  registerSessionWorldGeometry(state);
  bindIntelWorld(state.intel,sessionWorldGeometry(state));
  return state;
}
