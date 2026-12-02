import type {CampaignState,CampaignOperator} from '../../campaign-state.ts';
import {CampaignKitPreview,type OperatorThumbnailTarget} from '../../equipment-preview.ts';
import {studioThumbnailKey,readStudioThumbnail,rememberStudioThumbnail} from '../../studio/thumbnail-cache.ts';

const targetFor=(p:CampaignOperator,full:boolean):OperatorThumbnailTarget=>({kind:'operator',...(full?{campaignFull:true as const}:{portrait:true as const}),
 weapon:p.weapon,appearanceSeed:p.appearanceSeed,equipment:p.loadout,
 weaponConfiguration:p.weaponConfiguration,wardrobe:p.wardrobe,magazines:p.magazines??[]});
/** Static portraits from committed wardrobe and equipment, not fictional faces.
 * One transient Studio preview per batch, one sequential readback queue.
 * No renderer per card. Cache remains local to this CampaignScreen. */
export function createCampaignPortraits(){
 const cache=new Map<string,string>();
 let revision=0,tail:Promise<void>=Promise.resolve();
 function cancel(){revision++;}
 function paint(root:HTMLElement,c:CampaignState){
  const token=++revision;
  const current=()=>token===revision&&root.isConnected&&!root.hidden;
  const groups=new Map<string,{person:CampaignOperator;target:OperatorThumbnailTarget;hosts:HTMLElement[]}>();
  for(const host of root.querySelectorAll<HTMLElement>('[data-campaign-portrait]')){
   if(host.closest('[hidden]')||!host.getClientRects().length)continue;
   const person=c.operators.find(p=>p.id===host.dataset.campaignPortrait);
   if(!person)continue;
   const target=targetFor(person,host.dataset.campaignPortraitFrame==='full'),key=studioThumbnailKey(null,target);
   const group=groups.get(key);
   if(group)group.hosts.push(host);else groups.set(key,{person,target,hosts:[host]});
  }
  function show(hosts:HTMLElement[],data:string){
   for(const host of hosts)if(current()&&host.isConnected){
    const image=document.createElement('img');image.alt='';image.src=data;
    image.className='campaign-operator-portrait';
    host.replaceChildren(image);host.dataset.portraitState='ready';
   }
  }
  for(const [key,g] of groups){
   const hit=readStudioThumbnail(cache,key);
   if(hit){show(g.hosts,hit);groups.delete(key);}
   else for(const host of g.hosts)host.dataset.portraitState='loading';
  }
  if(!groups.size)return;
  tail=tail.catch(()=>{}).then(async()=>{
   if(!current())return;
   const host=document.createElement('div');host.className='campaign-portrait-capture';
   host.setAttribute('aria-hidden','true');document.body.append(host);
   let preview:CampaignKitPreview|null=null;
   try{
    const first=groups.values().next().value;
    if(!first)return;
    const p=first.person;
    preview=new CampaignKitPreview(host,p.id,p.weapon,p.appearanceSeed,p.loadout,
     p.weaponConfiguration,p.magazines??[],p.wardrobe,'full',.72,'studio');
    host.tabIndex=-1;
    if(!preview.isReady())return;
    for(const [key,g] of groups){
     if(!current())break;
     const hit=readStudioThumbnail(cache,key);
     const data=hit??await preview.renderModelThumbnailAsync(g.target,current);
     if(data&&current()){
      rememberStudioThumbnail(cache,key,data,32);show(g.hosts,data);
     }
    }
   }catch{
    // Explicit text fallback is preferable to a false portrait.
   }finally{
    preview?.dispose();host.remove();
    if(current())for(const g of groups.values())for(const el of g.hosts)
     if(el.isConnected&&el.dataset.portraitState!=='ready')el.dataset.portraitState='unavailable';
   }
  });
 }
 return {paint,cancel};
}
