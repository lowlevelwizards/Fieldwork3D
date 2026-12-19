import assert from 'node:assert/strict';
import test from 'node:test';
import {playtestContextText} from '../src/ui/fieldwork-playtest-context.ts';

const session={
 missionType:'hold',phase:'executing',variant:4,seconds:13.126,lightingMode:'evening',deploymentMinute:1170,
 site:{seed:4231,scale:'standard',archetype:'house',planFamily:'hall',name:'private notes'},
 sitePower:{circuits:{'mains:0':false,'mains:1':false,'backup:emergency':false}},
 operators:[{name:'private name'}],reports:['private report']
};
test('playtest context copies only the compact evidence needed to triage a mission',()=>{
 assert.equal(playtestContextText({session,build:'1c852bd850b7-example',mode:'Operations',
  view:'iso',replay:false,entry:'FRONT'}),[
  'FIELDWORK PLAYTEST · 1c852bd850b7-example',
  'Operations · hold · house · standard · hall · seed 4231',
  '13.13s · executing · ISO · entry FRONT',
  '19:30 Dusk · Power outage',
 ].join('\n'));
});

test('legacy and replay context does not mix in a live entry or infer origin from the open menu',()=>{
 const copy=playtestContextText({session:{...session,seconds:2,site:undefined,sitePower:undefined,
  deploymentMinute:undefined},build:'bad\nhttps://example.test/',mode:'Private campaign',view:'plan2d',replay:true,entry:'SIDE'});
 assert.equal(copy,[
  'FIELDWORK PLAYTEST · local or unstamped','Replay · hold · variant 4',
  '2.00s · replay position · 2D','Evening',
 ].join('\n'));
});
