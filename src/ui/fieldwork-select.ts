import {weaponPipMeter} from './weapon-rating-view.ts';
/** Fieldwork R4 select: consistent touch/keyboard popup instead of iOS picker.
 * Anchors to the trigger and mounts within its active native dialog, or to
 * document.body outside a dialog, so clipping and top-layer inertness do not block choices. No native select appears in the primary UI.
 */
export type FieldworkChoice={value:string;label:string;disabled?:boolean;hint?:string;swatch?:string;asset?:string;assetOwner?:string;summary?:string;previewFacts?:readonly {label:string;value:string;pips?:number}[]};
export function fieldworkSelect(args:{
 label:string;value:string;choices:readonly FieldworkChoice[];
 onChange:(value:string)=>void;
 compact?:boolean;
 /** Optional expensive choice projection, resolved only when opening. */
 choicesOnOpen?:()=>readonly FieldworkChoice[];
 /** A transaction-backed caller renders the committed label after success. */
 controlledLabel?:boolean;
 /** Optional visual drawer uses the existing shared selector lifecycle. */
 paintChoices?:(menu:HTMLElement)=>void;
 /** Quick Equip previews a candidate before committing the existing transaction. */
 reviewSelection?:boolean;
}):HTMLButtonElement{
 const trigger=document.createElement('button');
 trigger.type='button';
 trigger.className='fw-select-trigger';
 trigger.setAttribute('aria-label',args.label);
 trigger.setAttribute('aria-haspopup','listbox');
 trigger.setAttribute('aria-expanded','false');
 const selected=args.choices.find(c=>c.value===args.value);
 trigger.textContent=selected?.label??args.label;
 if(args.compact)trigger.classList.add('is-compact');
 let menu:HTMLDivElement|null=null,restoreFocus=false;
 let ownerDialog:HTMLDialogElement|null=null;
 let reviewDialog:HTMLDialogElement|null=null;
 let observer:MutationObserver|null=null;
 const cleanup=()=>{
  if(!menu)return;
  document.removeEventListener('pointerdown',outside,true);
  window.removeEventListener('resize',reposition);
  document.removeEventListener('keydown',onKeydown,true);
  window.removeEventListener('scroll',reposition,true);
  ownerDialog?.removeEventListener('close',cleanup);ownerDialog=null;
  observer?.disconnect();observer=null;
  menu.remove();menu=null;
  if(reviewDialog){const dialog=reviewDialog;reviewDialog=null;dialog.close();dialog.remove();}
  trigger.setAttribute('aria-expanded','false');
  if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
  restoreFocus=false;
 };
 const reposition=()=>{
  if(!menu)return;
  if(!trigger.isConnected){cleanup();return;}
  if(reviewDialog)return;
  const r=trigger.getBoundingClientRect(),gap=5;
  const vw=window.innerWidth,vh=window.innerHeight;
  if(trigger.dataset.presentation==='kit-tiles'){
   const width=Math.min(520,vw-16);
   menu.style.width=width+'px';
   menu.style.left=Math.max(8,(vw-width)/2)+'px';
   menu.style.top='auto';
   menu.style.bottom='calc(8px + env(safe-area-inset-bottom))';
   menu.style.maxHeight=Math.max(120,Math.min(460,vh*.62))+'px';
   return;
  }
  const width=Math.min(270,Math.max(172,r.width));
  menu.style.width=width+'px';
  menu.style.left=Math.min(vw-width-6,Math.max(6,r.right-width))+'px';
  const below=vh-r.bottom-gap,above=r.top-gap;
  const down=below>=Math.min(188,above);
  menu.style.maxHeight=Math.max(90,Math.min(260,down?below:above))+'px';
  menu.style.top=down?r.bottom+gap+'px':'auto';
  menu.style.bottom=down?'auto':vh-r.top+gap+'px';
 };
 const outside=(event:PointerEvent)=>{
  if(reviewDialog)return;
  if(menu&&!menu.contains(event.target as Node)&&
   !trigger.contains(event.target as Node))cleanup();
 };
 const onKeydown=(event:KeyboardEvent)=>{
  if(!menu)return;
  if(event.key==='Escape'){
   event.preventDefault();restoreFocus=true;cleanup();return;
  }
  const entries=[...menu.querySelectorAll<HTMLButtonElement>(
   '.fw-select-choice:not(:disabled)')];
  if(!entries.length)return;
  const current=entries.indexOf(document.activeElement as HTMLButtonElement);
  if(reviewDialog&&current<0)return;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();
   entries[(current+(event.key==='ArrowDown'?1:-1)+entries.length)%entries.length]
    .focus({preventScroll:true});
  }
  if(event.key==='Home'||event.key==='End'){
   event.preventDefault();
   entries[event.key==='Home'?0:entries.length-1].focus({preventScroll:true});
  }
 };
 trigger.addEventListener('click',()=>{
  if(menu){cleanup();return;}
  menu=document.createElement('div');
  menu.className='fw-select-menu';
  if(trigger.dataset.presentation==='kit-tiles')menu.classList.add('fw-select-kit-drawer');
  if(args.reviewSelection)menu.classList.add('qe-picker-options');
  menu.setAttribute('role','listbox');
  menu.setAttribute('aria-label',args.label);
  const choices=args.choicesOnOpen?.()??args.choices;
  let candidate=choices.find(c=>c.value===args.value)??choices[0];
  const preview=document.createElement('div');preview.className='qe-picker-preview';
  const confirm=document.createElement('button');confirm.type='button';confirm.className='campaign-primary qe-picker-confirm';
  const change=()=>{
   if(!candidate||candidate.disabled||candidate.value===args.value)return;
   const value=candidate.value;restoreFocus=true;cleanup();
   if(!args.controlledLabel)trigger.textContent=candidate.label;
   args.onChange(value);
  };
  confirm.addEventListener('click',change);
  const showCandidate=()=>{
   if(!candidate||!menu)return;
   preview.replaceChildren();
   const image=document.createElement('div');image.className='qe-picker-image';
   const icon=trigger.querySelector(':scope > .campaign-kit-icon')??trigger.querySelector('.campaign-kit-icon');
   if(icon)image.append(icon.cloneNode(true));
   if(candidate.asset){
    image.dataset.campaignAsset=candidate.asset;
    if(candidate.assetOwner)image.dataset.campaignPortrait=candidate.assetOwner;
    const current=trigger.querySelector<HTMLElement>('[data-campaign-secondary-recipe]');
    if(candidate.value===args.value&&current)image.dataset.campaignSecondaryRecipe=current.dataset.campaignSecondaryRecipe;
   }
   image.setAttribute('aria-hidden','true');
   const label=document.createElement('h3');label.textContent=candidate.label;
   const hint=document.createElement('p');hint.textContent=candidate.hint??'';
   const badge=document.createElement('small');badge.className='qe-picker-status';badge.textContent=candidate.value===args.value?'Equipped':candidate.disabled?'Unavailable':'Selected';
   preview.append(image,badge,label,hint);
   if(candidate.previewFacts?.length){
    const facts=document.createElement('div');facts.className='qe-picker-facts';
    for(const fact of candidate.previewFacts){
     const line=document.createElement('div'),name=document.createElement('span');name.textContent=fact.label;
     line.append(name);
     if(fact.pips!==undefined)line.append(weaponPipMeter(fact.label,fact.pips));
     else{const value=document.createElement('strong');value.textContent=fact.value;line.append(value);}
     facts.append(line);
    }
    preview.append(facts);
   }
   for(const option of menu.querySelectorAll<HTMLButtonElement>('.fw-select-choice')){
    const active=option.dataset.value===candidate.value;option.setAttribute('aria-selected',String(active));option.classList.toggle('is-selected',active);
   }
   confirm.disabled=!!candidate.disabled||candidate.value===args.value;
   confirm.textContent=candidate.value===args.value?'Already equipped':candidate.value==='none'||candidate.value.endsWith('-none')?'Unequip':candidate.value.startsWith('purchase:')||/buy|purchase/i.test(candidate.hint??'')?'Buy & equip':'Equip';
   args.paintChoices?.(preview);
  };
  for(const entry of choices){
   const option=document.createElement('button');
   option.type='button';option.className='fw-select-choice';option.dataset.value=entry.value;
   option.setAttribute('role','option');
   option.setAttribute('aria-selected',String(entry.value===args.value));
   if(entry.swatch){
    const chip=document.createElement('span');
    chip.className='fw-select-color-chip';
    chip.style.backgroundColor=entry.swatch;
    option.append(chip);
   }
   if(trigger.dataset.presentation==='kit-tiles'){
    const icon=trigger.querySelector(':scope > .campaign-kit-icon')??trigger.querySelector('.campaign-kit-icon');
    if(entry.asset){const image=document.createElement('span');image.className='campaign-catalog-preview fw-select-asset';image.dataset.campaignAsset=entry.asset;if(entry.assetOwner)image.dataset.campaignPortrait=entry.assetOwner;const current=trigger.querySelector<HTMLElement>('[data-campaign-secondary-recipe]');if(entry.value===args.value&&current)image.dataset.campaignSecondaryRecipe=current.dataset.campaignSecondaryRecipe;image.setAttribute('aria-hidden','true');if(icon)image.append(icon.cloneNode(true));option.append(image);}
    else if(icon)option.append(icon.cloneNode(true));
   }
   const title=document.createElement('strong');title.textContent=entry.label;
   const copy=document.createElement('span');copy.className='qe-choice-copy';
   (args.reviewSelection?copy:option).append(title);
   if(entry.hint){
    const hint=document.createElement('small');hint.textContent=args.reviewSelection?entry.summary??entry.hint:entry.hint;
    (args.reviewSelection?copy:option).append(hint);
   }
   if(args.reviewSelection)option.append(copy);
   option.disabled=!!entry.disabled;option.dataset.unavailable=String(!!entry.disabled);
   if(entry.value===args.value)option.classList.add('is-selected');
   option.addEventListener('click',()=>{
    if(option.disabled)return;
    if(args.reviewSelection){candidate=entry;showCandidate();return;}
    if(!args.controlledLabel)trigger.textContent=entry.label;
    restoreFocus=true;cleanup();
    if(entry.value!==args.value)args.onChange(entry.value);
   });
   menu.append(option);
  }
  ownerDialog=trigger.closest<HTMLDialogElement>('dialog[open]');
  if(args.reviewSelection){
   reviewDialog=document.createElement('dialog');reviewDialog.className='campaign-focused-detail qe-picker-dialog';
   const header=document.createElement('header');
   const title=document.createElement('h2');title.textContent=trigger.querySelector('.qe-slot-caption')?.textContent??args.label;
   const back=document.createElement('button');back.type='button';back.className='campaign-detail-back';back.textContent='BACK';back.addEventListener('click',()=>{restoreFocus=true;cleanup();});
   header.append(title,back);reviewDialog.setAttribute('aria-label',title.textContent);
   const body=document.createElement('div');body.className='campaign-focused-body qe-picker-body';body.append(preview,menu);
   const footer=document.createElement('footer');footer.className='qe-picker-footer';footer.append(confirm);
   reviewDialog.append(header,body,footer);
   (ownerDialog??trigger.closest('.campaign-screen')??document.body).append(reviewDialog);
   reviewDialog.addEventListener('cancel',event=>{event.preventDefault();restoreFocus=true;cleanup();});
   reviewDialog.showModal();showCandidate();
  }else (ownerDialog??document.body).append(menu);
  ownerDialog?.addEventListener('close',cleanup,{once:true});
  trigger.setAttribute('aria-expanded','true');
  if(args.paintChoices){menu.classList.add('cxr-visual-choice-drawer');args.paintChoices(menu);}
  // Workspace snapshots can remove a trigger without a pointer/scroll event.
  if(typeof MutationObserver!=='undefined'){
   observer=new MutationObserver(()=>{if(!trigger.isConnected||trigger.closest('[hidden]'))cleanup();});
   observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  reposition();
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('keydown',onKeydown,true);
  window.addEventListener('resize',reposition);
  window.addEventListener('scroll',reposition,true);
  const current=menu.querySelector<HTMLButtonElement>('.is-selected:not(:disabled)');
  const target=current??menu.querySelector<HTMLButtonElement>('button:not(:disabled)');
  target?.focus({preventScroll:true});
  if(args.choicesOnOpen&&!reviewDialog)target?.scrollIntoView({block:'nearest'});
 });
 return trigger;
}
