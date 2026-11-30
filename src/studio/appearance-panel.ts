import {headwearCamoPixels,headwearCamoSize} from '../operator-headwear-camo.ts';
import {markingBitmap} from '../operator-identity-marking-art.ts';
import {createCamoBrowseControls,createCamoFavoriteButton,createCamoResultSummary} from '../operator-material-browser-ui.ts';
import {readCamoBrowserPrefs,camoBrowseSection} from '../operator-material-browser.ts';
import {browseStudioPrintChoices,isStudioPrint} from './appearance-browser.ts';
import type {AppearanceChoice,AppearanceGroup,AppearanceTab} from './appearance-model.ts';
import {studioHelmetDetailSection,studioHelmetDetailSections} from './appearance-component.ts';
import {studioAccessoryEmpty} from './optional-removal.ts';
type Thumbnail=NonNullable<AppearanceChoice['thumbnail']>|{groupId:string;choiceId:string};
const visualDetail=(id:string)=>/^(helmet-|pasgt-|m1-|m56-|ssh40-|beret-|band-color$|face-wear$|mask-construction$|goggle-position$|frame-shape$|identity-hair$|sleeves$|hem$|alice-load$|m1956-load$)/.test(id);
const retire=new WeakMap<HTMLElement,()=>void>();
export function clearStudioAppearance(host:HTMLElement){retire.get(host)?.();retire.delete(host);host.replaceChildren();}
/** Small, scoped DOM surface; real authored textile pixels, no new WebGL. */
export function renderStudioAppearance(host:HTMLElement,groups:readonly AppearanceGroup[],tab:AppearanceTab,
 locked:boolean,onChoose:(groupId:string,choiceId:string)=>void,
 memory?:{groupId?:string;scroll:Map<string,number>;expanded?:Set<string>;detailIndexOnly?:boolean},
 renderThumbnail?:(target:Thumbnail)=>Promise<string|null>|null,onGroupActive?:(id:string)=>void){
 const doc=host.ownerDocument;clearStudioAppearance(host);
 const available=groups.filter(g=>g.tab===tab);
 const active=available.find(g=>g.id===memory?.groupId)??available[0];
 if(!active)return;
 onGroupActive?.(active.id);
 if(memory)memory.groupId=active.id;
 if(available.length>1){
  let visibleGroups=available;
  if(tab==='details'&&available.some(g=>/^(helmet-|pasgt-|m1-|m56-|ssh40-|beret-)/.test(g.id))){
   const sections=studioHelmetDetailSections(available);
   if(sections.size>1){
    const selected=memory?.detailIndexOnly?'':studioHelmetDetailSection(active.id);
    visibleGroups=sections.get(selected)??available;
    const index=doc.createElement('nav');index.className='fw-studio-detail-index';index.setAttribute('aria-label','Helmet detail categories');
    for(const [name,entries] of sections){
     const b=doc.createElement('button');b.type='button';b.textContent=name;b.dataset.detailSection=name;b.setAttribute('aria-pressed',String(name===selected));
     b.addEventListener('click',()=>{if(!host.contains(index)||name===selected)return;const state=memory??{scroll:new Map<string,number>()};state.detailIndexOnly=false;state.groupId=entries[0].id;renderStudioAppearance(host,groups,tab,locked,onChoose,state,renderThumbnail,onGroupActive);host.querySelector<HTMLButtonElement>('[data-detail-section="'+name+'"]')?.focus({preventScroll:true});});
     index.append(b);
    }
    host.append(index);
    if(memory?.detailIndexOnly){const hint=doc.createElement('p');hint.className='fw-studio-detail-index-hint';hint.textContent='Choose a helmet detail to inspect.';host.append(hint);return;}
   }
  }
  const picker=doc.createElement('nav');picker.className='fw-studio-appearance-picker';picker.setAttribute('aria-label','Appearance settings');
  for(const group of visibleGroups){
   const button=doc.createElement('button');button.type='button';button.dataset.appearanceGroup=group.id;button.textContent=group.label;button.setAttribute('aria-pressed',String(group.id===active.id));
   button.addEventListener('click',()=>{
    if(!host.contains(picker)||group.id===active.id)return;
    const state=memory??{scroll:new Map<string,number>()};state.groupId=group.id;
    renderStudioAppearance(host,groups,tab,locked,onChoose,state,renderThumbnail,onGroupActive);
    host.querySelector<HTMLButtonElement>('[data-appearance-group="'+group.id+'"]')?.focus({preventScroll:true});
   });picker.append(button);
  }
  host.append(picker);const selected=picker.querySelector<HTMLElement>('[aria-pressed="true"]');if(selected)picker.scrollLeft=Math.max(0,selected.offsetLeft-picker.offsetLeft);
 }
 for(const group of [active]){
  const section=doc.createElement('section');section.className='fw-studio-appearance-group';section.dataset.appearanceTab=group.tab;
  const title=doc.createElement('h3');title.textContent=group.label;title.hidden=available.length>1;
  const rail=doc.createElement('div');rail.className='fw-studio-appearance-choices';
  const compactToggles=group.tab==='details'&&group.choices.some(c=>c.toggle)&&group.choices.every(c=>c.toggle||c.id.endsWith(':repair'));
  if(compactToggles)rail.dataset.compactToggles='true';
  if(group.choices.some(c=>c.hex!==undefined))rail.dataset.palette='solid';
  const jobs=new Map<HTMLElement,{frame:HTMLElement;target:Thumbnail}>();
  const removal=group.tab==='items'?group.choices.find(c=>studioAccessoryEmpty(group.id,c.id)):undefined;
  const makeChoice=(choice:AppearanceChoice)=>{
   const b=doc.createElement('button');b.type='button';b.className='fw-studio-appearance-choice';
   b.dataset.choiceId=choice.id;b.setAttribute('aria-pressed',String(choice.selected));b.disabled=locked||!!choice.disabled;
   if(choice.note)b.title=choice.note;
   const target:Thumbnail|undefined=compactToggles?undefined:choice.thumbnail??(group.tab==='details'&&visualDetail(group.id)&&choice.hex===undefined&&!choice.camo?{groupId:group.id,choiceId:choice.id}:undefined);
   if(target){
    const frame=doc.createElement('span');frame.className='fw-studio-accessory-thumb';b.append(frame);
    const empty='slot' in target&&target.id.endsWith('-none');
    frame.dataset.thumbnail=empty?'empty':choice.disabled?'restricted':renderThumbnail?'pending':'unavailable';
    if(empty)frame.textContent='—';else if(choice.disabled)frame.textContent='Restricted';else if(renderThumbnail){frame.textContent='…';jobs.set(b,{frame,target});}else frame.textContent='No preview';
   }else if(group.id.startsWith('marking:')){
    const frame=doc.createElement('span');frame.className='fw-studio-marking-thumb';
    const art=choice.id==='none'?null:markingBitmap(choice.id);
    if(art){const canvas=doc.createElement('canvas');canvas.width=art.width;canvas.height=art.height;canvas.setAttribute('aria-hidden','true');const ctx=canvas.getContext('2d');if(ctx){const image=ctx.createImageData(art.width,art.height);image.data.set(art.pixels);ctx.putImageData(image,0,0);}frame.append(canvas);}
    else frame.textContent=choice.id==='none'?'—':'No preview';b.append(frame);
   }else if(choice.hex!==undefined){
    const chip=doc.createElement('span');chip.className='fw-studio-swatch';chip.style.backgroundColor='#'+choice.hex.toString(16).padStart(6,'0');b.append(chip);
   }else if(choice.camo){
    const canvas=doc.createElement('canvas');canvas.className='fw-studio-swatch';
    canvas.width=canvas.height=headwearCamoSize(choice.camo);canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');
    if(ctx){const image=ctx.createImageData(canvas.width,canvas.height);image.data.set(headwearCamoPixels(choice.camo));ctx.putImageData(image,0,0);}
    b.append(canvas);
   }
   const name=doc.createElement('span');name.textContent=choice.label;b.append(name);
   if(compactToggles){b.dataset.compactToggle=choice.toggle?'true':'repair';if(choice.toggle){const indicator=doc.createElement('span');indicator.className='fw-studio-toggle-indicator';indicator.setAttribute('aria-hidden','true');indicator.textContent=choice.selected?'✓':'–';b.prepend(indicator);}}
   if(choice.note){const note=doc.createElement('small');note.textContent=choice.note;b.append(note);}
   b.addEventListener('click',()=>{if(!host.contains(b)||locked||choice.disabled)return;if(choice.selected&&removal&&!removal.disabled){onChoose(group.id,removal.id);return;}if(!choice.selected||choice.toggle)onChoose(group.id,choice.id);});return b;
  };
  const library=group.camoBrowser;
  const prints=library?group.choices.filter(isStudioPrint):[];
  const materialActions=library&&prints.length?group.choices.filter(c=>!isStudioPrint(c)&&['auto','plain','match','reroll'].includes(c.id)):[];
  for(const choice of group.choices)if(choice!==removal&&!materialActions.includes(choice)&&(!library||!isStudioPrint(choice)))rail.append(makeChoice(choice));
  section.append(title,rail);
  if(removal){const bar=doc.createElement('div');bar.className='fw-studio-removal-bar';const current=doc.createElement('span');current.textContent=group.choices.find(c=>c.selected)?.label??'None equipped';bar.append(current);const remove=doc.createElement('button');remove.type='button';remove.textContent='Remove';remove.dataset.studioRemove='true';remove.disabled=locked||removal.selected||!!removal.disabled;remove.addEventListener('click',()=>{if(host.contains(remove)&&!remove.disabled)onChoose(group.id,removal.id);});bar.append(remove);section.append(bar);}
  if(library&&prints.length){
   const libraryPanel=doc.createElement('div');libraryPanel.className='fw-studio-camo-library';
   const activePrint=prints.find(c=>c.selected)?.camo??null;
   const modeKey='material-mode:'+group.id;
   const modes=['solid','camo','favorites'] as const;
   type Mode=typeof modes[number];
   const remembered=modes.find(mode=>memory?.expanded?.has(modeKey+':'+mode));
   let mode:Mode=remembered??(activePrint?'camo':'solid');
   const nav=doc.createElement('nav');nav.className='fw-studio-material-modes';nav.setAttribute('aria-label','Material type');
   const printRail=doc.createElement('div');printRail.className='fw-studio-appearance-choices';printRail.dataset.palette='camo';
   const filters=doc.createElement('details');filters.className='fw-studio-material-filters';
   const summary=doc.createElement('summary');summary.textContent='Search & filters';filters.append(summary);
   const state=createCamoBrowseControls(filters,library.key,()=>paint(),'studio');
   const showResults=createCamoResultSummary(libraryPanel);
   const actions=doc.createElement('div');actions.className='fw-studio-material-actions';
   for(const choice of materialActions){
    const button=doc.createElement('button');button.type='button';button.textContent=choice.label;button.dataset.choiceId=choice.id;button.setAttribute('aria-pressed',String(choice.selected));button.disabled=locked||!!choice.disabled||(choice.selected&&!choice.toggle&&choice.id!=='reroll');
    button.addEventListener('click',()=>{if(host.contains(button)&&!button.disabled)onChoose(group.id,choice.id);});actions.append(button);
   }
   libraryPanel.append(printRail,filters);
   section.insertBefore(nav,rail);section.append(libraryPanel);if(actions.childElementCount)section.append(actions);
   function applyMode(){
    rail.hidden=mode!=='solid';libraryPanel.hidden=mode==='solid';
    for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.materialMode===mode));
    if(mode!=='solid')paint();
   }
   for(const value of modes){
    const button=doc.createElement('button');button.type='button';button.dataset.materialMode=value;button.textContent=value==='solid'?'Solid / original':value==='camo'?'Camouflage':'Favorites';
    button.addEventListener('click',()=>{
     if(!host.contains(button))return;mode=value;
     if(memory){memory.expanded??=new Set();for(const m of modes)memory.expanded.delete(modeKey+':'+m);memory.expanded.add(modeKey+':'+value);}
     applyMode();
    });nav.append(button);
   }
   printRail.addEventListener('scroll',()=>{if(host.contains(printRail)&&memory)memory.scroll.set('prints:'+group.id+':'+mode,printRail.scrollLeft);});
   function paint(){
    if(!host.contains(libraryPanel)||mode==='solid')return;
    const scroll=memory?.scroll.get('prints:'+group.id+':'+mode)??0,prefs=readCamoBrowserPrefs();
    const options={state:mode==='favorites'?{...state,favoritesOnly:true}:state,active:activePrint,reference:library?.reference,prefs};
    const ordered=browseStudioPrintChoices(prints,options);
    printRail.replaceChildren();showResults(ordered.map(c=>c.camo!),prints.length,activePrint);
    for(const choice of ordered){
     if(!isStudioPrint(choice))continue;
     const wrap=doc.createElement('div');wrap.className='fw-studio-print-card';
     const card=makeChoice(choice);card.title=camoBrowseSection(choice.camo,options);
     wrap.append(card,createCamoFavoriteButton(choice.camo,prefs.favorites.includes(choice.camo),paint,locked));printRail.append(wrap);
    }
    if(!ordered.length){const note=doc.createElement('small');note.textContent=mode==='favorites'?'No compatible favorites match these filters.':'No compatible pattern matches these filters.';printRail.append(note);}
    printRail.scrollLeft=scroll;
   }
   host.append(section);applyMode();
  }else host.append(section);
  if(memory){rail.scrollLeft=memory.scroll.get(group.id)??0;rail.addEventListener('scroll',()=>{if(host.contains(rail))memory.scroll.set(group.id,rail.scrollLeft);});}
  if(renderThumbnail&&jobs.size)retire.set(host,scheduleAppearanceThumbnails(rail,jobs,renderThumbnail));
 }
}

/** Only near-visible cards are queued; one outstanding capture per panel.
 * Retiring the panel cancels its frame and observer and rejects late results. */
function scheduleAppearanceThumbnails(rail:HTMLElement,jobs:Map<HTMLElement,{frame:HTMLElement;target:Thumbnail}>,
 render:(target:Thumbnail)=>Promise<string|null>|null){
 let disposed=false,busy=false,frame:number|null=null;
 const queue:HTMLElement[]=[];
 const schedule=()=>{if(!disposed&&!busy&&frame===null&&queue.length)frame=requestAnimationFrame(()=>{frame=null;void paint();});};
 async function paint(){
  if(disposed||busy||!rail.isConnected)return;
  const card=queue.shift(),job=card&&jobs.get(card);if(!card||!job){schedule();return;}
  busy=true;jobs.delete(card);
  try{
   const url=await render(job.target);
   if(!disposed&&rail.contains(card)&&rail.isConnected){
    job.frame.dataset.thumbnail=url?'rendered':'unavailable';
    if(url){const image=rail.ownerDocument.createElement('img');image.src=url;image.alt='';image.decoding='async';job.frame.replaceChildren(image);}
    else job.frame.textContent='No preview';
   }
  }catch{if(!disposed&&rail.contains(card)){job.frame.dataset.thumbnail='unavailable';job.frame.textContent='No preview';}}
  finally{busy=false;schedule();}
 }
 const enqueue=(card:HTMLElement)=>{if(!disposed&&jobs.has(card)&&!queue.includes(card)){queue.push(card);schedule();}};
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  if(disposed)return;
  for(const entry of entries)if(entry.isIntersecting){enqueue(entry.target as HTMLElement);observer?.unobserve(entry.target);}
 },{root:rail,rootMargin:'48px'});
 for(const card of jobs.keys())if(observer)observer.observe(card);else enqueue(card);
 return ()=>{disposed=true;observer?.disconnect();if(frame!==null)cancelAnimationFrame(frame);frame=null;queue.length=0;jobs.clear();};
}
