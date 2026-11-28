import {headwearCamoPixels,headwearCamoSize} from '../operator-headwear-camo.ts';
import type {AppearanceChoice,AppearanceGroup,AppearanceTab} from './appearance-model.ts';
type Thumbnail=NonNullable<AppearanceChoice['thumbnail']>;
const retire=new WeakMap<HTMLElement,()=>void>();
export function clearStudioAppearance(host:HTMLElement){retire.get(host)?.();retire.delete(host);host.replaceChildren();}
/** Small, scoped DOM surface; real authored textile pixels, no new WebGL. */
export function renderStudioAppearance(host:HTMLElement,groups:readonly AppearanceGroup[],tab:AppearanceTab,
 locked:boolean,onChoose:(groupId:string,choiceId:string)=>void,
 memory?:{groupId?:string;scroll:Map<string,number>},
 renderThumbnail?:(target:Thumbnail)=>Promise<string|null>|null){
 const doc=host.ownerDocument;clearStudioAppearance(host);
 const available=groups.filter(g=>g.tab===tab);
 const active=available.find(g=>g.id===memory?.groupId)??available[0];
 if(!active)return;
 if(memory)memory.groupId=active.id;
 if(available.length>1){
  const picker=doc.createElement('select');picker.className='fw-studio-appearance-picker';picker.setAttribute('aria-label','Appearance settings');
  for(const group of available){
   const option=doc.createElement('option');option.value=group.id;option.textContent=group.label;picker.append(option);
  }
  picker.value=active.id;
  picker.addEventListener('change',()=>{
   if(!host.contains(picker))return;
   const state=memory??{scroll:new Map<string,number>()};state.groupId=picker.value;
   renderStudioAppearance(host,groups,tab,locked,onChoose,state,renderThumbnail);
  });host.append(picker);
 }
 for(const group of [active]){
  const section=doc.createElement('section');section.className='fw-studio-appearance-group';
  const title=doc.createElement('h3');title.textContent=group.label;title.hidden=available.length>1;
  const rail=doc.createElement('div');rail.className='fw-studio-appearance-choices';
  const jobs=new Map<HTMLElement,{frame:HTMLElement;target:Thumbnail}>();
  for(const choice of group.choices){
   const b=doc.createElement('button');b.type='button';b.className='fw-studio-appearance-choice';
   b.setAttribute('aria-pressed',String(choice.selected));b.disabled=locked||!!choice.disabled;
   if(choice.note)b.title=choice.note;
   if(choice.thumbnail&&renderThumbnail&&!choice.disabled&&!choice.thumbnail.id.endsWith('-none')){
    const frame=doc.createElement('span');frame.className='fw-studio-accessory-thumb';b.append(frame);jobs.set(b,{frame,target:choice.thumbnail});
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
   b.addEventListener('click',()=>{if(host.contains(b)&&!locked&&!choice.disabled&&(!choice.selected||choice.toggle))onChoose(group.id,choice.id);});rail.append(b);
  }
  section.append(title,rail);host.append(section);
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
   if(url&&!disposed&&rail.contains(card)&&rail.isConnected){
    const image=rail.ownerDocument.createElement('img');image.src=url;image.alt='';image.decoding='async';job.frame.replaceChildren(image);
   }
  }catch{/* Text remains usable on failed GPU capture. */}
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
