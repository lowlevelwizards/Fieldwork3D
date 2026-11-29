import {headwearCamoPixels,headwearCamoSize} from '../operator-headwear-camo.ts';
import {createCamoBrowseControls,createCamoFavoriteButton,createCamoResultSummary} from '../operator-material-browser-ui.ts';
import {readCamoBrowserPrefs,camoBrowseSection} from '../operator-material-browser.ts';
import {browseStudioPrintChoices,isStudioPrint} from './appearance-browser.ts';
import type {AppearanceChoice,AppearanceGroup,AppearanceTab} from './appearance-model.ts';
type Thumbnail=NonNullable<AppearanceChoice['thumbnail']>|{groupId:string;choiceId:string};
const visualDetail=(id:string)=>/^(helmet-|pasgt-|m1-|m56-|ssh40-|beret-|band-color$|face-wear$|mask-construction$|goggle-position$|frame-shape$|identity-hair$|sleeves$|hem$|alice-load$|m1956-load$)/.test(id);
const retire=new WeakMap<HTMLElement,()=>void>();
export function clearStudioAppearance(host:HTMLElement){retire.get(host)?.();retire.delete(host);host.replaceChildren();}
/** Small, scoped DOM surface; real authored textile pixels, no new WebGL. */
export function renderStudioAppearance(host:HTMLElement,groups:readonly AppearanceGroup[],tab:AppearanceTab,
 locked:boolean,onChoose:(groupId:string,choiceId:string)=>void,
 memory?:{groupId?:string;scroll:Map<string,number>;expanded?:Set<string>},
 renderThumbnail?:(target:Thumbnail)=>Promise<string|null>|null,onGroupActive?:(id:string)=>void){
 const doc=host.ownerDocument;clearStudioAppearance(host);
 const available=groups.filter(g=>g.tab===tab);
 const active=available.find(g=>g.id===memory?.groupId)??available[0];
 if(!active)return;
 onGroupActive?.(active.id);
 if(memory)memory.groupId=active.id;
 if(available.length>1){
  const picker=doc.createElement('nav');picker.className='fw-studio-appearance-picker';picker.setAttribute('aria-label','Appearance settings');
  for(const group of available){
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
  const section=doc.createElement('section');section.className='fw-studio-appearance-group';
  const title=doc.createElement('h3');title.textContent=group.label;title.hidden=available.length>1;
  const rail=doc.createElement('div');rail.className='fw-studio-appearance-choices';
  const jobs=new Map<HTMLElement,{frame:HTMLElement;target:Thumbnail}>();
  const makeChoice=(choice:AppearanceChoice)=>{
   const b=doc.createElement('button');b.type='button';b.className='fw-studio-appearance-choice';
   b.dataset.choiceId=choice.id;b.setAttribute('aria-pressed',String(choice.selected));b.disabled=locked||!!choice.disabled;
   if(choice.note)b.title=choice.note;
   const target:Thumbnail|undefined=choice.thumbnail??(group.tab==='details'&&visualDetail(group.id)&&choice.hex===undefined&&!choice.camo?{groupId:group.id,choiceId:choice.id}:undefined);
   if(target){
    const frame=doc.createElement('span');frame.className='fw-studio-accessory-thumb';b.append(frame);
    const empty='slot' in target&&target.id.endsWith('-none');
    frame.dataset.thumbnail=empty?'empty':choice.disabled?'restricted':renderThumbnail?'pending':'unavailable';
    if(empty)frame.textContent='—';else if(choice.disabled)frame.textContent='Restricted';else if(renderThumbnail){frame.textContent='…';jobs.set(b,{frame,target});}else frame.textContent='No preview';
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
   if(choice.note){const note=doc.createElement('small');note.textContent=choice.note;b.append(note);}
   b.addEventListener('click',()=>{if(host.contains(b)&&!locked&&!choice.disabled&&(!choice.selected||choice.toggle))onChoose(group.id,choice.id);});return b;
  };
  const library=group.camoBrowser;
  const prints=library?group.choices.filter(isStudioPrint):[];
  for(const choice of group.choices)if(!library||!isStudioPrint(choice))rail.append(makeChoice(choice));
  section.append(title,rail);
  if(library&&prints.length){
   const disclosure=doc.createElement('details');disclosure.className='fw-studio-camo-library';
   const summary=doc.createElement('summary');summary.textContent='CAMOUFLAGE · '+prints.length+' compatible patterns';disclosure.append(summary);
   const activePrint=prints.find(c=>c.selected)?.camo??null;
   const prefsKey='camo:'+group.id;
   disclosure.open=memory?.expanded?.has(prefsKey)??false;
   disclosure.addEventListener('toggle',()=>{
    if(!host.contains(disclosure))return;
    if(memory){memory.expanded??=new Set();if(disclosure.open)memory.expanded.add(prefsKey);else memory.expanded.delete(prefsKey);}
    if(disclosure.open)paint();
   });
   const printRail=doc.createElement('div');printRail.className='fw-studio-appearance-choices';
   const state=createCamoBrowseControls(disclosure,library.key,()=>paint(),'studio');
   const showResults=createCamoResultSummary(disclosure);
   disclosure.append(printRail);section.append(disclosure);
   const scrollKey='prints:'+group.id;
   printRail.addEventListener('scroll',()=>{if(host.contains(printRail)&&memory)memory.scroll.set(scrollKey,printRail.scrollLeft);});
   function paint(){
    if(!host.contains(disclosure)||!disclosure.open)return;
    const scroll=memory?.scroll.get(scrollKey)??printRail.scrollLeft,prefs=readCamoBrowserPrefs();
    const options={state,active:activePrint,reference:library?.reference,prefs};
    const ordered=browseStudioPrintChoices(prints,options);
    printRail.replaceChildren();showResults(ordered.map(c=>c.camo!),prints.length,activePrint);
    for(const choice of ordered){
     if(!isStudioPrint(choice))continue;
     const wrap=doc.createElement('div');wrap.className='fw-studio-print-card';
     const card=makeChoice(choice);card.title=camoBrowseSection(choice.camo,options);
     wrap.append(card,createCamoFavoriteButton(choice.camo,prefs.favorites.includes(choice.camo),paint,locked));printRail.append(wrap);
    }
    if(!ordered.length){const note=doc.createElement('small');note.textContent='No compatible pattern matches these filters.';printRail.append(note);}
    printRail.scrollLeft=scroll;
   }
   host.append(section);if(disclosure.open)paint();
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
