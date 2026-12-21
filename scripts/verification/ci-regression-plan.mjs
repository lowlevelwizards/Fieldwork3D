/** A9 CI: changed-file regression selection, independent of branch names.
 * --check validates test references; --list prints selection; --run executes it.
 * --files path1 path2 overrides the git diff for acceptance/diagnostics.
 */
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {shardTestPaths} from './test-shards.mjs';
import {criticalTestPaths} from './breach-critical-suite.mjs';

export const baseline=[
 'tests/breach-roadmap2-stage1-contracts.test.mjs',
 'tests/breach-closeout-stage2-simulation-phases.test.mjs',
 'tests/breach-roadmap2-stage3-knowledge.test.mjs',
 'tests/consolidation-stage8-world-ownership.test.mjs',
 'tests/replay-r2-recording.test.mjs',
 'tests/after-action-v4-stage3-persistent-models.test.mjs'
];
export const domains=[
 {name:'simulation',match:/^src\/.*(?:session|simulation|sim-|combat|ballistic|projectile|shot|damage|wound|ai-|awareness|enemy|civilian|actor|morale|tactical-state|fire|firing|friendly-safety|muzzle|aim-target|reactive-area)/i,
  tests:['tests/breach-reactive-area.test.mjs','tests/breach-roadmap2-stage10-combat.test.mjs','tests/breach-roadmap4-simulation-phases.test.mjs','tests/breach-roadmap2-deterministic.test.mjs','tests/animation-a3-10-close-stack-fire.test.mjs','tests/animation-a3-11-progressive-urgency.test.mjs','tests/tactical-integration-09-firing-lanes.test.mjs']},
 {name:'movement-and-doors',match:/^src\/.*(?:movement|motor|locomotion|door|traversal|physical|collision|path|plan|order|waypoint|interaction|passage|stack|squeeze|clearance)/i,
  tests:['tests/breach-roadmap2-stage7-motor.test.mjs','tests/breach-roadmap2-stage8-orders.test.mjs','tests/doorway-right-of-way-session.test.mjs','tests/breach-physical-interactions-nov8.test.mjs','tests/passage-q5-approaches.test.mjs','tests/passage-q5-live-blockers.test.mjs']},
 {name:'world-and-sites',match:/^src\/.*(?:world|site|geometry|generator|worldgen|scene|map-|floor|architecture|cover|furniture|operation-environment)/i,
  tests:['tests/breach-roadmap2-stage12-world-context.test.mjs','tests/breach-closeout-stage5-world-isolation.test.mjs','tests/breach-roadmap2-stage2-physical-integrity.test.mjs','tests/breach-scene-memory-lifecycle-p6.test.mjs','tests/eic-electrical-infrastructure.test.mjs','tests/l1-2-physical-power-controls.test.mjs','tests/l1-1-authoritative-site-power.test.mjs','tests/l1-3-powered-lighting-parity.test.mjs']},
 {name:'visibility-and-presentation',match:/^src\/.*(?:fog|visibility|intel|knowledge|breach-3d|breach-2d|render|presentation|scene|camera|lighting|sight|visual-acquisition|perception-cache)/i,
  tests:['tests/breach-grounded-body-presentation.test.mjs','tests/breach-perception-cache-performance.test.mjs','tests/breach-roadmap3-3d-disclosure.test.mjs','tests/breach-fog-visibility.test.mjs','tests/breach-closeout-stage3-presentation.test.mjs','tests/breach-scene-frame-p7.test.mjs','tests/fog-interior-occlusion-regression.test.mjs','tests/fog-exterior-unseen-apertures-regression.test.mjs']},
 {name:'replay-and-debrief',match:/^src\/.*(?:replay|debrief|after-action|mission-screen|recording|timeline|incident)/i,
  tests:['tests/breach-closeout-stage6-integration.test.mjs','tests/after-action-v4-stage1-navigation.test.mjs','tests/after-action-v4-stage2-hierarchy.test.mjs','tests/replay-r3-archive.test.mjs']},
 {name:'operator-and-equipment',match:/^src\/.*(?:operator|animation|pose|weapon|arsenal|equipment|rig|armor|gear|uniform|stock|magazine)/i,
  tests:['tests/breach-closeout-stage4-pose-output.test.mjs','tests/breach-roadmap2-stage11-animation.test.mjs','tests/operator-lab-unified-poses.test.mjs','tests/arsenal-v2-game-integration.test.mjs','tests/operator-studio-main-menu.test.mjs']},
 {name:'tactical-ui',match:/^src\/(?:breach-main\.ts|breach-runtime-loop\.ts|ui\/(?:tactical-|breach-tactical|active-watch|watch-presentation|objective-overlay-style|context-|breach-context|breach-palette))/i,
  tests:['tests/package-c4-tactical-ui-consolidation.test.mjs',
   'tests/tactical-hud-palette-controller-step7.test.mjs',
   'tests/breach-active-watch-marker.test.mjs',
   'tests/breach-here-watch-continuity.test.mjs',
   'tests/close-contact-feedback-regressions.test.mjs',
   'tests/breach-runtime-loop-step12.test.mjs']},
 {name:'presentation-styles',match:/^src\/(?:breach-style\.css|operator-studio\.css|operator-material-browser\.css|arsenal\/arsenal\.css|ui\/(?:fieldwork-design|ux-r3-hud)\.css)$/i,
  tests:['tests/visual-foundation-f5-mobile-visual-gate.test.mjs',
   'tests/release7-mobile-clarity.test.mjs',
   'tests/ux2-mobile-settings-camera.test.mjs',
   'tests/arsenal-r14-mobile-style-isolation.test.mjs',
   'tests/package-c4-tactical-ui-consolidation.test.mjs']},
 {name:'helmet-visual',match:/^src\/(?:operator-(?:headwear|helmet|wardrobe)|breach-operator-(?:headwear|appearance)|operator-visual-kit)/i,
  tests:['tests/helmet-a1-effective-appearance.test.mjs',
   'tests/helmet-h7-field-options.test.mjs',
   'tests/helmet-h7-visuals.test.mjs',
   'tests/helmet-h10-fit.test.mjs',
   'tests/helmet-h13-mount-and-compatibility.test.mjs',
   'tests/helmet-h14-pasgt-retrofit-roster.test.mjs',
   'tests/helmet-h30-reference-contour.test.mjs',
   'tests/helmet-h31c-cover-shell-penetration.test.mjs',
   'tests/helmet-b1-m1-shell.test.mjs',
   'tests/helmet-b1-m1-retention.test.mjs',
   'tests/r5-historical-helmet-d.test.mjs',
   'tests/r5-m1-cover-stage-e.test.mjs',
   'tests/operator-wardrobe-headwear.test.mjs',
   'tests/operator-wardrobe-persistence.test.mjs']},
 {name:'studio-controls',match:/^src\/(?:operator-studio|operator-material-browser|faction-reference)/i,
  tests:['tests/helmet-a2-configuration.test.mjs',
   'tests/helmet-a2-feedback.test.mjs',
   'tests/helmet-a2-studio-performance.test.mjs',
   'tests/helmet-a3-prerequisite-actions.test.mjs',
   'tests/helmet-a4-thumbnail-refresh.test.mjs',
   'tests/operator-studio-a2-presets.test.mjs',
   'tests/operator-studio-save-all-stage511.test.mjs',
   'tests/operator-studio-ux-stage58.test.mjs',
   'tests/operator-studio-main-menu.test.mjs',
   'tests/release-a-studio-resource-lifetime.test.mjs']},
 {name:'arsenal-ui',match:/^src\/arsenal\//i,
  tests:['tests/arsenal-v2-editing-ui.test.mjs',
   'tests/arsenal-r14-mobile-style-isolation.test.mjs',
   'tests/arsenal-r15-finish-ui.test.mjs',
   'tests/weapon-workbench-mobile-sockets.test.mjs']},
 {name:'app-and-campaign',match:/^src\/.*(?:campaign|operations-(?:command|content)-|career-command-policy|quick.?play|mission|config|settings|storage|menu|app-|bootstrap|main|ui\/|app\/)/i,
  tests:['tests/operations-property-variety.test.mjs','tests/operations-encounter-pacing.test.mjs','tests/operations-mission-brief.test.mjs','tests/operations-deployment-clock.test.mjs','tests/operations-squad-extraction.test.mjs','tests/campaign-portrait-lifecycle.test.mjs','tests/consolidation-stage3-app-flow.test.mjs','tests/consolidation-stage2-config-persistence.test.mjs','tests/quick-play-scenario-generator.test.mjs','tests/campaign-02.test.mjs','tests/operator-studio-main-menu.test.mjs']}
];
export const configuredTestPaths=()=>[...new Set([...baseline,...domains.flatMap(g=>g.tests)])].sort();

/** A10: a changed test must actually execute; non-source runtime inputs and
 * test/CI infrastructure require the curated critical fallback rather than a
 * misleading green check from the universal baseline alone. fileExists may be
 * supplied by tests to model removed files without modifying the worktree.
 */
export function selectCiTests(paths=[],fileExists=existsSync){
 const files=[...new Set(paths)].sort(),selected=new Set(baseline),matched=[],unknown=[];
 const changedTests=[],deletedTests=[],riskPaths=[];
 for(const group of domains)
  if(files.some(p=>group.match.test(p))){
   matched.push(group.name);
   for(const file of group.tests)selected.add(file);
  }
 for(const file of files){
  if(file.startsWith('src/')){
   if(!domains.some(g=>g.match.test(file)))unknown.push(file);
  }else if(/^tests\/.*\.test\.mjs$/.test(file)){
   if(fileExists(file)){
    selected.add(file);
    changedTests.push(file);
   }else{
    deletedTests.push(file);
    riskPaths.push(file);
   }
  }else if(
   file.startsWith('tests/')||
   file.startsWith('scripts/')||
   file.startsWith('.github/')||
   /^(?:data|public|assets|static|textures|models)\//.test(file)||
   /^[^/]+\.(?:html|css|js|mjs|ts|tsx|json|svg|png|webp|glb|gltf)$/.test(file)
  )riskPaths.push(file);
 }
 return {files,tests:[...selected].sort(),domains:matched,unknown,
  changedTests,deletedTests,riskPaths,
  runBroadCritical:unknown.length>0||riskPaths.length>0};
}
export function checkCatalog(){
 assert.equal(new Set(domains.map(g=>g.name)).size,domains.length);
 for(const group of domains){
  assert.ok(group.tests.length&&group.match instanceof RegExp);
  assert.equal(new Set(group.tests).size,group.tests.length,'Duplicates in '+group.name);
 }
 const missing=configuredTestPaths().filter(p=>!existsSync(p));
 assert.deepEqual(missing,[],'Missing A9 test references');
 return {domains:domains.length,uniqueTests:configuredTestPaths().length};
}
function diffFiles(){
 const base=process.env.CI_BASE_REF;
 if(!base)return [];
 assert.match(base,/^[a-zA-Z0-9._/-]+$/,'Unsafe CI base ref');
 const result=spawnSync('git',['diff','--name-only','--diff-filter=ACMRTD','origin/'+base+'...HEAD'],{encoding:'utf8'});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error('PR git diff failed: '+result.stderr);
 return result.stdout.trim().split('\n').filter(Boolean);
}
function userFiles(args){
 const i=args.indexOf('--files');
 if(i<0)return null;
 const files=[];
 for(let j=i+1;j<args.length&&!args[j].startsWith('--');j++)files.push(args[j]);
 return files;
}
const broadCovered=new Set(criticalTestPaths);
/** Retain the union when broad fallback is needed, but execute each test once.
 * Diff-selected test files outside that fallback still run first. */
export function selectedRegressionFiles(plan,includeBroad=plan.runBroadCritical){
 return includeBroad?plan.tests.filter(file=>!broadCovered.has(file)):plan.tests;
}

export function regressionCommands(plan,total){
 const commands=[];
 for(let i=1;i<=total;i++){
  const args=['--shard='+i+'/'+total],files=shardTestPaths(selectedRegressionFiles(plan),args);
  if(files.length)commands.push({kind:'selected',files});
 }
 if(plan.runBroadCritical)for(let i=1;i<=total;i++)commands.push({kind:'broad',args:['--shard='+i+'/'+total]});
 return commands;
}
function executeRegressionCommand(command){
 const args=command.kind==='selected'?['--experimental-strip-types','--test','--test-concurrency=1',...command.files]:['scripts/verification/breach-critical-suite.mjs',...command.args];
 console.log('CI regression '+command.kind,command.kind==='selected'?command.files.length+' files':command.args.join(' '));
 const result=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});
 if(result.error)throw result.error;if(result.status!==0)process.exit(result.status??1);
}
function main(){
 const args=process.argv.slice(2);
 if(args.includes('--check')){
  console.log('A9 CI catalog verified: '+JSON.stringify(checkCatalog()));return;
 }
 if(!args.includes('--run')&&!args.includes('--list'))
  throw Error('Use --check, --list or --run [--files paths...]');
 checkCatalog();
 const plan=selectCiTests(userFiles(args)??diffFiles());
 console.log('A9 CI selection '+JSON.stringify({files:plan.files,domains:plan.domains,unknown:plan.unknown,changedTests:plan.changedTests,deletedTests:plan.deletedTests,riskPaths:plan.riskPaths,tests:plan.tests.length,broadCritical:plan.runBroadCritical,uniqueExecutionFiles:new Set([...plan.tests,...(plan.runBroadCritical?criticalTestPaths:[])]).size}));
 if(args.includes('--list')){
  console.log([...new Set([...plan.tests,...(plan.runBroadCritical?criticalTestPaths:[])])].sort().join('\n'));
  if(plan.runBroadCritical)console.log('scripts/verification/breach-critical-suite.mjs');
  return;
 }
 const all=args.find(arg=>arg.startsWith('--all-shards='));
 if(all){
  const total=Number(all.split('=')[1]);if(!Number.isInteger(total)||total<1||total>32||args.some(a=>a.startsWith('--shard=')||a==='--broad-only'))throw Error('Invalid --all-shards=N');
  for(const shard of regressionCommands(plan,total))executeRegressionCommand(shard);
  return;
 }
 const shardArgs=args.filter(arg=>arg.startsWith('--shard='));
 const broadOnly=args.includes('--broad-only');
 const selected=shardTestPaths(selectedRegressionFiles(plan,plan.runBroadCritical&&shardArgs.length===0),args);
 if(!broadOnly&&selected.length)executeRegressionCommand({kind:'selected',files:selected});
 if(plan.runBroadCritical&&(broadOnly||shardArgs.length===0))executeRegressionCommand({kind:'broad',args:shardArgs});
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1])main();
