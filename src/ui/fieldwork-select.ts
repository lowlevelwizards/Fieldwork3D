/** Fieldwork R4 select: consistent touch/keyboard popup instead of iOS picker.
 * Anchors to the trigger and mounts within its active native dialog, or to
 * document.body outside a dialog, so clipping and top-layer inertness do not block choices. No native select appears in the primary UI.
 */
export type FieldworkChoice={value:string;label:string;disabled?:boolean;hint?:string;swatch?:string;asset?:string;assetOwner?:string};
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
  trigger.setAttribute('aria-expanded','false');
  if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true});
  restoreFocus=false;
 };
 const reposition=()=>{
  if(!menu)return;
  if(!trigger.isConnected){cleanup();return;}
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
  menu.setAttribute('role','listbox');
  menu.setAttribute('aria-label',args.label);
  const choices=args.choicesOnOpen?.()??args.choices;
  for(const entry of choices){
   const option=document.createElement('button');
   option.type='button';option.className='fw-select-choice';
   option.setAttribute('role','option');
   option.setAttribute('aria-selected',String(entry.value===args.value));
   if(entry.swatch){
    const chip=document.createElement('span');
    chip.className='fw-select-color-chip';
    chip.style.backgroundColor=entry.swatch;
    option.append(chip);
   }
   if(trigger.dataset.presentation==='kit-tiles'){
    const icon=trigger.querySelector('.campaign-kit-icon');
    if(entry.asset){const image=document.createElement('span');image.className='campaign-catalog-preview fw-select-asset';image.dataset.campaignAsset=entry.asset;if(entry.assetOwner)image.dataset.campaignPortrait=entry.assetOwner;image.setAttribute('aria-hidden','true');if(icon)image.append(icon.cloneNode(true));option.append(image);}
    else if(icon)option.append(icon.cloneNode(true));
   }
   const title=document.createElement('strong');title.textContent=entry.label;
   option.append(title);
   if(entry.hint){
    const hint=document.createElement('small');hint.textContent=entry.hint;
    option.append(hint);
   }
   option.disabled=!!entry.disabled;option.dataset.unavailable=String(!!entry.disabled);
   if(entry.value===args.value)option.classList.add('is-selected');
   option.addEventListener('click',()=>{
    if(option.disabled)return;
    if(!args.controlledLabel)trigger.textContent=entry.label;
    restoreFocus=true;cleanup();
    if(entry.value!==args.value)args.onChange(entry.value);
   });
   menu.append(option);
  }
  ownerDialog=trigger.closest<HTMLDialogElement>('dialog[open]');
  (ownerDialog??document.body).append(menu);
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
  if(args.choicesOnOpen)target?.scrollIntoView({block:'nearest'});
 });
 return trigger;
}
