import {headwearCamoPixels,headwearCamoSize} from '../operator-headwear-camo.ts';
import type {AppearanceGroup,AppearanceTab} from './appearance-model.ts';
/** Small, scoped DOM surface; real authored textile pixels, no new WebGL. */
export function renderStudioAppearance(host:HTMLElement,groups:readonly AppearanceGroup[],tab:AppearanceTab,
 locked:boolean,onChoose:(groupId:string,choiceId:string)=>void){
 const doc=host.ownerDocument;host.replaceChildren();
 for(const group of groups.filter(g=>g.tab===tab)){
  const section=doc.createElement('section');section.className='fw-studio-appearance-group';
  const title=doc.createElement('h3');title.textContent=group.label;
  const rail=doc.createElement('div');rail.className='fw-studio-appearance-choices';
  for(const choice of group.choices){
   const b=doc.createElement('button');b.type='button';b.className='fw-studio-appearance-choice';
   b.setAttribute('aria-pressed',String(choice.selected));b.disabled=locked||!!choice.disabled;
   if(choice.note)b.title=choice.note;
   if(choice.hex!==undefined){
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
   b.addEventListener('click',()=>{if(!locked&&!choice.disabled&&(!choice.selected||choice.toggle))onChoose(group.id,choice.id);});rail.append(b);
  }
  section.append(title,rail);host.append(section);
 }
}
