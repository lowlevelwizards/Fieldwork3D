import assert from 'node:assert/strict';
import test from 'node:test';
import {activateSite} from '../src/breach-core.ts';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {newSession,planCivilianInteraction,planMove,planWatch,stepSession,team,toggling}
  from '../src/breach-game.ts';
import {uncrossed} from '../src/breach-locomotion.ts';
import {angleDifference} from '../src/breach-plan.ts';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';

const p=(x,y)=>({x,y});
function session(){
  return newSession(0,undefined,'full-view','standard','hold',{
    seed:1833,name:'Evacuation gait',layout:'corridor',training:true,rooms:[],roomCount:0,
    doors:[],cover:[],walls:[],entrance:p(150,150),
    spawn:[p(150,150),p(320,300),p(340,300),p(360,300)],
    enemies:[],windows:[],objective:p(400,400),extract:p(395,390),
    bounds:{minX:0,minY:0,maxX:450,maxY:450}
  });
}

for(const evacuate of [true,false]){
  test(`a ${evacuate?'civilian evacuation turn':'normal WATCH turn'} hands off to moving WATCH with valid planted boots`,()=>{
    const s=session(),a=team(s)[0],motion=new ReplayMotionRecorder();
    const world=sessionWorldGeometry(s),watch=p(150,215);
    a.firePolicy='hold';a.heading=0;a.weaponYaw=0;
    const goal=p(150-44*Math.sqrt(3),194);
    const person=createCivilian({id:'civ:r1',role:'bystander',persona:'steady',
      activity:'waiting',position:p(132,150),heading:0,roomId:'r',appearanceSeed:7});
    person.state='compliant';
    if(evacuate)s.civilians.push(person);
    try{
      assert.ok(planWatch(s,a.id,watch,undefined,'here'));
      assert.ok(planMove(s,a.id,goal));
      if(evacuate){
        assert.ok(planCivilianInteraction(s,a.id,person.id,'evacuate'));
        assert.equal(a.plan[0].interaction,'evacuate-civilian');
      }
      toggling(s);
      let previous,spoken=false,swings=0,sameContact=0;
      const sampleTimes=[];
      for(let i=0;i<240;i++){
        stepSession(s,1/60);
        motion.record(s.seconds,[a],s.doors,world);
        if(i===67||i===74||i===140)sampleTimes.push(s.seconds);
        const feet=motion.contactEvidence(a.id,s.seconds,a.p);
        const yaw=motion.presentation(s.seconds,[a.id],false).pelvisYaw[a.id];
        assert.ok(feet.every(f=>f.validity==='valid'),
          'a valid recorded anchor prevents render-side foot sliding on tick '+i);
        assert.ok(uncrossed(feet[0].target.position,feet[1].target.position,-yaw,0),
          'boots do not cross relative to the pelvis on tick '+i);
        for(let j=0;j<2;j++){
          if(!feet[j].target.contact)swings++;
          if(feet[j].supportIndex!==null&&previous?.[j].supportIndex===feet[j].supportIndex){
            assert.deepEqual(feet[j].target.position,previous[j].target.position);
            sameContact++;
          }
        }
        if(person.directedMovement?.kind==='evacuate')spoken=true;
        previous=feet;
      }
      assert.equal(spoken,evacuate);
      assert.ok(swings>20&&sameContact>100);
      assert.ok(Math.hypot(a.p.x-goal.x,a.p.y-goal.y)<=5.1);
      assert.equal(a.plan.length,0);
      assert.deepEqual(a.aimInstruction?.point,watch);
      const bearing=Math.atan2(watch.y-a.p.y,watch.x-a.p.x);
      assert.ok(Math.abs(angleDifference(a.heading,bearing))<.08);
      const archived=new ReplayMotionRecorder();
      archived.loadArchive(motion.toArchive());
      for(const time of sampleTimes.reverse())
        assert.deepEqual(archived.presentation(time,[a.id],false),motion.presentation(time,[a.id],false));
    }finally{activateSite(null);}
  });
}
