import {itemDefinition} from '../src/equipment-catalog.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSession,toggleWeaponLight} from '../src/breach-game.ts';
import {initialWeaponConfiguration,setWeaponAttachment,
 weaponAttachmentAllowed} from '../src/equipment-weapon-assemblies.ts';
import {fittedWeaponLight,weaponLightEditable,weaponLightEmitting}
 from '../src/equipment-weapon-light-operations.ts';
import {lightControlState} from '../src/equipment-weapon-light-ui.ts';
import {activeWeaponLightSources} from '../src/equipment-portable-light-sources.ts';
import {actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWardrobe} from '../src/operator-wardrobe-data.ts';
import {HELMET_FIELD_DEFAULTS} from '../src/operator-helmet-field-policy.ts';
import {helmetLightFitted,operatorLightKind} from '../src/equipment-weapon-light-operations.ts';
import {illuminationAt,lightSourceBounds} from '../src/equipment-light-field.ts';
import {operatorLightBeam,lightBeamFootprint,LIGHT_BEAM_RANGE,LIGHT_BEAM_SAMPLES,OPERATOR_LIGHT_TINT,OPERATOR_LIGHT_WARMTH} from '../src/equipment-weapon-light-beam.ts';
import {weaponLightEmitter} from '../src/equipment-weapon-light-beam.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
import {issuePracticeFlashlightKit,issuePracticeNightKit} from '../src/equipment-training-flashlight-kit.ts';
import {campaignEnemyContext,createCampaignRules} from '../src/campaign-rules.ts';
import {DEFAULT_TRAINING_CONFIG,normalizeTrainingConfig}
 from '../src/training/training-courses.ts';
import {buildTrainingSite} from '../src/training/training-site-builder.ts';
import {trialConfig} from '../src/training/training-trials.ts';

const mounted=()=>setWeaponAttachment(initialWeaponConfiguration('carbine'),
 'light','light-compact');
test('L1.4 a compatible physically fitted light is the only light eligibility',()=>{
 const config=mounted();
 const a={health:4,weaponLightOn:true,weaponConfiguration:config};
 assert.equal(fittedWeaponLight(a),true);
 assert.equal(weaponLightEmitting(a),true);
 assert.equal(weaponLightEditable(a,'planning'),true);
 assert.equal(weaponLightEditable(a,'running'),true);
 assert.equal(weaponLightEditable(a,'won'),false);
 assert.equal(weaponLightEditable(a,'running',true),false);
 assert.equal(weaponLightEmitting({...a,health:0}),false);
 assert.equal(weaponLightEditable({...a,health:0},'planning'),false);
 assert.equal(weaponLightEmitting({...a,weaponLightOn:false}),false);
 assert.equal(fittedWeaponLight({weaponConfiguration:initialWeaponConfiguration('carbine')}),false);
 const wrong=initialWeaponConfiguration('shotgun');
 if(!weaponAttachmentAllowed(wrong,'light','light-compact')){
  const forged={...wrong,slots:{...wrong.slots,light:'light-compact'}};
  assert.equal(fittedWeaponLight({weaponConfiguration:forged}),false,
   'a stale serialized incompatible slot must not illuminate');
 }
});
test('L1.4 downed operators cannot toggle, illuminate or appear ON in UI',()=>{
 const s=newSession(),a=s.operators.find(a=>a.id==='rook');
 assert.ok(a);
 a.weaponConfiguration=mounted();a.weaponLightOn=false;
 const previous=s.illuminationRevision;
 assert.equal(toggleWeaponLight(s,a.id),true);
 assert.equal(s.illuminationRevision,previous+1);
 assert.equal(lightControlState(a,'running').pressed,true);
 a.health=0;
 assert.equal(toggleWeaponLight(s,a.id),false);
 assert.equal(s.illuminationRevision,previous+1);
 assert.equal(lightControlState(a,'running').pressed,false);
 assert.equal(lightControlState(a,'running').disabled,true);
 assert.equal(activeWeaponLightSources(s.operators,s.doors).length,0);
});
test('L1.4 source uses physical cover/walls and same mounted emitter',()=>{
 const s=newSession(0,undefined,'full-view','small','hold',l1BaselineSite());
 const a=s.operators.find(a=>a.id==='rook');
 a.weaponConfiguration=mounted();a.weaponLightOn=true;
 a.p={x:210,y:300};a.heading=.2;a.weaponYaw=.41;a.aimSideOffset=2;
 const cover=s.coverState,walls=s.site.walls;
 const found=activeWeaponLightSources(s.operators,s.doors,{cover,walls});
 assert.equal(found.length,1);
 const clearance=weaponClearance({x:a.p.x,z:a.p.y,
  heading:a.heading,weaponYaw:a.weaponYaw,
  shoulderOffset:a.aimSideOffset,weapon:a.weapon,
  weaponConfiguration:a.weaponConfiguration,aim:a.aim,
  velocity:a.velocity,recoil:a.recoil,posture:a.posture
 },s.doors,cover,walls);
 assert.deepEqual(found[0].p,
  weaponLightEmitter(clearance.muzzle,a.weaponConfiguration));
 assert.equal(found[0].heading,clearance.muzzle.yaw);
});
test('L1.4 light toggle invalidates optical levels within identical step',()=>{
 const s=newSession(0,undefined,'full-view','small','hold',l1BaselineSite());
 const a=s.operators.find(a=>a.id==='rook');
 a.weaponConfiguration=mounted();a.weaponLightOn=false;
 const before=actorLightingLevels(s);
 const t=s.seconds;
 assert.equal(toggleWeaponLight(s,a.id),true);
 assert.equal(s.seconds,t);
 const after=actorLightingLevels(s);
 assert.notEqual(after,before);
 assert.equal(actorLightingLevels(s),after);
 assert.equal(toggleWeaponLight(s,a.id),true);
 assert.notEqual(actorLightingLevels(s),after);
});
test('L1.4 unscored practice issues only compatible lights, starts OFF',()=>{
 const cfg=normalizeTrainingConfig({...DEFAULT_TRAINING_CONFIG,
  lighting:'blackout',lightKit:'flashlight'});
 const s=newSession(0,undefined,'full-view','small','hold',buildTrainingSite(cfg));
 const blue=s.operators.filter(a=>a.side==='blue');
 for(const a of blue)a.weaponConfiguration=initialWeaponConfiguration('carbine');
 const count=issuePracticeFlashlightKit(s);
 assert.equal(count,blue.length);
 assert.ok(blue.every(a=>fittedWeaponLight(a)&&!a.weaponLightOn));
 assert.equal(issuePracticeFlashlightKit(s),count);
 assert.equal(cfg.lightKit,'flashlight');
 assert.deepEqual(normalizeTrainingConfig({}),DEFAULT_TRAINING_CONFIG,
  'legacy training configuration must not change');
});
test('L1.4 historical scored blackout trial remains untouched by training kit',()=>{
 const cfg={...trialConfig('blackout'),activity:'trial',trial:'blackout'};
 const s=newSession(0,undefined,'full-view','small','hold',buildTrainingSite(cfg));
 const a=s.operators.find(a=>a.id==='rook');
 a.weaponConfiguration=initialWeaponConfiguration('carbine');
 const before=a.weaponConfiguration;
 assert.equal(issuePracticeFlashlightKit(s),0);
 assert.equal(a.weaponConfiguration,before);
 assert.equal(s.site.trainingTrial.id,'blackout');
 assert.equal(s.site.trainingTrial.version,1);
});
test('L1.4 keyboard/touch command shares the guarded, visible toolbar switch',()=>{
 const code=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
 const hud=code('ui/tactical-hud-controller.ts');
 assert.match(hud,/tacticalBar\?\.querySelector\('\.actions'\)/);
 assert.match(hud,/if\(toggleWeaponLight\(port.state,port.selected\)\)/);
 assert.match(hud,/e\.code==='KeyF'/);
 assert.match(hud,/light\.click\(\)/);
 assert.match(hud,/fieldLightButton\.hidden=!light\.fitted/);
 assert.match(code('equipment-training-flashlight-kit.ts'),/session\.site\.trainingTrial/);
 assert.match(code('breach-mission-controller.ts'),/request\.trainingLightKit==='flashlight'/);
});
test('L1.4 both renderers honor fitted light and invalidation/physical blockers',()=>{
 const code=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
 const flat=code('breach-2d-world-renderer.ts'),iso=code('breach-3d.ts');
 assert.match(flat,/state\.operators\.filter\(a=>visibleLightEmitting\(a,state.seconds\)\|\|opticView&&infraredLightEmitting\(a\)\)/);
 assert.match(flat,/opticView=!replaying&&nvgOperational/);
 assert.match(iso,/const lightOn=\(visibleLightEmitting\(actor,s.seconds\)\|\|!replay&&!replayDisclosurePolicy&&nvgOperational\(selectedActor\)&&infraredLightEmitting\(actor\)\)&&object\.root\.visible/);
 assert.match(flat,/previous\.shoulderOffset/);
 assert.match(iso,/this\.beamBlockerSignature!==signature/);
 assert.match(iso,/for\(const visible of this\.actors\.values\(\)\)visible\.beamLast=null/);
 assert.match(code('equipment-sight-lighting.ts'),/cover:session\.coverState,walls:site\.walls/);
});

test('Release B: fitted helmet light is an issued lamp, not a cosmetic capability',()=>{
 const a={name:'Rook',health:4,weaponLightOn:true,
  equipment:initialEquipmentLoadout('carbine'),
  wardrobe:{...initialWardrobe(),styles:{headwear:'ach'},helmetField:{...HELMET_FIELD_DEFAULTS,rails:true,light:true}}};
 a.equipment.slots.head='head-helmet';a.equipment.slots.utility='utility-none';
 assert.equal(helmetLightFitted(a),false);
 assert.equal(operatorLightKind(a),null);
 a.equipment.slots.utility='utility-light';
 assert.equal(helmetLightFitted(a),true);
 assert.equal(operatorLightKind(a),'helmet');
 assert.equal(lightControlState(a,'planning').shortText,'HELMET ON');
 assert.equal(operatorLightKind({...a,wardrobe:{...a.wardrobe,helmetField:{...a.wardrobe.helmetField,rails:false}}}),'portable');
 assert.equal(operatorLightKind({...a,wardrobe:{...a.wardrobe,helmetField:{...a.wardrobe.helmetField,camera:true,cameraSide:'left'}}}),'portable');
 assert.equal(operatorLightKind({...a,weaponConfiguration:mounted()}),'mounted');
 a.equipment.slots.utility='utility-ir';
 assert.equal(operatorLightKind({...a,weaponConfiguration:mounted()}),'infrared');
});
test('Release B: shared profiles preserve legacy reach, soften modern edges and distinguish source tint',()=>{
 const base={health:4,weaponLightOn:true,p:{x:0,y:0},heading:0,weaponConfiguration:mounted()};
 const muzzle={x:20,z:0,yaw:0};
 const legacy=operatorLightBeam(base,muzzle),modern=operatorLightBeam(base,muzzle,true);
 assert.equal(legacy.range,LIGHT_BEAM_RANGE);
 assert.ok(modern.range>legacy.range&&modern.range<=legacy.range*1.15);
 assert.equal(modern.kind,'mounted');
 assert.equal(OPERATOR_LIGHT_TINT.portable,0xd8e8dc);
 assert.notEqual(OPERATOR_LIGHT_TINT.mounted,OPERATOR_LIGHT_TINT.portable);
 assert.ok(OPERATOR_LIGHT_WARMTH.mounted<OPERATOR_LIGHT_WARMTH.portable);
 const origin=modern.p;
 const point=(delta,r)=>({x:origin.x+Math.cos(delta)*r,y:origin.y+Math.sin(delta)*r});
 const source={id:'test',...modern};
 const center=illuminationAt(point(0,60),[source],[],0);
 const edge=illuminationAt(point(modern.halfAngle*.9,60),[source],[],0);
 assert.ok(center>edge&&edge>0);
 assert.equal(illuminationAt(point(modern.halfAngle+.01,60),[source],[],0),0);
 assert.equal(illuminationAt(point(0,60),[source],[{a:{x:origin.x+20,y:-100},b:{x:origin.x+20,y:100}}],0),0);
 assert.equal(lightBeamFootprint(origin,modern.heading,[]).length,LIGHT_BEAM_SAMPLES+1);
 assert.ok(LIGHT_BEAM_SAMPLES>11&&LIGHT_BEAM_SAMPLES<=25);
});
test('Release B: sector raster bounds include all lit points and reject distant empty cells',()=>{
 const source={id:'test',p:{x:50,y:60},range:125,intensity:1,heading:.3,halfAngle:.46};
 const b=lightSourceBounds(source);
 assert.ok(b.minX>=source.p.x&&b.maxY<source.p.y+source.range);
 for(let x=-80;x<200;x+=3)for(let y=-80;y<200;y+=3){
  if(illuminationAt({x,y},[source],[],0)>0)assert.ok(x>=b.minX-1e-8&&x<=b.maxX+1e-8&&y>=b.minY-1e-8&&y<=b.maxY+1e-8);
 }
});

test('Release B: suspect-only headlamp is not an operator equipment purchase',()=>{
 const a={name:'Suspect',side:'red',npcHeadlamp:true,health:4,weaponLightOn:true,p:{x:0,y:0},heading:.5,equipment:initialEquipmentLoadout('carbine'),wardrobe:{...initialWardrobe(),styles:{headwear:'patrol-cap'}}};
 a.equipment.slots.head='head-cap';a.equipment.slots.utility='utility-none';
 assert.equal(operatorLightKind(a),'headlamp');
 assert.equal(operatorLightKind({...a,side:'blue'}),null);
 assert.equal(operatorLightKind({...a,npcHeadlamp:false}),null);
 assert.equal(itemDefinition('utility-headlamp'),undefined);
 const beam=operatorLightBeam(a,{x:99,z:99,yaw:0},true);
 assert.equal(beam.heading,a.heading);assert.deepEqual(beam.p,a.p);assert.equal(beam.range,90);assert.ok(beam.halfAngle>.58);
 a.equipment.slots.head='head-helmet';assert.equal(operatorLightKind(a),null);
 a.equipment.slots.head='head-cap';a.wardrobe.styles.headwear='boonie';assert.equal(operatorLightKind(a),null);
});

test('F1 campaign context stays isolated from noncampaign modes',()=>{
 for(const [template,context] of [['dispatch','civilian'],['operations','military'],['wasteland','survival']]){
  const campaign={rules:createCampaignRules(template)};
  assert.equal(campaignEnemyContext('mission',campaign),context);
  for(const mode of ['quick','training','menu','home'])
   assert.equal(campaignEnemyContext(mode,campaign),undefined);
 }
});
test('F2 local portable training kit does not carry over mounted lights or touch the practice config',()=>{
 const cfg=normalizeTrainingConfig({...DEFAULT_TRAINING_CONFIG,lighting:'blackout',lightKit:'portable'});
 const s=newSession(0,undefined,'full-view','small','hold',buildTrainingSite(cfg));
 const blue=s.operators.filter(a=>a.side==='blue'&&a.health>0);
 const snapshot=structuredClone(cfg);
 for(const a of blue){a.weaponConfiguration=mounted();a.weaponLightOn=true;}
 assert.equal(issuePracticeNightKit(s,'portable'),blue.length);
 for(const a of blue){
  assert.equal(fittedWeaponLight(a),false);
  assert.equal(a.equipment.slots.utility,'utility-light');
  assert.equal(a.weaponLightOn,false);
  assert.notEqual(a.npcHeadlamp,true);
 }
 assert.deepEqual(cfg,snapshot);
});
test('F0 portable campaign light shares the utility slot and transaction authorization',()=>{
 const code=readFileSync(new URL('../src/ui/campaign/quick-kit.ts',import.meta.url),'utf8');
 const start=code.indexOf("for(const [slot,label] of [['armor'");
 const end=code.indexOf('if(primaryIssued&&actions.equipAttachment)',start);
 assert.ok(start>=0&&end>start);
 const block=code.slice(start,end);
 assert.match(block,/\['utility','UTILITY'\]/);
 assert.match(block,/equipCampaignGear/);
 assert.match(block,/actions\.equipGear/);
 assert.match(block,/item\.id==='utility-light'\?'Handheld/);
 assert.match(block,/item\.id!=='utility-nvg'/);
 assert.doesNotMatch(code,/field\('PORTABLE LIGHT'/);
 assert.equal(itemDefinition('utility-headlamp'),undefined);
});
