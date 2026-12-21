import {uiNode as node,uiButton as button} from '../dom-elements.ts';

/** One native detail surface for records, with focus returned to the opener. */
export function openRecordsDialog(host:HTMLElement,title:string,back:string,render:(body:HTMLElement,close:()=>void,footer:HTMLElement)=>void){
 const origin=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const dialog=node('dialog','campaign-focused-detail cxr-records-dialog');
 dialog.setAttribute('aria-label',title);
 const header=node('header'),heading=node('h2','',title),body=node('div','campaign-focused-body'),footer=node('footer','cxr-records-footer');
 heading.tabIndex=-1;
 const close=()=>dialog.close();
 header.append(button('‹ '+back,close,'campaign-detail-back'),heading);
 render(body,close,footer);
 dialog.append(header,body);
 if(footer.childElementCount)dialog.append(footer);
 dialog.addEventListener('close',()=>{
  dialog.remove();
  const active=Array.from(document.querySelectorAll('dialog[open]')).at(-1);
  if(origin?.isConnected&&origin.getClientRects().length&&(!active||active.contains(origin)))origin.focus({preventScroll:true});
 },{once:true});
 host.append(dialog);dialog.showModal();heading.focus({preventScroll:true});
 return dialog;
}
