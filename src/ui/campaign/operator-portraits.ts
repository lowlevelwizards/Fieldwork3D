import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import {CampaignKitPreview,type EquipmentThumbnailTarget} from '../../equipment-preview.ts';
import {campaignPerfEnabled,recordCampaignMeasure} from './workspace-lifecycle.ts';
import {studioThumbnailKey,readStudioThumbnail,rememberStudioThumbnail} from '../../studio/thumbnail-cache.ts';
import {targetFor,resolveCampaignPortraitTarget} from './portrait-target.ts';
/** Static portraits from committed wardrobe and equipment, not fictional faces.
 * One transient Studio preview per batch, one sequential readback queue.
 * No renderer per card. Cache remains local to this CampaignScreen. */
export function createCampaignPortraits(){
 const cache=new Map<string,string>();
 let revision=0,tail:Promise<void>=Promise.resolve();
 let frame:number|null=null;
 const pending=new Map<HTMLElement,CampaignState>();
 let snapshot:CampaignState|null=null;
 const queued=new Map<string,{person:CampaignOperator;target:EquipmentThumbnailTarget;hosts:Set<HTMLElement>}>();
 let draining=false;
 const mountedKeys=new WeakMap<HTMLElement,string>();
 function cancel(){revision++;snapshot=null;pending.clear();queued.clear();if(frame!==null){cancelAnimationFrame(frame);frame=null;}}
 function paint(root:HTMLElement,c:CampaignState){
  if(snapshot!==c){cancel();snapshot=c;}
  pending.set(root,c);
  if(frame!==null)return;
  frame=requestAnimationFrame(()=>{frame=null;const jobs=[...pending];pending.clear();for(const [scope,state] of jobs)paintNow(scope,state);drain();});
 }
 function paintNow(root:HTMLElement,c:CampaignState){
  if(!root.isConnected||root.hidden)return;
  const started=performance.now();
  const measure=campaignPerfEnabled();
  let hits=0,retained=0;
  const token=revision;
  const current=()=>token===revision;
  const groups=new Map<string,{person:CampaignOperator;target:EquipmentThumbnailTarget;hosts:HTMLElement[]}>();
  const visualKeys=new Map<string,string>();
  const people=new Map(c.operators.map(p=>[p.id,p]));
  const base=c.operators.find(p=>c.squadIds.includes(p.id))??c.operators[0];
  for(const host of root.querySelectorAll<HTMLElement>('[data-campaign-portrait],[data-campaign-asset]')){
   if(host.closest('[hidden]')||!host.getClientRects().length)continue;
   const asset=host.dataset.campaignAsset;
   const person=people.get(host.dataset.campaignPortrait??'')??(asset?base:undefined);
   if(!person)continue;
   const target=resolveCampaignPortraitTarget(person,host.dataset);if(!target)continue;
   // Standalone sidearms already use the shared geometry-only cache key;
   // avoid serializing the wearer at all for those targets.
   let visualKey:string|null=null;
   if(asset&&!(target.kind==='gear'&&target.secondaryPreview)){visualKey=visualKeys.get(person.id)??JSON.stringify(targetFor(person,false));visualKeys.set(person.id,visualKey);}
   const key=studioThumbnailKey(visualKey,target);
   if(mountedKeys.get(host)===key&&host.querySelector('img')){retained++;continue;}
   const group=groups.get(key);
   if(group)group.hosts.push(host);else groups.set(key,{person,target,hosts:[host]});
  }
  function show(hosts:Iterable<HTMLElement>,data:string,key:string){
   for(const host of hosts)if(current()&&host.isConnected&&!host.closest('[hidden]')&&host.getClientRects().length){
    const image=document.createElement('img');image.alt='';image.src=data;
    image.className=host.dataset.campaignAsset?'campaign-asset-image':'campaign-operator-portrait';
    host.replaceChildren(image);host.dataset.portraitState='ready';mountedKeys.set(host,key);
   }
  }
  for(const [key,g] of groups){
   const hit=readStudioThumbnail(cache,key);
   if(hit){hits++;show(g.hosts,hit,key);groups.delete(key);}
   else for(const host of g.hosts)host.dataset.portraitState='loading';
  }
  if(measure){recordCampaignMeasure('preview:scan',performance.now()-started,groups.size);recordCampaignMeasure('preview:cache-hit',0,hits);recordCampaignMeasure('preview:retained',0,retained);}
  for(const [key,g] of groups){const existing=queued.get(key);if(existing){for(const host of g.hosts)existing.hosts.add(host);}else queued.set(key,{person:g.person,target:g.target,hosts:new Set(g.hosts)});}
 }
 function visible(host:HTMLElement){return host.isConnected&&!host.closest('[hidden]')&&host.getClientRects().length>0;}
 function drain(){
  if(draining||!queued.size)return;
  draining=true;const token=revision,current=()=>token===revision;
  tail=tail.catch(()=>{}).then(async()=>{
   if(!current())return;
   const host=document.createElement('div');host.className='campaign-portrait-capture';host.setAttribute('aria-hidden','true');
   let preview:CampaignKitPreview|null=null;const started=performance.now();
   try{
    while(current()&&queued.size){
     const first=queued.entries().next().value;if(!first)break;const [key,g]=first;
     const hosts=[...g.hosts].filter(visible);
     if(!hosts.length){queued.delete(key);continue;}
     const hit=readStudioThumbnail(cache,key);
     if(!hit&&!preview){const p=g.person;document.body.append(host);preview=new CampaignKitPreview(host,p.id,p.weapon,p.appearanceSeed,p.loadout,p.weaponConfiguration,p.magazines??[],p.wardrobe,'full',.72,'studio');host.tabIndex=-1;if(!preview.isReady())break;}
     const t=performance.now();const data=hit??await preview!.renderModelThumbnailAsync(g.target,()=>current()&&[...g.hosts].some(visible));
     if(!current())break;
     recordCampaignMeasure(hit?'preview:late-hit':'preview:readback',performance.now()-t,data?.length??0);
     if(data)rememberStudioThumbnail(cache,key,data,32);
     for(const el of g.hosts)if(visible(el)){
      if(data){const image=document.createElement('img');image.alt='';image.src=data;image.className=el.dataset.campaignAsset?'campaign-asset-image':'campaign-operator-portrait';el.replaceChildren(image);el.dataset.portraitState='ready';mountedKeys.set(el,key);}
      else el.dataset.portraitState='unavailable';
     }
     queued.delete(key);
    }
   }catch{/* retain textual fallback */}finally{
    preview?.dispose();host.remove();recordCampaignMeasure('preview:capture-batch',performance.now()-started,cache.size);
    if(current()){for(const g of queued.values())for(const el of g.hosts)if(visible(el))el.dataset.portraitState='unavailable';queued.clear();}
   }
  }).finally(()=>{draining=false;if(queued.size)drain();});
 }

 return {paint,cancel};
}
