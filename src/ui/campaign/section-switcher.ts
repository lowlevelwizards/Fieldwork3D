import {uiNode as node,uiButton as button} from '../dom-elements.ts';

/** View-only navigation. Move the original nodes into panels, preserving their
 * transaction handlers, picker instances and preview ownership. */
export type CampaignSection={id:string;label:string;content:HTMLElement|(()=>HTMLElement)};
export function createCampaignSectionSwitcher(id:string,sections:readonly CampaignSection[],initial:string,onSelect:(id:string)=>void=()=>{}){
 const root=node('div','campaign-section-switcher');
 const nav=node('div','campaign-section-switcher-nav');
 nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Choose section');
 const panels=node('div','campaign-section-switcher-panels');
 let selected=sections.some(s=>s.id===initial)?initial:sections[0]?.id;
 const entries=sections.map(section=>{
  const panel=node('section','campaign-section-switcher-panel');
  panel.id=id+'-'+section.id+'-panel';panel.setAttribute('role','tabpanel');
  const trigger=button(section.label,()=>select(section.id),'campaign-section-switcher-tab');
  trigger.id=id+'-'+section.id+'-tab';trigger.setAttribute('role','tab');
  trigger.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',trigger.id);
  let mounted=false;
  const mount=()=>{if(mounted)return;panel.append(typeof section.content==='function'?section.content():section.content);mounted=true;};
  nav.append(trigger);panels.append(panel);
  return {section,panel,trigger,mount};
 });
 function select(next:string,emit=true){
  if(!entries.some(e=>e.section.id===next))return;
  selected=next;
  for(const {section,panel,trigger,mount} of entries){
   const active=section.id===selected;
   if(active)mount();
   panel.hidden=!active;trigger.tabIndex=active?0:-1;
   trigger.setAttribute('aria-selected',String(active));
  }
  if(emit)onSelect(next);
 }
 nav.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const index=entries.findIndex(e=>e.trigger===document.activeElement);if(index<0)return;
  const next=event.key==='Home'?0:event.key==='End'?entries.length-1:
   (index+(event.key==='ArrowRight'?1:-1)+entries.length)%entries.length;
  event.preventDefault();select(entries[next].section.id);entries[next].trigger.focus({preventScroll:true});
 });
 root.append(nav,panels);if(selected)select(selected,false);
 return root;
}

const NAV_GLYPHS:Record<string,string>={
 ammo:'M4 20h16v-4H4ZM6 16V8l2-4 2 4v8M14 16V8l2-4 2 4v8',
 medical:'M3 8h18v13H3ZM8 8V4h8v4M12 11v7M8.5 14.5h7',
 site:'M3 21V7l9-4 9 4v14ZM8 21v-7h8v7M8 9h2M14 9h2',
 environment:'M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
 overview:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
 personnel:'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM1 21v-3a7 7 0 0 1 14 0v3ZM16 4a4 4 0 0 1 0 8M17 15a6 6 0 0 1 6 6',
 contracts:'M3 6h7l2 3h9v12H3ZM3 6V3h9l2 3h7v3',
 logistics:'M3 7 12 3l9 4v10l-9 4-9-4ZM3 7l9 4 9-4M12 11v10',
 chronicle:'M5 3h14v18H5ZM8 7h8M8 11h8M8 15h5'
};
export function campaignNavIcon(id:string){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.classList.add('campaign-nav-icon');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d',NAV_GLYPHS[id]??'M4 4h16v16H4Z');
 path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
 path.setAttribute('stroke-width','1.6');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);return svg;
}
