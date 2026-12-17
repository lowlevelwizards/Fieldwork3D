import {factoryGlockRecipe,readGlockRecipe} from '../../arsenal/glock-saved-builds.ts';
import {isGlockAppearanceId} from '../../weapons/geometry/glock-family-silhouettes.ts';
import {hasIssuedPrimary,setEquipmentChoice} from '../../equipment-loadouts.ts';
import {campaignRecruitCandidates,type CampaignState,type CampaignOperator} from '../../campaign-state.ts';
import {CampaignKitPreview,type OperatorThumbnailTarget,type EquipmentThumbnailTarget} from '../../equipment-preview.ts';
import {FIELD_ITEMS,type FieldItemId} from '../../equipment-field-inventory.ts';
import {itemDefinition} from '../../equipment-catalog.ts';
import {resolvedWardrobe,type WardrobeSlot} from '../../operator-wardrobe-data.ts';
import {familyPreset} from '../../equipment-weapon-families.ts';
import {initialWeaponConfiguration,readWeaponConfiguration,WEAPON_ATTACHMENTS,setWeaponAttachment} from '../../equipment-weapon-assemblies.ts';
import {campaignPerfEnabled,recordCampaignMeasure} from './workspace-lifecycle.ts';
import {studioThumbnailKey,readStudioThumbnail,rememberStudioThumbnail} from '../../studio/thumbnail-cache.ts';

const garmentSlots:Partial<Record<string,WardrobeSlot>>={top:'top',legs:'trousers',feet:'footwear',hands:'gloves'};
/** Physical catalog clothing uses the same authored garment capture as Studio. */
export function campaignGearThumbnailTarget(p:CampaignOperator,id:string):EquipmentThumbnailTarget|null{
 const item=itemDefinition(id);if(!item||item.slot==='secondary')return null;
 const slot=garmentSlots[item.slot];
 if(!slot)return {kind:'gear',slot:item.slot,itemId:item.id};
 const kit=setEquipmentChoice(p.loadout,item.slot,item.id);
 return {kind:'gear',slot:item.slot,itemId:item.id,appearance:{slot,id:resolvedWardrobe(undefined,kit)[slot]}};
}
const targetFor=(p:CampaignOperator,full:boolean):OperatorThumbnailTarget=>({kind:'operator',...(full?{campaignFull:true as const}:{portrait:true as const}),
 weapon:p.weapon,appearanceSeed:p.appearanceSeed,equipment:p.loadout,
 weaponConfiguration:p.weaponConfiguration,wardrobe:p.wardrobe,magazines:p.magazines??[]});
type PortraitPreview=Pick<CampaignKitPreview,'isReady'|'renderModelThumbnailAsync'|'dispose'>;
function createPortraitPreview(host:HTMLElement,p:CampaignOperator):PortraitPreview{
 return new CampaignKitPreview(host,p.id,p.weapon,p.appearanceSeed,p.loadout,
  p.weaponConfiguration,p.magazines??[],p.wardrobe,'full',.72,'studio');
}
/** Static portraits from committed wardrobe and equipment, not fictional faces.
 * One transient Studio preview per batch, one sequential readback queue.
 * No renderer per card. Cache remains local to this CampaignScreen. */
export function createCampaignPortraits(createPreview=createPortraitPreview){
 const cache=new Map<string,string>();
 let revision=0,tail:Promise<void>=Promise.resolve();
 let frame:number|null=null;
 const pending=new Map<HTMLElement,CampaignState>();
 const mountedKeys=new WeakMap<HTMLElement,string>();
 const requestedKeys=new WeakMap<HTMLElement,string>();
 const usable=(host:HTMLElement)=>host.isConnected&&!host.closest('[hidden]')&&host.getClientRects().length>0;
 function cancel(){revision++;pending.clear();if(frame!==null){cancelAnimationFrame(frame);frame=null;}}
 function paint(root:HTMLElement,c:CampaignState){
  pending.set(root,c);
  if(frame!==null)return;
  frame=requestAnimationFrame(()=>{
   frame=null;
   const jobs=[...pending];pending.clear();
   for(const [scope,next] of jobs){
    // A details toggle can enqueue Recruitment at the same time as Team.
    // The full scan subsumes it, but unrelated visible roots still paint.
    if(jobs.some(([parent,campaign])=>parent!==scope&&campaign===next&&parent.contains(scope)))continue;
    paintNow(scope,next);
   }
  });
 }
 function paintNow(root:HTMLElement,c:CampaignState){
  if(!usable(root))return;
  const started=performance.now();
  const measure=campaignPerfEnabled();
  let hits=0,retained=0;
  // Retiring the screen invalidates every capture. Painting a subtree does
  // not: publish only to visible hosts still requesting this exact key.
  const token=revision;
  const current=()=>token===revision;
  const wants=(host:HTMLElement,key:string)=>current()&&requestedKeys.get(host)===key&&usable(host);
  const groups=new Map<string,{person:CampaignOperator;target:EquipmentThumbnailTarget;hosts:HTMLElement[]}>();
  const people=new Map(c.operators.map(p=>[p.id,p]));
  const recruitHosts=root.querySelector('[data-campaign-recruit-choice]');
  const recruits=recruitHosts?campaignRecruitCandidates(c):[];
  const base=c.operators.find(p=>c.squadIds.includes(p.id))??c.operators[0];
  for(const host of root.querySelectorAll<HTMLElement>('[data-campaign-portrait],[data-campaign-asset],[data-campaign-recruit-choice]')){
   if(!usable(host))continue;
   const asset=host.dataset.campaignAsset;
   const person=host.dataset.campaignRecruitChoice!==undefined?recruits[Number(host.dataset.campaignRecruitChoice)]:people.get(host.dataset.campaignPortrait??'')??(asset?base:undefined);
   const unavailable=()=>{requestedKeys.delete(host);if(mountedKeys.has(host)){host.querySelector('img')?.remove();mountedKeys.delete(host);}host.dataset.portraitState='unavailable';};
   if(!person){unavailable();continue;}
   let target:EquipmentThumbnailTarget;
   if(asset==='ammo')target={kind:'magazine'};
   else if(asset==='medical')target={kind:'medical'};
   else if(asset==='flash')target={kind:'field',id:'flashbang'};
   else if(asset==='wedges')target={kind:'gear',slot:'utility',itemId:'utility-wedge'};
   else if(asset?.startsWith('field:')){const id=asset.slice(6) as FieldItemId;if(!FIELD_ITEMS[id]){unavailable();continue;}target={kind:'field',id};}
   else if(asset?.startsWith('gear:')){
    const gear=campaignGearThumbnailTarget(person,asset.slice(5));if(!gear){unavailable();continue;}target=gear;
   }else if(asset?.startsWith('sidearm:')){
    const id=asset.slice(8);if(!isGlockAppearanceId(id)){unavailable();continue;}
    let recipe=factoryGlockRecipe(id);
    if(host.dataset.campaignSecondaryRecipe){try{const candidate=readGlockRecipe(JSON.parse(host.dataset.campaignSecondaryRecipe));if(candidate?.model===id)recipe=candidate;}catch{/* fallback to factory preview */}}
    target={kind:'gear',slot:'primary',itemId:'primary-none',secondaryPreview:recipe};
   }else if(asset?.startsWith('attachment:')){
    const part=WEAPON_ATTACHMENTS[asset.slice(11)];if(!part||!hasIssuedPrimary(person.loadout)){unavailable();continue;}
    target={kind:'gear',slot:'primary',itemId:'primary-'+person.weapon,weaponConfiguration:setWeaponAttachment(person.weaponConfiguration,part.slot,part.id)};
   }else if(asset==='issued-primary'){
    if(!hasIssuedPrimary(person.loadout)){unavailable();continue;}
    target={kind:'gear',slot:'primary',itemId:'primary-'+person.weapon,weaponConfiguration:person.weaponConfiguration};
   }else if(asset?.startsWith('weapon:')){
    const preset=familyPreset(asset.slice(7));if(!preset){unavailable();continue;}
    target={kind:'gear',slot:'primary',itemId:'primary-'+preset.weapon,
     weaponConfiguration:readWeaponConfiguration({...initialWeaponConfiguration(preset.weapon),
      build:{family:preset.family,parts:preset.parts}},preset.weapon)};
   }else if(asset){unavailable();continue;}
   else target=targetFor(person,host.dataset.campaignPortraitFrame==='full');
   // Standalone sidearms already use the shared geometry-only cache key;
   // avoid serializing the wearer at all for those targets.
   const key=studioThumbnailKey(asset&&!(target.kind==='gear'&&target.secondaryPreview)?JSON.stringify(targetFor(person,false)):null,target);
   requestedKeys.set(host,key);
   if(mountedKeys.get(host)===key&&host.querySelector('img')){retained++;continue;}
   // Do not show an old item's image while the new target is queued.
   if(mountedKeys.has(host)){host.querySelector('img')?.remove();mountedKeys.delete(host);}
   const group=groups.get(key);
   if(group)group.hosts.push(host);else groups.set(key,{person,target,hosts:[host]});
  }
  function show(hosts:HTMLElement[],data:string,key:string){
   for(const host of hosts)if(wants(host,key)){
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
  if(!groups.size)return;
  tail=tail.catch(()=>{}).then(async()=>{
   if(!current())return;
   for(const [key,g] of groups){
    if(!g.hosts.some(h=>wants(h,key)&&mountedKeys.get(h)!==key)){groups.delete(key);continue;}
    const hit=readStudioThumbnail(cache,key);
    if(hit){show(g.hosts,hit,key);groups.delete(key);}
   }
   if(!groups.size)return;
   const host=document.createElement('div');host.className='campaign-portrait-capture';
   host.setAttribute('aria-hidden','true');document.body.append(host);
   let preview:PortraitPreview|null=null;
   const captureStarted=performance.now();
   try{
    const first=groups.values().next().value;
    if(!first)return;
    const p=base??first.person;
    preview=createPreview(host,p);
    host.tabIndex=-1;
    if(!preview.isReady())return;
    for(const [key,g] of groups){
     if(!current())break;
     if(!g.hosts.some(h=>wants(h,key)))continue;
     const hit=readStudioThumbnail(cache,key);
     const readStarted=performance.now();
     let data:string|null=null;
     try{data=hit??await preview.renderModelThumbnailAsync(g.target,current);}
     catch{/* One unsupported item must not abort the rest of the batch. */}
     if(measure)recordCampaignMeasure(hit?'preview:late-hit':'preview:readback',performance.now()-readStarted,data?.length??0);
     if(data&&current()){
      rememberStudioThumbnail(cache,key,data,32);show(g.hosts,data,key);
     }
    }
   }catch{
    // Explicit text fallback is preferable to a false portrait.
   }finally{
    try{preview?.dispose();}catch{/* Never strand the offscreen capture host. */}finally{host.remove();}
    if(measure)recordCampaignMeasure('preview:capture-batch',performance.now()-captureStarted,cache.size);
    if(current())for(const [key,g] of groups)for(const el of g.hosts)
     if(wants(el,key)&&el.dataset.portraitState!=='ready')el.dataset.portraitState='unavailable';
   }
  });
 }
 return {paint,cancel};
}
