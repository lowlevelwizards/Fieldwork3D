import type {ProcurementProfile} from '../../equipment-procurement-profile.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';

export type CatalogFilter='available'|'upcoming'|'owned';
export type CampaignCatalogItem={
 id:string;name:string;category:string;asset?:string;stock:number;issued:number;
 authorized:boolean;unlock:number|null;price:string;reason:string;enabled:boolean;
 purchase:()=>void;confirmInHandler?:boolean;condition?:number;unlockLabel?:string;profile?:()=>ProcurementProfile|null;comparison?:()=>ProcurementProfile|null;comparisonName?:string;
};
export function filterCampaignCatalog(items:readonly CampaignCatalogItem[],filter:CatalogFilter,query='',category='all'){
 const term=query.trim().toLowerCase();
 return items.filter(item=>(category==='all'||item.category===category)&&
  (!term||(item.name+' '+item.category).toLowerCase().includes(term))&&
  (filter==='owned'?item.stock+item.issued>0:filter==='upcoming'?!item.authorized&&item.unlock!==null:item.authorized))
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
 const pageSize=6;
 root.append(node('div','campaign-catalog-balance',actions.funds),search,filters,categories,status,cards,pager,detail);
 function selectDetail(item:CampaignCatalogItem|undefined){
  detail.replaceChildren();detail.hidden=!item;if(!item)return;
  const heading=node('div','campaign-catalog-detail-heading');heading.append(node('h3','',item.name),node('strong','',item.price));
  const ownership=node('div','cxr-catalog-ownership');
  for(const [label,count] of [['HQ stock',item.stock],['Issued',item.issued]] as const){const metric=node('div','');metric.append(node('strong','',String(count)),node('small','',label));ownership.append(metric);}
  detail.append(heading,ownership,node('p','campaign-note',item.reason));
  const profile=item.profile?.();if(profile){
   detail.append(node('small','campaign-note',profile.classification.toUpperCase()),node('p','',profile.purpose),node('p','campaign-note','Tradeoff · '+profile.tradeoff));
   const prior=item.comparison?.();if(prior&&item.comparisonName)detail.append(node('small','campaign-note','Compared with '+item.comparisonName+'’s currently issued equipment'));
   const table=node('dl','campaign-cp-unlocks');for(const m of profile.metrics){const row=node('div','campaign-cp-unlock'),old=prior?.metrics.find(v=>v.id===m.id);row.append(node('dt','',m.label),node('dd','',m.value));if(m.score!==undefined){const meter=node('progress','campaign-cp-meter');meter.max=100;meter.value=m.score;meter.setAttribute('aria-label',m.label);row.append(meter);}if(old&&old.value!==m.value)row.append(node('small','campaign-note','Currently '+old.value));table.append(row);}detail.append(table);
  }
  if(item.condition!==undefined)detail.append(node('p','campaign-note','Best reserve condition · '+item.condition));
  if(item.authorized){const buy=button('Purchase · '+item.price,async()=>{
   if(!item.enabled)return;
   if(!item.confirmInHandler&&!await confirmFieldworkAction({title:'Purchase '+item.name+'?',message:item.price+' · Added to HQ inventory.',confirmLabel:'PURCHASE'}))return;
   if(root.isConnected&&state.selected===item.id)item.purchase();
  },'campaign-primary');buy.disabled=!item.enabled;if(!item.enabled)buy.title=item.reason;buy.setAttribute('aria-label','Purchase '+item.name+' · '+item.price);detail.append(buy);}
 }
 function draw(){
  filters.replaceChildren();categories.replaceChildren();cards.replaceChildren();pager.replaceChildren();
  for(const [id,label] of [['available','Available'],['upcoming','Upcoming'],['owned','Owned']] as const){
   const b=button(label,()=>{state.filter=id;state.category='all';state.page=0;draw();});
   b.setAttribute('aria-pressed',String(id===state.filter));filters.append(b);
  }
  const all=filterCampaignCatalog(items,state.filter,state.query);
  const groups=['all',...new Set(all.map(item=>item.category))];
  if(!groups.includes(state.category))state.category='all';
  for(const group of groups){const b=button(group==='all'?'All':group,()=>{state.category=group;state.page=0;draw();});b.setAttribute('aria-pressed',String(group===state.category));categories.append(b);}
  const visible=filterCampaignCatalog(items,state.filter,state.query,state.category);
  const pages=Math.max(1,Math.ceil(visible.length/pageSize));state.page=Math.max(0,Math.min(pages-1,state.page));
  status.textContent=visible.length+' items'+(state.filter==='available'?' · Authorized for current career':'');
  const pageItems=visible.slice(state.page*pageSize,(state.page+1)*pageSize);
  if(!pageItems.some(item=>item.id===state.selected))state.selected=pageItems[0]?.id??'';
  for(const item of pageItems){
   const {tile}=createCatalogCard({name:item.name,asset:item.asset,status:item.stock+item.issued>0?item.stock+' HQ · '+item.issued+' issued':item.authorized?'Not owned':item.unlock===null?'Outside department catalog':item.unlockLabel??'Unlock at '+item.unlock+' successes'});
   const choose=button('',()=>{
    if(state.selected===item.id)return;
    state.selected=item.id;
    for(const b of cards.querySelectorAll<HTMLButtonElement>('.campaign-catalog-select'))b.setAttribute('aria-pressed',String(b.dataset.catalogId===item.id));
    selectDetail(item);
   },'campaign-catalog-select');
   choose.dataset.catalogId=item.id;
   choose.append(...Array.from(tile.children),node('span','campaign-catalog-price',item.price));
   choose.setAttribute('aria-pressed',String(item.id===state.selected));choose.setAttribute('aria-label','Inspect '+item.name);
   tile.append(choose);cards.append(tile);
  }
  if(!pageItems.length){const empty=node('div','cxr-catalog-empty');empty.append(node('p','campaign-note',state.query?'No matching equipment.':'No equipment in this view yet.'));if(state.query||state.category!=='all')empty.append(button('Clear filters',()=>{state.query='';search.value='';state.category='all';state.page=0;draw();}));cards.append(empty);}
  if(pages>1){const prev=button('Previous',()=>{state.page--;draw();});prev.disabled=state.page===0;const next=button('Next',()=>{state.page++;draw();});next.disabled=state.page===pages-1;pager.append(prev,node('span','',state.page+1+' / '+pages),next);}
  selectDetail(pageItems.find(item=>item.id===state.selected));if(root.isConnected)actions.paint();
 }
 search.addEventListener('input',()=>{state.query=search.value;state.page=0;draw();});
 draw();return root;
}
