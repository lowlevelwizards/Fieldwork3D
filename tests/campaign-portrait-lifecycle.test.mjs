import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignPortraits} from '../src/ui/campaign/operator-portraits.ts';

class Element {
 constructor(tag='div',dataset={}){
  Object.assign(this,{tag,dataset,parent:null,children:[],hidden:false});
 }
 get isConnected(){return this.tag==='body'||!!this.parent?.isConnected;}
 contains(e){return this===e||!!e.parent&&this.contains(e.parent);}
 closest(){return this.hidden?this:this.parent?.closest()??null;}
 getClientRects(){return this.isConnected&&!this.closest()?[{}]:[];}
 append(...elements){for(const e of elements){this.children.push(e);e.parent=this;}}
 remove(){const p=this.parent;if(p){p.children=p.children.filter(e=>e!==this);this.parent=null;}}
 replaceChildren(...elements){for(const e of [...this.children])e.remove();this.append(...elements);}
 setAttribute(){}
 querySelectorAll(selector){
  const match=e=>selector==='img'?e.tag==='img':
    selector==='[data-campaign-recruit-choice]'?e.dataset.campaignRecruitChoice!==undefined:
    e.dataset.campaignPortrait!==undefined;
  return this.children.flatMap(e=>[...(match(e)?[e]:[]),...e.querySelectorAll(selector)]);
 }
 querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}

function harness(t){
 const body=new Element('body'),team=new Element(),detail=new Element();
 const squad=new Element('div',{campaignPortrait:'one'}),scoped=new Element('div',{campaignPortrait:'two'});
 body.append(team);team.append(squad,detail);detail.append(scoped);
 const captures=[];
 let frames=new Map(),frameId=0;
 const install=(name,value)=>{
  const previous=globalThis[name];
  globalThis[name]=value;
  t.after(()=>{if(previous===undefined)delete globalThis[name];else globalThis[name]=previous;});
 };
 install('document',{body,createElement:tag=>new Element(tag)});
 install('requestAnimationFrame',fn=>{frames.set(++frameId,fn);return frameId;});
 install('cancelAnimationFrame',id=>frames.delete(id));
 const c={squadIds:['one'],operators:[
  {id:'one',appearanceSeed:1,loadout:{}},{id:'two',appearanceSeed:2,loadout:{}},
 ]};
 const view=createCampaignPortraits(()=>({
  isReady:()=>true,dispose(){},
  renderModelThumbnailAsync(target,isCurrent){
   return new Promise(resolve=>captures.push({
    seed:target.appearanceSeed,
    finish:()=>resolve(isCurrent()?'data:image/png;base64,'+target.appearanceSeed:null)
   }));
  }
 }));
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const paintFrame=async()=>{const next=frames;frames=new Map();for(const fn of next.values())fn();await tick();};
 return {view,c,team,detail,squad,scoped,captures,paintFrame,tick};
}

test('a same-frame details paint does not replace the team scan',async t=>{
 const h=harness(t);
 h.view.paint(h.team,h.c);h.view.paint(h.detail,h.c);
 await h.paintFrame();
 assert.equal(h.captures[0]?.seed,1,'the first squad image must not be skipped');
 h.captures[0].finish();await h.tick();
 h.captures[1].finish();await h.tick();
 assert.equal(h.squad.dataset.portraitState,'ready');
 assert.equal(h.scoped.dataset.portraitState,'ready');
});

test('a later scoped update cannot abandon an unrelated in-flight team portrait',async t=>{
 const h=harness(t);
 h.view.paint(h.team,h.c);
 await h.paintFrame();
 h.view.paint(h.detail,h.c);
 await h.paintFrame();
 h.captures[0].finish();await h.tick();
 assert.equal(h.squad.querySelector('img')?.src,'data:image/png;base64,1');
 h.captures[1].finish();await h.tick();
 assert.equal(h.scoped.querySelector('img')?.src,'data:image/png;base64,2');
 assert.equal(h.captures.length,2,'the pending scope reuses work from the in-flight scan');
});

test('being repurposed or retired cannot receive an old image',async t=>{
 const h=harness(t);
 h.view.paint(h.team,h.c);
 await h.paintFrame();
 h.squad.dataset.campaignPortrait='two';
 h.view.paint(h.team,h.c);
 await h.paintFrame();
 h.captures[0].finish();await h.tick();
 assert.equal(h.squad.querySelector('img'),null);
 assert.equal(h.captures[1]?.seed,2);
 h.view.cancel();
 h.captures[1].finish();await h.tick();
 assert.equal(h.scoped.querySelector('img'),null);
 assert.equal(h.squad.querySelector('img'),null);
});
