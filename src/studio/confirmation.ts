/** Studio's modal presentation owns no draft, inventory or save authority. */
export function confirmStudioAction(host:HTMLElement,options:{title:string;message:string;apply:()=>void;valid?:()=>boolean;trigger?:HTMLElement|null;confirmLabel?:string}):boolean{
 if(!host.isConnected||host.closest('.fw-studio-equipment')?.querySelector('dialog[open]')||host.querySelector('dialog[open]')||options.valid?.()===false)return false;
 const doc=host.ownerDocument,trigger=options.trigger??doc.activeElement;
 const dialog=doc.createElement('dialog');dialog.className='fw-studio-dialog';dialog.setAttribute('aria-label',options.title);
 const form=doc.createElement('form'),heading=doc.createElement('strong'),copy=doc.createElement('p');heading.textContent=options.title;copy.textContent=options.message;
 const actions=doc.createElement('div');actions.className='fw-studio-dialog-actions';const cancel=doc.createElement('button'),yes=doc.createElement('button');cancel.type='button';cancel.textContent='Cancel';yes.type='submit';yes.textContent=options.confirmLabel??'Confirm';actions.append(cancel,yes);form.append(heading,copy,actions);dialog.append(form);
 let submitted=false;
 cancel.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{dialog.remove();if(trigger instanceof HTMLElement&&trigger.isConnected&&!trigger.closest('[hidden]'))trigger.focus({preventScroll:true});},{once:true});
 form.addEventListener('submit',event=>{event.preventDefault();if(submitted)return;submitted=true;dialog.close();if(host.isConnected&&options.valid?.()!==false)options.apply();});
 host.append(dialog);dialog.showModal();cancel.focus();return true;
}
