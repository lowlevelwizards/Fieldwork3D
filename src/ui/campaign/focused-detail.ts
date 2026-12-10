/** Detail routes are UI only. Move the existing controls, never duplicate
 * their callbacks or mutate the campaign. Native dialog provides inert background. */
export function closeCampaignDetails(scope:HTMLElement){
 for(const dialog of scope.querySelectorAll<HTMLDialogElement>('dialog[open]')){
  dialog.close();const owner=dialog.closest('details');if(owner)owner.open=false;
 }
}
export function focusCampaignDetail(details:HTMLDetailsElement,title?:string,presentation:'page'|'sheet'='page',mountBody?:(body:HTMLElement)=>void){
 const summary=details.querySelector(':scope > summary');
 if(!summary)return;
 const dialog=document.createElement('dialog');
 dialog.className='campaign-focused-detail'+(presentation==='sheet'?' campaign-compact-detail':'');
 const head=document.createElement('header');
 const heading=document.createElement('h2');
 heading.textContent=title??summary.textContent??'DETAILS';
 const back=document.createElement('button');back.type='button';back.textContent='BACK';
 back.className='campaign-detail-back';
 head.append(heading,back);
 const body=document.createElement('div');body.className='campaign-focused-body';
 // Lazy detail providers may append to their existing inner containers.
 for(const child of Array.from(details.children))if(child!==summary)body.append(child);
 dialog.append(head,body);details.append(dialog);
 dialog.setAttribute('aria-label',heading.textContent);
 details.classList.add('campaign-focused-entry');
 const close=()=>{
  if(dialog.open)dialog.close();
  details.open=false;
  if(summary.isConnected)(summary as HTMLElement).focus({preventScroll:true});
 };
 back.addEventListener('click',close);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('close',()=>{details.open=false;});
 let mounted=false;
 details.addEventListener('toggle',()=>{
  if(details.open&&details.isConnected&&!dialog.open){
   try{
    if(!mounted&&mountBody){const existing=new Set(body.childNodes);try{mountBody(body);mounted=true;}catch(error){for(const child of Array.from(body.childNodes))if(!existing.has(child))child.remove();throw error;}}
    dialog.showModal();back.focus({preventScroll:true});
   }catch{details.open=false;}
  }else if(!details.open&&dialog.open)dialog.close();
 });
 return {close,dialog,body};
}
