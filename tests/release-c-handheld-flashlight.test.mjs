import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession} from '../src/breach-game.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {effectiveOperatorLightKind,handheldLightHeld,portableLightBlocker,handheldSidearmReloadScale} from '../src/equipment-weapon-light-operations.ts';
import {dropHandheldFlashlight,retrieveHandheldFlashlight} from '../src/breach-handheld-flashlight.ts';
import {activeWeaponLightSources} from '../src/equipment-portable-light-sources.ts';
import {snapshot,applyReplayFrame} from '../src/breach-replay.ts';
function setup(){
 const s=newSession(),a=s.operators.find(a=>a.id==='rook');
 a.equipment=setEquipmentChoice(initialEquipmentLoadout(),'utility','utility-light');
 a.equipment.slots.primary='primary-none';a.weaponLightOn=true;
 a.secondarySwitch={active:'holstered',desired:'holstered',fraction:0};
 a.plan=[];return {s,a};
}
test('C0: one held lamp, temporarily stowed for incompatible actions',()=>{
 const {a}=setup();
 assert.equal(effectiveOperatorLightKind(a),'portable');
 a.equipment.slots.primary='primary-carbine';
 a.secondarySwitch={active:'primary',desired:'primary',fraction:0};
 assert.equal(portableLightBlocker(a),'LONG GUN');assert.equal(handheldLightHeld(a),false);
 a.secondarySwitch={active:'secondary',desired:'secondary',fraction:1};
 assert.equal(handheldLightHeld(a),true);assert.equal(handheldSidearmReloadScale(a),1.25);
 for(const kind of ['door','interact','reload','tool','treat','flash']){
  const busy={...a,plan:[{kind}]};
  assert.equal(handheldLightHeld(busy),false,kind);
  assert.equal(busy.weaponLightOn,true);
 }
 assert.equal(handheldLightHeld({...a,secondarySwitch:{active:'primary',desired:'secondary',fraction:.4}}),false);
 assert.equal(handheldLightHeld(a),true);
 a.lastThrowAt=10;assert.equal(handheldLightHeld(a,10.3),false);assert.equal(handheldLightHeld(a,10.71),true);
});
test('C5: drop is unique, remains in world through owner motion/down, and is replayed',()=>{
 const {s,a}=setup(),before=snapshot(s);
 const p={...a.p};
 assert.equal(dropHandheldFlashlight(s,a),true);
 assert.equal(dropHandheldFlashlight(s,a),false);
 assert.equal(handheldLightHeld(a),false);
 const dropped=snapshot(s);
 a.p={x:p.x+100,y:p.y};a.health=0;
 const sources=activeWeaponLightSources([a],s.doors);
 assert.equal(sources.length,1);assert.deepEqual(sources[0].p,p);
 assert.equal(sources[0].id,'dropped-light:'+a.id);
 assert.equal(retrieveHandheldFlashlight(s,a,()=>true),false);
 applyReplayFrame(s,before);assert.equal(a.droppedFlashlight,null);
 applyReplayFrame(s,dropped);assert.deepEqual(a.droppedFlashlight.p,p);
 assert.equal(a.weaponLightOn,false);
});

test('portable light waits for the door hand, including release, without losing the toggle',()=>{
 const {a}=setup();
 a.lastDoorId='test-door';a.lastDoorAt=8;a.lastDoorMethod='open';
 assert.equal(handheldLightHeld(a,9.05),false);
 assert.equal(handheldLightHeld(a,9.2),true);
 a.doorHandContact={mode:'leaf',point:{x:0,y:0},startedAt:9,releasedAt:10};
 assert.equal(handheldLightHeld(a,10.02),false);
 assert.equal(handheldLightHeld(a,10.5),true);
 assert.equal(a.weaponLightOn,true);
});
