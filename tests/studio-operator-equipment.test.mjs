import test from 'node:test';
import assert from 'node:assert/strict';
import {mountStudioShell} from '../src/studio/shell.ts';
import {createStudioOperatorEquipment} from '../src/studio/operator-equipment.ts';
import {createEquipmentWorkspace} from '../src/ui/equipment-workspace.ts';

// Minimal instrumented DOM port: lifecycle tests, not browser/layout acceptance.
class Node {
 constructor(doc,tag){
  this.ownerDocument=doc;this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.handlers={};this.parent=null;this.hidden=false;this.disabled=false;
  this.style={setProperty:(k,v)=>{this.style[k]=v;},removeProperty:k=>{delete this.style[k];}};
  this.classList={add:token=>{const tokens=new Set((this.className??'').split(/\s+/).filter(Boolean));tokens.add(token);this.className=[...tokens].join(' ');}};
 }
 get parentNode(){return this.parent;}
 get childElementCount(){return this.children.length;}
 prepend(...children){for(const child of children.reverse()){child.remove();child.parent=this;this.children.unshift(child);}}
 append(...children){for(const child of children){child.remove();child.parent=this;this.children.push(child);}}
 insertBefore(child,before){if(before===null){this.append(child);return child;}assert.equal(before.parent,this);child.remove();child.parent=this;this.children.splice(this.children.indexOf(before),0,child);return child;}
 replaceChildren(...children){for(const child of this.children)child.parent=null;this.children=[];this.append(...children);}
 contains(node){return node===this||this.children.some(c=>c.contains(node));}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}}
 setAttribute(key,value){this.attrs[key]=String(value);}
 addEventListener(key,handler){this.handlers[key]=handler;}
 matches(selector){
  const tag=selector.match(/^[a-z][\w-]*/i)?.[0];
  if(tag&&this.tag!==tag)return false;
  for(const [,name] of selector.matchAll(/\.([\w-]+)/g)){if(!(this.className??'').split(/\s+/).includes(name))return false;}
  for(const [,name,value] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)){
   const data=name.startsWith('data-')?name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase()):null;
   const actual=data?this.dataset[data]:name==='hidden'||name==='open'?this[name]?true:undefined:this.attrs[name];
   if(actual===undefined||value!==undefined&&String(actual)!==value)return false;
  }
  assert.ok(tag||selector.startsWith('.')||selector.startsWith('['),'unsupported fake DOM selector '+selector);
  return true;
 }
 querySelectorAll(selector){const result=[];for(const child of this.children){if(child.matches(selector))result.push(child);result.push(...child.querySelectorAll(selector));}return result;}
 querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 closest(selector){return this.matches(selector)?this:this.parent?.closest(selector)??null;}
 click(){if(this.disabled)return;this.focus();this.handlers.click?.({preventDefault(){}});if(this.type==='submit')this.closest('form')?.handlers.submit?.({preventDefault(){}});}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
 focus(){this.ownerDocument.activeElement=this;}
 get isConnected(){return this.ownerDocument.body.contains(this);}
 find(predicate){if(predicate(this))return this;for(const c of this.children){const hit=c.find(predicate);if(hit)return hit;}}
}
const errors=[];
test.afterEach(()=>{const failures=errors.splice(0);assert.equal(failures.length,0,failures.map(error=>error.stack??String(error)).join('\n'));});
const previousHTMLElement=globalThis.HTMLElement;
globalThis.HTMLElement=Node;
test.after(()=>{if(previousHTMLElement===undefined)delete globalThis.HTMLElement;else globalThis.HTMLElement=previousHTMLElement;});
function setup(){
 const listeners=new Map();
 const doc={activeElement:null,defaultView:{location:{search:'?studioDebug=1'}},createElement(tag){return new Node(this,tag);},
  addEventListener(key,handler){if(!listeners.has(key))listeners.set(key,new Set());listeners.get(key).add(handler);},
  removeEventListener(key,handler){listeners.get(key)?.delete(handler);}};
 doc.body=doc.createElement('body');const host=doc.createElement('div');doc.body.append(host);
 const counts={previews:0,releases:0,galleries:0,retired:0,updates:0};const edits=[],views=[],galleries=[];
 let locked=false,accept=true,missing=false;const members=new Map(['rook','moss'].map(id=>[id,{id,weapon:'m4',appearanceSeed:1,loadout:{slots:{primary:'m4',head:'none',belt:'none'}},magazines:[]}]));
 const originals=structuredClone(members);
 const source=()=>new Map([['primary',{value:'m4',options:[]}],['head',{value:'none',options:[]}],['belt',{value:'none',options:[]}]]);
 const workspace=createEquipmentWorkspace({
  createPreview:(host,id,w,seed,kit,config,mags,wardrobe,focus,azimuth)=>{
   counts.previews++;const p={id,azimuth:azimuth??0,zoom:1,focus,kit,tap:null,disposed:false,
    isReady(){return !this.disposed;},setOnTapSlot(fn){this.tap=fn;},dispose(){this.disposed=true;counts.releases++;},
    setOperatorId(id){this.id=id;},attachHost(){},updateEquipment(w,s,k){this.kit=k;counts.updates++;},
    getAzimuth(){return this.azimuth;},setAzimuth(n){this.azimuth=n;},getZoomScale(){return this.zoom;},setZoomScale(n){this.zoom=n;},getStudioCameraMemory(){return {azimuth:this.azimuth,zoom:this.zoom};},restoreStudioCameraMemory(m){this.azimuth=m.azimuth;this.zoom=m.zoom;},resetZoom(){this.zoom=1;},refitStudioCamera(){},orbitStudioTo(n){this.azimuth=n;},focusStudioComponent(frame){this.focus=frame.area;},setStudioIdleVariation(active,weapon){this.idleVariation={active,weapon};},setStudioGearContext(slot,component,active){this.gearContext={slot,component,active};},setStudioSidearmContext(active){this.sidearm=active;},setInspectionPose(pose){this.pose=pose;},setInspectionAnimation(active){this.animation=active;},playStudioEquipFeedback(slot){this.feedback=slot;},clearTransientSelection(){},focusOn(f){this.focus=f;},setSelectedSlot(s){this.slot=s;},setWeaponPresentation(held){this.held=held;},setClothesOnly(value){this.clothesOnly=value;},setStudioInspectionState(held,clothes,pose,animation){this.held=held;this.clothesOnly=clothes;this.pose=pose;this.animation=animation;},selectItemDot(){},renderModelThumbnailAsync(t){return Promise.resolve(t.itemId);}};
   views.push(p);return p;
  },
  createGallery:options=>{counts.galleries++;const g={options,slot:null,root:options.host,show(s){this.slot=s;},getActive(){return this.slot;},dispose(){counts.retired++;}};galleries.push(g);return g;}
 });
 const operators=createStudioOperatorEquipment({readOriginal:id=>originals.get(id)??null,resetAppearance:id=>{const m=members.get(id);members.set(id,{...m,wardrobe:originals.get(id).wardrobe});return true;},readOperator:id=>missing||!members.has(id)?null:{member:members.get(id),sources:source(),locked,thumbnailTarget:(slot,itemId)=>({kind:'gear',slot,itemId})},
  equip:(id,slot,itemId)=>{edits.push([id,slot,itemId]);if(!accept)return false;const m=members.get(id);members.set(id,{...m,loadout:{slots:{...m.loadout.slots,[slot]:itemId}}});return true;},onAdvanced:id=>edits.push(['advanced',id])},()=>workspace);
 const shell=mountStudioShell(host,{context:{mode:'quick',operatorId:'rook',returnTo:'board'},workspaces:{operators,arsenal:()=>({update(){},dispose(){}})},canLeave:()=>true,onClose:()=>{},onError:error=>errors.push(error)});
 assert.equal(errors.length,0,errors.map(error=>error.stack??String(error)).join('\n'));
 return {host,shell,counts,edits,views,galleries,workspace,members,lock:v=>locked=v,accept:v=>accept=v,missing:v=>missing=v,button:slot=>host.find(n=>n.dataset.slot===slot),group:id=>host.find(n=>n.dataset.group===id)};
}
test('actual workspace owner reuses preview and gallery for category changes; drawer closes and reopens',()=>{
 const s=setup();assert.equal(s.counts.previews,1);assert.equal(s.counts.galleries,0);
 s.group('head').click();assert.equal(s.galleries.at(-1).slot,'head');assert.equal(s.views[0].focus,'head');
 s.group('gear').click();assert.equal(s.counts.galleries,1);assert.equal(s.counts.previews,1);assert.equal(s.galleries[0].slot,'belt');
 s.group('gear').click();assert.equal(s.counts.retired,1);assert.equal(s.views[0].focus,'full');assert.equal(s.shell.route.category,null);
 s.views[0].tap('head');assert.equal(s.counts.galleries,2);s.shell.dispose();assert.equal(s.counts.releases,1);
});
test('host-authorized equip refreshes actual kit; rejected and retired callbacks cannot leave stale selection',()=>{
 const s=setup();s.shell.selectCategory('head');const old=s.galleries.at(-1).options;
 old.onEquip('head','ach');assert.deepEqual(s.edits,[['rook','head','ach']]);assert.equal(s.views[0].kit.slots.head,'ach');assert.equal(s.counts.previews,1);
 old.onEquip('head','stale');assert.equal(s.edits.length,1);
 s.accept(false);const next=s.galleries.at(-1).options;next.selectedItems.set('head','rejected');next.onEquip('head','rejected');assert.equal(s.workspace.memoryFor('rook').selectedItems.has('head'),false);assert.equal(s.views[0].kit.slots.head,'ach');
 const oldButton=s.group('head');s.lock(true);s.shell.selectOperator('moss','head');oldButton.click();assert.equal(s.shell.route.category,'head');s.galleries.at(-1).options.onEquip('head','no');assert.equal(s.edits.length,2);s.shell.dispose();
});
test('Arsenal return restores per-operator orbit and gallery memory; missing snapshot releases preview',()=>{
 const s=setup();s.shell.selectCategory('primary');s.views[0].azimuth=1.4;s.views[0].zoom=.8;s.workspace.memoryFor('rook').scrollPositions.set('primary',42);
 const old=s.galleries[0].options;old.onArsenal();assert.equal(s.shell.route.workspace,'arsenal');assert.equal(s.counts.releases,1);old.onEquip('primary','stale');assert.equal(s.edits.length,0);
 s.shell.back();assert.equal(s.shell.route.category,'primary');assert.equal(s.views.at(-1).azimuth,1.4);assert.equal(s.views.at(-1).zoom,.8);assert.equal(s.galleries.at(-1).options.scrollPositions.get('primary'),42);
 s.missing(true);s.shell.selectOperator('moss','belt');assert.equal(s.workspace.preview,null);assert.equal(s.counts.releases,2);s.shell.dispose();
});

test('ordinary equipment edits preserve category control identity and operator switches retire it',()=>{
 const s=setup();s.shell.selectCategory('head');const button=s.group('head');
 s.galleries.at(-1).options.onEquip('head','ach');
 assert.equal(s.group('head'),button,'same operator retains its navigation nodes');
 s.shell.selectOperator('moss','head');assert.notEqual(s.group('head'),button);
 button.click();assert.equal(s.shell.route.category,'head');s.shell.dispose();
});

test('new operators do not inherit another operator camera, returning restores both zoom and orbit',()=>{
 const s=setup();s.views[0].azimuth=2;s.views[0].zoom=.7;
 s.shell.selectOperator('moss','head');assert.equal(s.views[0].azimuth,.72);assert.equal(s.views[0].zoom,1);
 s.views[0].azimuth=1;s.views[0].zoom=1.3;s.shell.selectOperator('rook','head');assert.equal(s.views[0].azimuth,2);assert.equal(s.views[0].zoom,.7);
 s.shell.selectOperator('moss','head');assert.equal(s.views[0].azimuth,1);assert.equal(s.views[0].zoom,1.3);s.shell.dispose();
});

test('view popover closes on operator or category changes rather than obscuring the preview',()=>{
 const s=setup();const view=s.host.find(n=>n.tag==='button'&&n.textContent==='View');
 assert.ok(view);view.click();assert.equal(view.attrs['aria-expanded'],'true');
 s.shell.selectCategory('head');assert.equal(view.attrs['aria-expanded'],'false');
 view.click();assert.equal(view.attrs['aria-expanded'],'true');
 s.shell.selectOperator('moss','head');assert.equal(view.attrs['aria-expanded'],'false');
 s.shell.dispose();
});

test('saved-look comparison is read-only, retires editing callbacks and restores draft/category',()=>{
 const s=setup();s.shell.selectCategory('head');s.galleries.at(-1).options.onEquip('head','ach');
 const stale=s.galleries.at(-1).options;const compare=s.host.find(n=>n.tag==='button'&&n.textContent==='Compare saved look');
 assert.equal(compare.disabled,false);s.host.find(n=>n.attrs['aria-label']==='Operator actions').click();compare.click();assert.equal(s.views[0].kit.slots.head,'none');assert.equal(s.views[0].focus,'full');assert.equal(s.shell.route.category,'head');
 stale.onEquip('head','stale');assert.equal(s.edits.length,1);
 const back=s.host.find(n=>n.tag==='button'&&n.textContent==='Return to editing');assert.equal(back.hidden,false);back.click();
 assert.equal(s.views[0].kit.slots.head,'ach');assert.equal(s.galleries.at(-1).slot,'head');assert.equal(back.hidden,true);assert.equal(s.edits.length,1);s.shell.dispose();
});

test('restore saved appearance preserves equipped changes and is unavailable for a clean look',()=>{
 const s=setup();const restore=s.host.find(n=>n.textContent==='Restore saved appearance');assert.equal(restore.disabled,true);
 const m=s.members.get('rook');s.members.set('rook',{...m,wardrobe:{test:'edited'}});
 s.shell.selectCategory('head');s.galleries.at(-1).options.onEquip('head','ach');assert.equal(restore.disabled,false);
 s.host.find(n=>n.attrs['aria-label']==='Operator actions').click();restore.click();
 assert.deepEqual(s.members.get('rook').wardrobe,{test:'edited'},'confirmation must precede mutation');
 s.host.find(n=>n.tag==='button'&&n.textContent==='Confirm').click();assert.equal(s.members.get('rook').wardrobe,undefined);assert.equal(s.members.get('rook').loadout.slots.head,'ach');assert.equal(restore.disabled,true);s.shell.dispose();
});

test('named view shortcuts use the heading-zero world axes, not local authoring axes',()=>{
 const s=setup();s.host.find(n=>n.tag==='button'&&n.textContent==='View').click();for(const [label,angle] of [['Front',0],['Side',Math.PI/2],['Back view',Math.PI]]){
  s.host.find(n=>n.textContent===label).click();assert.equal(s.views[0].azimuth,angle);
 }s.shell.dispose();
});
