import {weaponPipMeter} from '../weapon-rating-view.ts';
import type {ProcurementProfile} from '../../equipment-procurement-profile.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';

export type CatalogFilter='available'|'upcoming'|'owned';
export type CampaignCatalogItem={
 id:string;name:string;category:string;asset?:string;stock:number;issued:number;
 authorized:boolean;unlock:number|null;price:string;reason:string;enabled:boolean;
 purchase:()=>void;confirmInHandler?:boolean;condition?:number;unlockLabel?:string;profile?:()=>ProcurementProfile|null;comparison?:()=>ProcurementProfile|null;comparisonName?:string;appearanceOnly?:boolean;comparisons?:readonly {name:string;profile:()=>ProcurementProfile|null}[];
};
export function filterCampaignCatalog(items:readonly CampaignCatalogItem[],filter:CatalogFilter,query='',category='all'){
 const term=query.trim().toLowerCase();
 return items.filter(item=>(category==='all'||item.category===category)&&
  (!term||(item.name+' '+item.category).toLowerCase().includes(term))&&
  (filter==='owned'?item.stock+item.issued>0:filter==='upcoming'?!item.appearanceOnly&&!item.authorized&&item.unlock!==null:item.authorized&&!item.appearanceOnly))
  .sort((a,b)=>filter==='upcoming'?(a.unlock??Infinity)-(b.unlock??Infinity)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
}
export function createCatalogCard(item:{name:string;asset?:string;status?:string;owner?:string}){
 const tile=node('div','campaign-catalog-card');
 const preview=node('div','campaign-catalog-preview');
 preview.setAttribute('aria-hidden','true');
 if(item.asset)preview.dataset.campaignAsset=item.asset;else{preview.dataset.preview='none';preview.textContent='—';}
 if(item.owner)preview.dataset.campaignPortrait=item.owner;
 const name=node('strong','campaign-catalog-name',item.name);
 tile.append(preview,name);
 if(item.status)tile.append(node('small','campaign-catalog-status',item.status));
 return {tile,preview,name};
}
export type CatalogViewState={filter:CatalogFilter;query:string;category:string;page:number;selected:string};
export function createCampaignVisualCatalog(items:readonly CampaignCatalogItem[],actions:{
 paint:()=>void;state:CatalogViewState;funds:string;
}){
 const root=node('section','campaign-visual-catalog');
 root.setAttribute('aria-label','Equipment catalog');
 const state=actions.state;
 const search=node('input','campaign-catalog-search');search.type='search';search.placeholder='Search equipment';search.setAttribute('aria-label','Search armory');search.value=state.query;
 const filters=node('div','campaign-catalog-filters');filters.dataset.layout='segments';filters.setAttribute('role','group');filters.setAttribute('aria-label','Availability');
 const categories=node('div','campaign-catalog-filters');categories.setAttribute('role','group');categories.setAttribute('aria-label','Equipment categories');
 const cards=node('div','campaign-catalog-grid');
 const detail=node('section','campaign-catalog-detail');detail.setAttribute('aria-label','Selected equipment');
 const pager=node('div','campaign-catalog-pager');
 const status=node('p','campaign-note');status.setAttribute('aria-live','polite');
 const pageSize=12;
 const sheet=node('dialog','campaign-focused-detail campaign-compact-detail cec-catalog-sheet');sheet.setAttribute('aria-label','Equipment details');
 const close=()=>{sheet.close();state.selected='';};
 const top=node('header');top.append(node('h2','','Equipment details'),button('Close',close,'campaign-detail-back'));sheet.append(top,detail);sheet.addEventListener('close',()=>{state.selected='';for(const b of cards.querySelectorAll<HTMLButtonElement>('.campaign-catalog-select'))b.setAttribute('aria-pressed','false');});
 const categorySelect=node('select','cec-category-select');categorySelect.setAttribute('aria-label','Equipment category');categories.append(categorySelect);categorySelect.addEventListener('change',()=>{state.category=categorySelect.value;state.page=0;draw();});
 root.append(node('div','campaign-catalog-balance',actions.funds),search,filters,categories,status,cards,pager,sheet);
 function selectDetail(item:CampaignCatalogItem|undefined){
  detail.replaceChildren();detail.hidden=!item;if(!item)return;
  const heading=node('div','campaign-catalog-detail-heading');heading.append(node('h3','',item.name),node('strong','',item.price));
  const ownership=node('p','campaign-note',item.stock+' in reserve · '+item.issued+' issued');
  detail.append(heading,ownership);if(item.appearanceOnly)detail.append(node('p','campaign-note','Appearance item · apply in Operator Studio.'));if(item.asset){const preview=node('div','campaign-catalog-preview cec-detail-preview');preview.dataset.campaignAsset=item.asset;preview.setAttribute('aria-hidden','true');detail.append(preview);}if(!item.enabled)detail.append(node('p','campaign-note',item.reason));
  const profile=item.profile?.();if(profile){
   detail.append(node('small','campaign-note',profile.classification.toUpperCase()),node('p','',profile.purpose),node('p','campaign-note','Tradeoff · '+profile.tradeoff));
   let prior:ProcurementProfile|null=null;
   const compare=node('select','cec-category-select');compare.setAttribute('aria-label','Compare with operator');const no=node('option','','No comparison');no.value='';compare.append(no);for(const [i,o] of (item.comparisons??[]).entries()){const opt=node('option','',o.name);opt.value=String(i);compare.append(opt);}if(item.comparisons?.length)detail.append(compare);
   const table=node('dl','campaign-cp-unlocks');
   function metrics(){
    table.replaceChildren();
    for(const m of profile!.metrics){
     const row=node('div','campaign-cp-unlock'),old=prior?.metrics.find(v=>v.id===m.id);
     const value=node('dd','',m.value);
     row.append(node('dt','',m.label),value);
     if(m.pips!==undefined){
      value.replaceChildren(weaponPipMeter(m.label,m.pips,old?.pips));
      if(m.value)value.append(' · '+m.value);
      if(old?.pips!==undefined&&old.pips!==m.pips)row.append(node('small','campaign-note','Currently '+old.pips+' of 5'));
     }else if(m.score!==undefined){
      const meter=node('progress','campaign-cp-meter');
      meter.max=100;meter.value=m.score;meter.setAttribute('aria-label',m.label);row.append(meter);
     }
     if(old&&old.value&&old.value!==m.value)row.append(node('small','campaign-note','Currently '+old.value));
     table.append(row);
    }
   }
   metrics();
   compare.addEventListener('change',()=>{prior=compare.value===''?null:item.comparisons?.[Number(compare.value)]?.profile()??null;metrics();});
   detail.append(table);
  }
  if(item.condition!==undefined)detail.append(node('p','campaign-note','Best reserve condition · '+item.condition));
  if(item.authorized&&!item.appearanceOnly){const buy=button('Buy for reserve · '+item.price,async()=>{
   if(!item.enabled)return;
   if(!item.confirmInHandler&&!await confirmFieldworkAction({title:'Purchase '+item.name+'?',message:item.price+' · Added to HQ inventory.',confirmLabel:'PURCHASE'}))return;
   if(root.isConnected&&state.selected===item.id)item.purchase();
  },'campaign-primary');buy.disabled=!item.enabled;if(!item.enabled)buy.title=item.reason;buy.setAttribute('aria-label','Purchase '+item.name+' · '+item.price);detail.append(buy);}
 }
 function draw(){
  filters.replaceChildren();categorySelect.replaceChildren();cards.replaceChildren();pager.replaceChildren();
  for(const [id,label] of [['available','Available'],['upcoming','Upcoming'],['owned','Owned']] as const){
   const b=button(label,()=>{state.filter=id;state.category='all';state.page=0;draw();});
   b.setAttribute('aria-pressed',String(id===state.filter));filters.append(b);
  }
  const all=filterCampaignCatalog(items,state.filter,state.query);
  const groups=['all',...new Set(all.map(item=>item.category))];
  if(!groups.includes(state.category))state.category='all';
  for(const group of groups){const option=node('option','',group==='all'?'All equipment':group);option.value=group;categorySelect.append(option);}categorySelect.value=state.category;
  const visible=filterCampaignCatalog(items,state.filter,state.query,state.category);
  const pages=Math.max(1,Math.ceil(visible.length/pageSize));state.page=Math.max(0,Math.min(pages-1,state.page));
  status.textContent=visible.length+' items'+(state.filter==='available'?' · Authorized for current career':'');
  const pageItems=visible.slice(0,(state.page+1)*pageSize);
  if(!pageItems.some(item=>item.id===state.selected))state.selected='';
  for(const item of pageItems){
   const {tile}=createCatalogCard({name:item.name,asset:item.asset,status:item.stock+item.issued>0?item.stock+' HQ · '+item.issued+' issued':item.authorized?'Not owned':item.unlock===null?'Outside department catalog':item.unlockLabel??'Unlock at '+item.unlock+' successes'});
   const choose=button('',()=>{
    state.selected=item.id;
    for(const b of cards.querySelectorAll<HTMLButtonElement>('.campaign-catalog-select'))b.setAttribute('aria-pressed',String(b.dataset.catalogId===item.id));
    selectDetail(item);if(!sheet.open)sheet.showModal();actions.paint();
   },'campaign-catalog-select');
   choose.dataset.catalogId=item.id;
   choose.append(...Array.from(tile.children));
   if(item.id.startsWith('weapon:')||item.id.startsWith('sidearm:')){
    const metrics=item.profile?.()?.metrics;
    const ammo=metrics?.find(m=>m.id==='ammo')?.value,capacity=metrics?.find(m=>m.id==='capacity')?.value;
    if(ammo&&capacity)choose.append(node('small','campaign-catalog-status',ammo+' · '+capacity));
   }
   choose.append(node('span','campaign-catalog-price',item.price));
   choose.setAttribute('aria-pressed',String(item.id===state.selected));choose.setAttribute('aria-label','Inspect '+item.name);
   tile.append(choose);cards.append(tile);
  }
  if(!pageItems.length){const empty=node('div','cxr-catalog-empty');empty.append(node('p','campaign-note',state.query?'No matching equipment.':'No equipment in this view yet.'));if(state.query||state.category!=='all')empty.append(button('Clear filters',()=>{state.query='';search.value='';state.category='all';state.page=0;draw();}));cards.append(empty);}
  if(state.page<pages-1)pager.append(button('Show more · '+(visible.length-pageItems.length)+' remaining',()=>{state.page++;draw();}));
  if(root.isConnected)actions.paint();
 }
 search.addEventListener('input',()=>{state.query=search.value;state.page=0;draw();});
 draw();return root;
}
