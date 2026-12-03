import {confirmStudioAction} from './confirmation.ts';
import type {StudioResupplyKind} from './campaign-resupply.ts';
/** SU7: reuse the existing automatic carry editor; authorization remains with the host. */
import {createAutomaticCarryEditor} from '../ui/automatic-carry-editor.ts';
import {captureStudioSecondary} from './secondary-draft.ts';
import type {GlockRecipe} from '../arsenal/glock-saved-builds.ts';
import {quoteUnifiedPreparation} from '../equipment-unified-preparation.ts';
import type {FieldInventory} from '../equipment-field-inventory.ts';
import type {PreviewCarryLocation} from '../equipment-preview-carry-focus.ts';
import type {Carrier} from '../equipment-fixed-carrier-slots.ts';
import type {RosterState,RosterMember} from '../breach-roster.ts';
export function refitStudioCarry(roster:RosterState,id:string):RosterState{
 const member=roster.members.find(m=>m.id===id);if(!member)return roster;
 const quote=quoteUnifiedPreparation(member,{kind:'refit'});
 if(!quote.ok)return roster;
 return {...roster,members:roster.members.map(m=>m.id===id?{...m,loadout:quote.kit,magazines:quote.magazines}:m)};
}
export function mountStudioCarry(host:HTMLElement,ports:{
 current:()=>boolean;read:()=>RosterMember|null;locked:()=>boolean;preview:(member:RosterMember)=>void;
 commit:(inventory:FieldInventory)=>boolean;refit:()=>boolean;
 inspect:(location:PreviewCarryLocation)=>void;close:(message?:string)=>void;
 campaignSupply?:{read:()=>{ammo:number;medical:number;medicalHeld:number;medicalCapacity:number}|null;quote:(kind:StudioResupplyKind)=>{ok:true;spent:number}|{ok:false;reason:string};issue:(kind:StudioResupplyKind)=>boolean};
 secondary?:{quote:(recipe:GlockRecipe)=>{ok:boolean;reason?:string};choose:(recipe:GlockRecipe)=>boolean}
}){
 let selectedCarrier:Carrier|undefined;
 let disposed=false;const active=()=>!disposed&&ports.current();
 const doc=host.ownerDocument;
 function render(message=''){
  if(!active())return;host.replaceChildren();
  const source=ports.read();if(!source)return;
  ports.preview(source);
  const heading=doc.createElement('div');heading.className='fw-studio-carry-heading';
  const title=doc.createElement('strong');title.textContent='Carried Equipment';
  const description=doc.createElement('p');description.textContent='Placement is automatic. Select a carrier to inspect its contents.';
  heading.append(title,description);
  const head=doc.createElement('div');head.className='fw-studio-panel-actions';
  const close=doc.createElement('button');close.type='button';close.textContent='BACK TO ITEMS';close.addEventListener('click',()=>{if(active())ports.close();});
  const auto=doc.createElement('button');auto.type='button';auto.textContent='REFIT STORAGE';auto.disabled=ports.locked();
  auto.addEventListener('click',()=>{if(active()&&host.contains(auto)&&!ports.locked()){const changed=ports.refit();render(changed?'Storage refitted · undo available.':'No change or no valid fit.');}});
  head.append(close,auto);
  const status=doc.createElement('p');status.setAttribute('role','status');status.textContent=message;status.hidden=!message;
  const editor=createAutomaticCarryEditor(source,{presentation:'studio',locked:ports.locked(),selectedCarrier,onSelectCarrier:carrier=>{selectedCarrier=carrier;},onCommit:inventory=>{
   if(active()&&host.contains(editor)&&!ports.locked())render(ports.commit(inventory)?'Field equipment updated · undo available.':'Change rejected by current carry fit.');
  },onInspectCarrier:location=>{if(active()&&host.contains(editor))ports.inspect(location);}});
  const ammo=doc.createElement('section');ammo.className='fw-studio-carry-ammo';const titleAmmo=doc.createElement('strong');titleAmmo.textContent='Ammunition';ammo.append(titleAmmo);
  const row=(label:string,quantity:string)=>{const line=doc.createElement('div');line.className='fw-field-inventory-automatic-row';const text=doc.createElement('strong');text.textContent=label;const count=doc.createElement('span');count.textContent=quantity;line.append(text,count);ammo.append(line);return line;};
  row('Primary reserve',String(source.reserve)+' rounds');
  const recipe=captureStudioSecondary(source);if(recipe){const line=row('Sidearm spare magazines',String(recipe.spares.length));if(ports.secondary){for(const delta of [-1,1]){const next={...recipe,spares:delta<0?recipe.spares.slice(0,-1):[...recipe.spares,'belt' as const]};const allowed=delta<0?recipe.spares.length>0:recipe.spares.length<6;const q=allowed?ports.secondary.quote(next):null;const button=doc.createElement('button');button.type='button';button.textContent=delta<0?'−':'+';button.setAttribute('aria-label',(delta<0?'Remove':'Add')+' one sidearm spare magazine');button.disabled=ports.locked()||!q?.ok;if(q&&!q.ok)button.title=q.reason??'Not enough compatible storage';button.addEventListener('click',()=>{if(active()&&host.contains(button)&&!ports.locked()&&!button.disabled)render(ports.secondary?.choose(next)?'Sidearm ammunition updated · undo available.':'Sidearm ammunition change unavailable.');});line.append(button);}}}
  const stock=ports.campaignSupply?.read();if(stock&&ports.campaignSupply){const supply=ports.campaignSupply;const stockLine=doc.createElement('small');stockLine.textContent='HQ stock · '+stock.ammo+' rounds · '+stock.medical+' medical packs';ammo.append(stockLine);for(const kind of ['ammo','medical'] as const){const q=supply.quote(kind);const line=row(kind==='ammo'?'Primary ammunition resupply':'Medical consumables',kind==='ammo'?String(source.magazine)+' loaded':stock.medicalHeld+'/'+stock.medicalCapacity);const button=doc.createElement('button');button.type='button';button.textContent=q.ok?'Issue '+q.spent+(kind==='ammo'?' rounds':' pack'):'Unavailable';button.disabled=ports.locked()||!q.ok;if(!q.ok)button.title=q.reason;button.addEventListener('click',()=>{if(!active()||!host.contains(button)||button.disabled||ports.locked())return;const latest=supply.quote(kind);if(!latest.ok)return;confirmStudioAction(host,{title:kind==='ammo'?'Issue ammunition':'Issue medical supplies',message:'Stage '+latest.spent+(kind==='ammo'?' HQ rounds':' HQ medical pack')+' for this operator. Stock changes only when Apply succeeds.',valid:()=>active()&&host.contains(button)&&!ports.locked(),apply:()=>render(supply.issue(kind)?'Resupply staged · undo available.':'Resupply rejected by current stock or carry fit.')});});line.append(button);}}
  const hint=doc.createElement('small');hint.textContent=stock?'Issue uses existing HQ stock and carry-fit checks.':'Primary ammunition and medical/tool quantities follow existing issue rules.';ammo.append(hint);
  host.append(heading,head,status,editor,ammo);
  const chosen=editor.querySelector<HTMLButtonElement>('[data-carrier][aria-pressed=true]');if(chosen){selectedCarrier=chosen.dataset.carrier as Carrier;ports.inspect(selectedCarrier);}
 }
 render();return {dispose(){if(disposed)return;disposed=true;host.replaceChildren();}};
}
