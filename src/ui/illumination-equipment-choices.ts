/** Compact visual preparation choices, backed exclusively by caller-owned
 * availability and commit functions. Schematic glyphs are not model previews. */
import {uiNode as node} from './dom-elements.ts';
const ns='http://www.w3.org/2000/svg';
function glyph(value:string){
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 48 28');svg.setAttribute('aria-hidden','true');
 const shape=(d:string)=>{const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.5');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);};
 if(['none','off','light-none'].includes(value))shape('M17 14h14');
 else if(value==='monocular')shape('M14 7h20v14H14z M22 3v4 M34 10h4v8h-4 M18 10v8');
 else if(value==='dual-tube')shape('M7 8h13v13H7z M28 8h13v13H28z M20 12h8 M24 4v8');
 else shape('M6 10h22l5-4h7v16h-7l-5-4H6z M10 10v8 M24 10v8');
 return svg;
}
export function createIlluminationChoices(label:string,current:string,rows:readonly (readonly [string,string])[],can:(value:string)=>boolean,apply:(value:string)=>void){
 const root=node('section','fw-illumination-choices');root.dataset.choiceGroup=label;
 root.setAttribute('role','group');root.setAttribute('aria-label',label);
 root.append(node('strong','fw-illumination-heading',label));
 const choices=node('div','fw-illumination-options');
 for(const [value,name] of rows){
  const selected=value===current;
  const button=node('button','fw-illumination-option');button.type='button';
  button.dataset.choiceValue=value;button.setAttribute('aria-pressed',String(selected));
  button.setAttribute('aria-label',label+' · '+name);
  button.disabled=!selected&&!can(value);
  button.title=button.disabled?'Unavailable with current equipment or carrying capacity':selected?'Currently equipped':name;
  button.append(glyph(value),node('span','',name));
  button.addEventListener('click',()=>{if(!selected&&!button.disabled)apply(value);});
  choices.append(button);
 }
 root.append(choices);return root;
}
