import {uiNode as node,uiButton as button} from '../dom-elements.ts';

/** View-only navigation. Move the original nodes into panels, preserving their
 * transaction handlers, picker instances and preview ownership. */
export type CampaignSection={id:string;label:string;content:HTMLElement};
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
  panel.append(section.content);nav.append(trigger);panels.append(panel);
  return {section,panel,trigger};
 });
 function select(next:string,emit=true){
  if(!entries.some(e=>e.section.id===next))return;
  selected=next;
  for(const {section,panel,trigger} of entries){
   const active=section.id===selected;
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
  event.preventDefault();select(entries[next].section.id);entries[next].trigger.focus();
 });
 root.append(nav,panels);if(selected)select(selected,false);
 return root;
}
