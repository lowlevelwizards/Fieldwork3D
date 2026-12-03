import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,acceptContract,resolveOperation,readCampaign,hireRecruit,campaignRecruitCandidate,campaignRecruitBlock} from '../src/campaign-state.ts';
import {createCampaignRules} from '../src/campaign-rules.ts';
import {personnelProfile,personnelCompetencies,advanceServiceLinks,campaignServiceLinks,validServiceLinks,personnelMedicalCompetency} from '../src/campaign-personnel.ts';
import {sharedService} from '../src/campaign-history.ts';

const settle=(c,id,overrides={})=>{
 const job=c.contracts.find(k=>k.status==='available');
 const active=acceptContract(c,job.id);
 assert.equal(active.activeContractId,job.id);
 const report={id,contractId:job.id,day:c.day,outcome:'success',grade:'A',elapsed:70,
  participatingIds:['rook','moss'],casualties:[],objective:true,events:[],...overrides};
 const next=resolveOperation(active,report);
 assert.strictEqual(resolveOperation(next,report),next);
 return next;
};
test('templated identities are deterministic, unique and survive save; legacy names stay unchanged',()=>{
 for(const template of ['dispatch','operations','wasteland','custom']){
  const c=newCampaign(239,createCampaignRules(template));
  assert.equal(new Set(c.operators.map(o=>o.callsign)).size,4);
  assert.ok(c.operators.every(o=>o.serviceName&&o.wardrobe.skinTone));
  const copy=readCampaign(JSON.stringify(c));assert.ok(copy);
  assert.deepEqual(copy.operators.map(o=>[o.id,o.callsign,o.serviceName,o.background,o.appearanceSeed]),
    c.operators.map(o=>[o.id,o.callsign,o.serviceName,o.background,o.appearanceSeed]));
 }
 assert.equal(newCampaign(239).operators[0].callsign,'ROOK');
});
test('profile is independent of editable appearance; competencies reflect real skill',()=>{
 const p=newCampaign(42).operators[0];
 assert.deepEqual(personnelProfile({...p,appearanceSeed:99,callsign:'New'}),personnelProfile(p));
 assert.equal(personnelProfile({...p,missions:20}).experience,'Veteran');
 const q={...p,skills:{...p.skills,handling:.91}};
 assert.equal(personnelCompetencies(q)[0].key,'handling');
 assert.equal(personnelCompetencies(q)[0].level,'Expert');
});
test('shared links retain history beyond report rotation and survive save',()=>{
 let c=newCampaign(43);
 c=settle(c,'first');c=settle(c,'second');
 assert.deepEqual(sharedService(c,'rook'),[{id:'moss',count:2}]);
 c={...c,history:[],journal:[]};
 assert.deepEqual(sharedService(readCampaign(JSON.stringify(c)),'moss'),[{id:'rook',count:2}]);
 assert.equal(readCampaign(JSON.stringify({...c,serviceLinks:[...c.serviceLinks,...c.serviceLinks]})),null);
});
test('legacy ledger migration uses only retained report and verified rescue evidence',()=>{
 let c=newCampaign(43);c=settle(c,'first');c=settle(c,'second');
 const {serviceLinks,...legacy}=c;
 assert.deepEqual(campaignServiceLinks(legacy),serviceLinks);
 const r={participatingIds:['rook','rook','moss','unknown'],missingRecoveredBy:'rook'};
 const links=advanceServiceLinks([],r,['rook','moss','ash'],'ash');
 assert.equal(links.find(l=>l.a==='moss'&&l.b==='rook').count,1);
 assert.equal(links.find(l=>l.a==='ash'&&l.b==='rook').rescues,1);
 assert.ok(validServiceLinks(links,['rook','moss','ash']));
});
test('missing careers do not passively recover during other operations',()=>{
 let c=newCampaign(56);
 c={...c,operators:c.operators.map(o=>o.id==='ash'?{...o,status:'lost',missingSinceOperationId:'earlier',injuries:3,recoveryDays:7}:o)};
 const before=c.operators.find(o=>o.id==='ash');
 c=settle(c,'new-operation');
 assert.deepEqual(c.operators.find(o=>o.id==='ash'),before);
});
test('hire preview agrees with actual authorized recruit and cannot overwrite a lost career',()=>{
 let c=newCampaign(444,createCampaignRules('operations'));
 c={...c,operators:c.operators.map(o=>o.id==='ash'?{...o,status:'lost',missingSinceOperationId:'old'}:o)};
 assert.equal(campaignRecruitBlock(c),null);
 const candidate=campaignRecruitCandidate(c),before=c.operators.find(o=>o.id==='ash');
 const next=hireRecruit(c),hired=next.operators.find(o=>o.id===candidate.id);
 assert.ok(hired);assert.equal(hired.serviceName,candidate.serviceName);
 assert.equal(hired.background,candidate.background);assert.equal(hired.appearanceSeed,candidate.appearanceSeed);
 assert.deepEqual(next.operators.find(o=>o.id==='ash'),before);
 assert.ok(readCampaign(JSON.stringify(next)));
});

test('actual field care earns bounded persistent proficiency once per operation',()=>{
 let c=newCampaign(42);
 const event={id:'treatment-1',day:c.day,operatorId:'rook',operationId:'care',kind:'medical-treatment',detail:'Treated casualty'};
 const before=c.operators.find(o=>o.id==='rook');
 c=settle(c,'care',{events:[event,event,{...event,id:'another',kind:'medical-order'},{...event,id:'wrong',operationId:'other'}]});
 const p=readCampaign(JSON.stringify(c)).operators.find(o=>o.id==='rook');
 assert.equal(p.medicalService,(before.medicalService??0)+1);
 assert.ok(personnelMedicalCompetency(p).proficiency>personnelMedicalCompetency(before).proficiency);
 assert.equal(personnelMedicalCompetency({...p,medicalService:1000}).proficiency,1);
});
