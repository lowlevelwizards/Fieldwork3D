import {newOperationsCampaign} from '../../campaign-state.ts';
import {createCampaignPortraits} from './operator-portraits.ts';
import {OPERATIONS_FORCES} from '../../operations-campaign-profile.ts';
import type {OperationsForce} from '../../operations-content-foundation.ts';
export type OperationsDraft={force:OperationsForce;name:string;seed:number};
export function chooseOperationsForce(seed:number,replacing:boolean):Promise<OperationsDraft|null>{
 return new Promise(resolve=>{
  const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const backdrop=document.createElement('div');backdrop.className='fw-confirm-backdrop';
  const dialog=document.createElement('section');dialog.className='fw-confirm-dialog fw-sheet';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Create Operations campaign');
  const heading=document.createElement('h2');heading.textContent='NEW OPERATIONS CAMPAIGN';
  const description=document.createElement('p');description.textContent='Choose a conventional military equipment pool. Both start with four operators and the same command progression.';
  let force:OperationsForce='western';
  const choices=document.createElement('div');choices.className='fw-confirm-actions';
  const name=document.createElement('input');name.type='text';name.maxLength=40;name.value=OPERATIONS_FORCES.western.name;name.setAttribute('aria-label','Detachment name');
  const seedInput=document.createElement('input');seedInput.type='number';seedInput.min='1';seedInput.max='4294967295';seedInput.step='1';seedInput.value=String((seed>>>0)||1);seedInput.setAttribute('aria-label','Campaign seed');
  const portraits=createCampaignPortraits();
  const roster=document.createElement('div');roster.style.display='grid';roster.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';roster.style.gap='6px';
  const preview=document.createElement('p');const message=document.createElement('p');message.textContent=replacing?'Starting replaces only the Operations save. Export it first to preserve your old detachment.':'Dispatch, Classic and Sandbox saves remain unchanged.';
  const selectButtons:HTMLButtonElement[]=[];
  function update(){
   selectButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String((i===0?'western':'eastern')===force)));
   preview.textContent=force==='western'?'4 operators · M16A2 · woodland field uniforms · PASGT · ALICE webbing':'4 operators · AK-74 · Flora field uniforms · steel helmets · field webbing';
   preview.textContent+=' · 1,200 CR · 8 roster capacity · team leader, two riflemen, medic';
   portraits.cancel();roster.replaceChildren();
   try{
    const candidate=newOperationsCampaign((Number(seedInput.value)>>>0)||1,force);
    for(const member of candidate.operators){
     const card=document.createElement('div');card.style.minWidth='0';
     const image=document.createElement('div');image.className='campaign-portrait';image.dataset.campaignPortrait=member.id;image.dataset.campaignPortraitFrame='full';image.style.minHeight='72px';image.style.height='96px';
     const caption=document.createElement('small');caption.textContent=member.callsign+' · '+member.background;card.append(image,caption);roster.append(card);
    }
    portraits.paint(roster,candidate);
   }catch{const unavailable=document.createElement('small');unavailable.textContent='Starting kit preview unavailable';roster.append(unavailable);}
  }
  for(const side of ['western','eastern'] as const){
   const b=document.createElement('button');b.type='button';b.className='fw-button';b.textContent=OPERATIONS_FORCES[side].label;
   b.addEventListener('click',()=>{if(name.value===OPERATIONS_FORCES[force].name)name.value=OPERATIONS_FORCES[side].name;force=side;update();});choices.append(b);selectButtons.push(b);
  }
  const actions=document.createElement('div');actions.className='fw-confirm-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='fw-button';cancel.textContent='CANCEL';
  const start=document.createElement('button');start.type='button';start.className='fw-button';start.textContent='START OPERATIONS';start.dataset.primary='';
  const error=document.createElement('p');error.setAttribute('role','alert');
  function finish(value:OperationsDraft|null){portraits.cancel();backdrop.remove();prior?.focus({preventScroll:true});resolve(value);}
  cancel.addEventListener('click',()=>finish(null));start.addEventListener('click',()=>{
   const trimmed=name.value.trim(),n=Number(seedInput.value);
   if(!trimmed||trimmed.length>40||/[\x00-\x1f\x7f]/.test(trimmed)||!Number.isInteger(n)||n<1||n>0xffffffff){error.textContent='Enter a detachment name and seed between 1 and 4294967295.';return;}
   finish({force,name:trimmed,seed:n});
  });
  backdrop.addEventListener('click',e=>{if(e.target===backdrop)finish(null);});
  backdrop.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();finish(null);}if(e.key==='Tab'){const focus=[...selectButtons,name,seedInput,cancel,start];const i=focus.indexOf(document.activeElement as HTMLButtonElement);e.preventDefault();focus[i<0?(e.shiftKey?focus.length-1:0):(i+(e.shiftKey?focus.length-1:1))%focus.length].focus();}});
  const label=(title:string,input:HTMLInputElement)=>{const el=document.createElement('label');el.className='fw-text-prompt-label';el.textContent=title;el.append(input);return el;};
  seedInput.addEventListener('change',update);
  actions.append(cancel,start);dialog.append(heading,description,choices,preview,roster,label('DETACHMENT NAME',name),label('SEED',seedInput),message,error,actions);backdrop.append(dialog);
  (Array.from(document.querySelectorAll('dialog[open]')).at(-1)??document.body).append(backdrop);update();selectButtons[0].focus();
 });
}
