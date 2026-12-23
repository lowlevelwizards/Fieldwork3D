import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,team,planNearbyInteraction} from '../src/breach-game.ts';
import {interactionTargets,interactionMarkerPoint} from '../src/ui/interaction-targets.ts';
import {projectPersonActionSurface} from '../src/ui/context-action-presentation.ts';
import {resolveTacticalPick} from '../src/ui/tactical-target-resolver.ts';
import {dispatchTacticalContextCommand} from '../src/breach-tactical-context-command.ts';
import {drawTacticalPersonStatus} from '../src/ui/tactical-person-status.ts';
import {pickTacticalTarget} from '../src/breach-tactical-picking.ts';
const action=(id)=>({id,label:id,group:'primary'});
test('A1: explicitly selected person owns even an empty menu; direct treatment stays scoped',()=>{
 const base=[action('ctxLook'),action('ctxWatch'),action('ctxSecureFirearm')];
 const empty=projectPersonActionSurface(base,true,false,true);
 assert.equal(empty.personExclusive,true);
 assert.deepEqual(empty.nonPersonActions,[]);
 assert.deepEqual(empty.personActions,[]);
 const direct=projectPersonActionSurface([...base,action('ctxTreat:patient'),action('ctxRestrainSuspect')],true,false,true);
 assert.deepEqual(direct.personActions.map(x=>x.id),['ctxTreat:patient','ctxRestrainSuspect']);
 assert.deepEqual(direct.nonPersonActions,[]);
});
test('A2: direct dot selects exact subject rather than cycling to an adjacent person',()=>{
 const a={kind:'person',personId:'a',distancePx:1,corePx:20,interactionDot:true};
 const b={kind:'person',personId:'b',distancePx:2,corePx:20};
 assert.equal(resolveTacticalPick([a,b],'rook','a').personId,'a');
 const object={kind:'object',objectId:'window:chosen',distancePx:0,corePx:15,interactionDot:true};
 assert.equal(resolveTacticalPick([object,{kind:'route',owner:'rook',distancePx:0,corePx:14}],'rook').objectId,'window:chosen');
});
test('A2: disclosure, stable object IDs, proximity scale and projection are consistent',()=>{
 const s=newSession(),a=team(s)[0];
 s.intel.mode='full-view';
 const window=(id,dx)=>({id,x:a.p.x+dx,y:a.p.y,width:48,vertical:true,open:false,integrity:2,shattered:false,operable:true});
 s.windows=[window('near',15),window('mid',55),window('far',110)];
 s.coverState=[{id:'known',x:a.p.x+20,y:a.p.y,w:12,h:12,fixture:'chair'},{id:'unknown',x:a.p.x+30,y:a.p.y,w:12,h:12,fixture:'chair'},{id:'fixed',x:a.p.x+40,y:a.p.y,w:12,h:12,fixture:'wall'}];
 s.intel.cover.clear();s.intel.cover.add(0);s.intel.cover.add(2);
 const items=interactionTargets(s,a.id);
 const find=id=>items.find(t=>t.id===id);
 assert.ok(find('window:near').radius>find('window:mid').radius);
 assert.equal(find('window:far'),undefined,'distant window is not advertised as actionable');
 assert.ok(find('prop:known'));assert.equal(find('prop:known').glyph,'furniture');assert.equal(find('prop:unknown'),undefined);assert.equal(find('prop:fixed'),undefined);
 assert.deepEqual(interactionMarkerPoint(find('window:near'),p=>({...p}),true),{x:a.p.x+15,y:a.p.y});
 assert.equal(interactionTargets(s,'missing').length,0);
});
test('A3: chosen window and prop never substitute a closer object',()=>{
 const s=newSession(),a=team(s)[0];s.intel.mode='full-view';
 const make=(id,dx)=>({id,x:a.p.x+dx,y:a.p.y,width:48,vertical:true,open:false,integrity:2,shattered:false,operable:true});
 s.windows=[make('nearest',12),make('chosen',25)];
 assert.ok(planNearbyInteraction(s,a.id,'open-window',undefined,undefined,'window:chosen'));
 assert.equal(a.plan.at(-1).objectId,'window:chosen');
 const prior=structuredClone(a.plan);
 assert.equal(planNearbyInteraction(s,a.id,'open-window',undefined,undefined,'window:missing'),false);
 assert.deepEqual(a.plan,prior);
 s.coverState=[{id:'nearest',x:a.p.x+10,y:a.p.y,w:12,h:12,fixture:'chair'},{id:'chosen',x:a.p.x+23,y:a.p.y,w:12,h:12,fixture:'chair'}];
 s.intel.cover.clear();s.intel.cover.add(0);s.intel.cover.add(1);
 assert.ok(planNearbyInteraction(s,a.id,'push',undefined,undefined,'prop:chosen'));
 assert.equal(a.plan.at(-1).objectId,'prop:chosen');
 const planned=structuredClone(a.plan);s.intel.cover.delete(1);
 assert.equal(planNearbyInteraction(s,a.id,'push',undefined,undefined,'prop:chosen'),false);
 assert.deepEqual(a.plan,planned);
});
test('A3: focused context dispatch authors the exact selected window',()=>{
 const s=newSession(),a=team(s)[0];s.intel.mode='full-view';
 const make=(id,dx,open)=>({id,x:a.p.x+dx,y:a.p.y,width:48,vertical:true,open,integrity:2,shattered:false,operable:true});
 s.windows=[make('closer',10,true),make('chosen',20,false)];
 const result=dispatchTacticalContextCommand({state:s,selected:a.id,actor:a,node:undefined,door:undefined,selectedActiveWatch:false,action:'ctxWindow',objectFocusId:'window:chosen',medicalCandidate:()=>null});
 assert.equal(result.outcome,'accepted');
 assert.equal(a.plan.at(-1).objectId,'window:chosen');assert.equal(a.plan.at(-1).interaction,'open-window');
});


test('casualties have one status cue and no action badge at any range',()=>{
 const s=newSession(),[selected,ally]=team(s);
 const [hostile,active]=s.operators.filter(a=>a.side==='red');
 s.intel.mode='full-view';
 s.phase='running';
 selected.p={x:100,y:100};
 ally.p={x:255,y:100};ally.health=0;
 hostile.p={x:200,y:100};hostile.health=0;
 active.p={x:270,y:160};
 const targets=()=>interactionTargets(s,selected.id,true);
 assert.equal(targets().some(t=>t.id===hostile.id),false);
 assert.equal(targets().some(t=>t.id===ally.id),false);
 assert.ok(targets().some(t=>t.id===active.id&&t.status==='active'));
 const screen={x:120,y:120};
 const picked=pickTacticalTarget({screen,pointerKind:'touch',state:s,replaying:false,
  selected:selected.id,selectedNode:null,doorFocusId:null,viewMode:'iso',
  worldToScreen:(p,h)=>p===hostile.p&&h===4?screen:{x:900+p.x,y:900+p.y},
  executionProblemStatus:()=>null,executionMarkerPoint:()=>({x:0,y:0}),displayRouteCache:null});
 assert.equal(picked?.personId,hostile.id);
 assert.equal(picked?.interactionDot,undefined,'picked the body, not an invisible dot');
 hostile.p={x:130,y:100};
 assert.equal(targets().some(t=>t.id===hostile.id),false);
 const marks=[];
 let path=[];
 const methods={
  beginPath:()=>{path=[];},arc:(x,y,r)=>path.push({x,r}),
  fill:()=>marks.push(...path),stroke:()=>{if(path.some(p=>p.r===15))marks.push(...path)}
 };
 const ctx=new Proxy(methods,{get:(o,k)=>o[k]??(()=>{})});
 const project=(p)=>({x:p.x*10,y:p.y*10});
 const draw=focus=>{marks.length=0;drawTacticalPersonStatus(ctx,s,project,false,1,focus,selected.id);};
 const cueFor=a=>marks.filter(m=>Math.abs(m.x-a.p.x*10)<35).map(m=>m.r);
 draw(null);
 assert.deepEqual(cueFor(ally),[4],'a downed ally retains one fallback dot');
 assert.deepEqual(cueFor(hostile),[],'a non-bleeding hostile does not get an extra cue');
 hostile.downedAt=1;
 hostile.medical.wounds=[{bleeding:1,stabilized:false}];
 draw(null);
 assert.equal(cueFor(hostile).length,1,'the clinical dot is sufficient');
 draw(hostile.id);
 assert.deepEqual(cueFor(hostile),[11],'selecting replaces the clinical dot with the badge, not a second ring');
 ally.downedAt=1;
 ally.medical.wounds=[{bleeding:1,stabilized:false}];
 draw(ally.id);
 assert.deepEqual(cueFor(ally),[11],'friendly badge supersedes both fallback and selection ring');
});

test('nearby casualty cue and body use forgiving real picker targets without adding markers',()=>{
 const s=newSession(),[selected,ally]=team(s);
 const hostile=s.operators.find(a=>a.side==='red');
 s.intel.mode='full-view';s.phase='running';
 selected.p={x:100,y:100};
 ally.p={x:130,y:100};ally.health=0;ally.downedAt=1;
 ally.medical.wounds=[{bleeding:1,stabilized:false}];
 hostile.p={x:100,y:130};hostile.health=0;
 const anchor={x:100,y:100};
 const project=(p,h)=>p===ally.p?anchor:p===hostile.p?{x:200,y:100}:{x:900+p.x,y:900+p.y};
 const pick=(screen,pointerKind='touch',personFocusId=null)=>pickTacticalTarget({
  screen,pointerKind,state:s,replaying:false,selected:selected.id,selectedNode:null,doorFocusId:null,personFocusId,
  viewMode:'iso',worldToScreen:project,executionProblemStatus:()=>null,executionMarkerPoint:()=>({x:0,y:0}),displayRouteCache:null
 });
 // Clinical dot is 43px from the body; the previous center-only picker missed it.
 const badge=pick({x:127,y:66});
 assert.equal(badge?.personId,ally.id);assert.equal(badge?.interactionDot,true);
 assert.equal(pick({x:146,y:66})?.personId,ally.id,'a nearby cue has a finger-sized target');
 assert.equal(pick({x:146,y:66},'mouse'),null,'mouse remains precise');
 assert.equal(pick({x:230,y:100})?.personId,hostile.id,'nearby body has a forgiving halo');
 s.phase='planning';
 assert.equal(pick({x:127,y:66})?.personId,ally.id,'the same cue works in planning');
 s.phase='running';
 ally.p.x=200;hostile.p.y=200;
 assert.equal(pick({x:146,y:66}),null,'far cues do not acquire a large touch halo');
 assert.equal(pick({x:230,y:100}),null,'far bodies retain ordinary precision');
 assert.equal(pick({x:127,y:66})?.personId,ally.id,'painted distant clinical cue itself still works');
 // Hidden bodies cannot be picked even if screen projection would put them
 // on a perfectly accessible tap location.
 s.intel.mode='exterior-known';
 hostile.p.x=100000;hostile.p.y=100000;
 assert.equal(pick({x:200,y:100}),null);
});
