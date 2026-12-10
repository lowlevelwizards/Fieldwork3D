import {SHIELD_PROFILES,type ShieldModel,type ShieldIssue} from '../equipment-shields.ts';
/** Compact preparation surface reused by Studio, Campaign and Quick Play.
 * The live preview uses the actual 3D model; these cards are schematic. */
export function createShieldEquipmentChoices(issue:ShieldIssue|undefined,options:{
 canChoose:(model:ShieldModel|null)=>boolean;choose:(model:ShieldModel|null)=>void;locked?:boolean;
 offered?:(model:ShieldModel|null)=>boolean;
 choiceDetail?:(model:ShieldModel|null)=>string;
 service?:{label:string;enabled:boolean;commit:()=>void};
 renderModel?:(model:ShieldModel,isCurrent:()=>boolean)=>Promise<string|null>
}):HTMLElement{
 const root=document.createElement('section');root.className='fw-outfitter-gallery';
 root.setAttribute('aria-label','Protective equipment · shields');
 const heading=document.createElement('div');heading.className='fw-outfitter-context';
 const title=document.createElement('strong');title.textContent='HANDHELD PROTECTION';
 const detail=document.createElement('small');detail.textContent=issue?
  'Condition '+issue.condition+' / '+SHIELD_PROFILES[issue.model].integrity:
  'Optional equipment · occupies a hand';
 heading.append(title,detail);root.append(heading);
 const row=document.createElement('div');row.className='fw-outfitter-options';
 for(const model of [null,'compact','heavy'] as const){
  const selected=(issue?.model??null)===model;
  if(!selected&&options.offered?.(model)===false)continue;
  const b=document.createElement('button');b.type='button';b.className='fw-outfitter-option';
  b.dataset.shieldModel=model??'none';b.dataset.equipped=String(selected);b.dataset.selected=String(selected);
  b.setAttribute('aria-pressed',String(selected));b.disabled=!!options.locked||!selected&&!options.canChoose(model);
  const preview=document.createElement('div');preview.className='fw-outfitter-gallery-image';
  preview.style.display='grid';preview.style.placeItems='center';
  if(model){
   const panel=document.createElement('span');panel.setAttribute('aria-hidden','true');
   Object.assign(panel.style,{width:model==='compact'?'34%':'42%',height:model==='compact'?'62%':'84%',minHeight:'40px',maxWidth:'54px',background:'#424b4c',border:'2px solid #a2aca8',borderRadius:'3px',position:'relative',display:'block',boxSizing:'border-box'});
   const pane=document.createElement('span');Object.assign(pane.style,{position:'absolute',top:'14%',left:'21%',width:'58%',height:'15%',background:'#b0c3c5',border:'2px solid #242c2d',boxSizing:'border-box'});panel.append(pane);preview.append(panel);
   if(options.renderModel&&(selected||!b.disabled)){
    preview.dataset.thumbnail='pending';
    const current=()=>root.isConnected&&b.isConnected;
    // Let the caller mount the panel before the shared renderer checks its lifetime.
    queueMicrotask(()=>{if(!current())return;void options.renderModel!(model,current).then(src=>{
     if(!current())return;
     if(!src){preview.dataset.thumbnail='fallback';return;}
     const image=document.createElement('img');image.alt='';image.src=src;
     Object.assign(image.style,{width:'100%',height:'100%',objectFit:'contain'});
     preview.replaceChildren(image);preview.dataset.thumbnail='ready';
    }).catch(()=>{if(current())preview.dataset.thumbnail='fallback';});});
   }
  }else preview.textContent='—';
  const copy=document.createElement('div');copy.className='fw-outfitter-option-copy';
  const name=document.createElement('strong');name.textContent=model?SHIELD_PROFILES[model].label:'None';
  const hint=document.createElement('small');hint.textContent=model?(model==='compact'?'Lighter':'Heavier')+' · '+SHIELD_PROFILES[model].massKg+' kg':'Hands free';
  copy.append(name,hint);
  const detail=options.choiceDetail?.(model);if(detail){const line=document.createElement('small');line.textContent=detail;copy.append(line);}b.append(preview,copy);
  b.addEventListener('click',()=>{if(!selected&&!b.disabled)options.choose(model);});row.append(b);
 }
 root.append(row);
 if(options.service){const b=document.createElement('button');b.type='button';b.className='campaign-quick-kit-refill';b.textContent=options.service.label;b.disabled=!!options.locked||!options.service.enabled;b.addEventListener('click',()=>options.service?.commit());root.append(b);}
 return root;
}
