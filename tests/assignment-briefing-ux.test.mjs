import test from 'node:test';import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {calendarProjection,responseWindowView} from '../src/dispatch-response-calendar.ts';
import {summarizeCareerCase,filterCareerCases} from '../src/ui/campaign/cases-summary.ts';
import {campaignEnvironment} from '../src/equipment-operation-environment.ts';
import {campaignEnemyContext} from '../src/campaign-rules.ts';
test('compact facts preserve public case facts, canonical funding and ordering without mutation',()=>{for(const legacy of [true,false]){const c=newDispatchPatrolCareer(812,legacy),raw=JSON.stringify(c),open=calendarProjection(c).open;assert.deepEqual(filterCareerCases(c,'all',open),open);for(const k of open){const p=summarizeCareerCase(c,k),e=campaignEnvironment(k.seed,campaignEnemyContext('mission',c),k.dispatchCase?.careerBand,k.dispatchCase?.environmentPolicy);assert.equal(p.exceptionalConditions,e.mode!=='day'||e.power!=='supplied');assert.equal(p.reward,legacy?k.reward:110);assert.equal(p.deadline,k.deadline);assert.equal(p.window.days,responseWindowView(k,c.day).days);assert.ok(p.deadlineLabel);assert.ok(p.lead);}assert.equal(JSON.stringify(c),raw);}});
