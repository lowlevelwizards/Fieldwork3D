import {isOperationsCareer} from '../../operations-campaign-profile.ts';
import {quoteRequisition} from '../../campaign-logistics.ts';
import {quoteCampaignWorkshop} from '../../campaign-workshop.ts';
import {catalogWeaponOfferings} from '../../campaign-weapon-procurement.ts';
import {gearOfferings,gearName} from '../../campaign-gear-economy.ts';
import {familyPreset} from '../../equipment-weapon-families.ts';
import type {CampaignState} from '../../campaign-state.ts';
import type {CampaignHandlers} from '../../campaign-ui.ts';
import type {SupplyOfferKey} from '../../equipment-supply-offers.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';
import {confirmFieldworkAction} from '../fieldwork-controls.ts';
import {campaignNavIcon} from './section-switcher.ts';
import {focusCampaignDetail} from './focused-detail.ts';
import {createCampaignVisualCatalog,type CatalogViewState} from './visual-catalog.ts';
import {projectSupply,projectArmory} from './supply-summary.ts';
import {createEquipmentReadinessPanel} from '../equipment-readiness-panel.ts';

export function createCareerSupply(c:CampaignState,h:CampaignHandlers,a:{state:CatalogViewState;paint:()=>void}){
 const p=projectSupply(c,h.carryMode),q=p.refill,root=node('section','campaign-section cxr-supply');
 const reserve=node('section','cxr-supply-reserve');
 const heading=node('div','cxr-supply-heading');heading.append(node('h2','','HQ reserves'));reserve.append(heading);
 const issue=node('section','cxr-supply-issue');
 const locked=!!c.activeContractId;
 const allocation=node('details','campaign-uxr-refill-breakdown');allocation.dataset.campaignDetail='refill-breakdown';
 allocation.append(node('summary','',q.available&&q.changed?'Manage issued supplies':'Allocation & issued readiness'));
 if(locked){
  issue.classList.add('cxr-supply-status');
  issue.append(node('p','campaign-note','Supply issue reopens after deployment.'));
 }else{
  issue.append(node('h3','','Deployment supplies'));
  const status=!q.available?'No eligible team members.':q.changed?
   (p.shortages.length?'Some supplies are short in HQ.':'Supplies are ready to issue.'):
   q.blockedByCarry?'Carry limits prevent more supplies from being issued.':
   p.needs.length||q.partial?'No additional supplies can be issued from current stock.':'No supplies need issuing.';
  issue.append(node('p','campaign-note',status),allocation);
 }
 focusCampaignDetail(allocation,'Issued supplies','sheet',body=>{
  for(const row of p.needs){
   const line=node('div','cxr-supply-need');
   line.append(node('span','',row.label),node('strong','',row.issued+' / '+row.wanted+' available to issue'));
   if(row.short)line.dataset.short='true';body.append(line);
  }
  if(q.partial)body.append(node('p','campaign-note',q.blockedByCarry?'Carry limits and available stock may reduce issue.':'Replenish HQ stock to issue the remaining items.'));
  if(p.shortageCost)body.append(node('p','campaign-note',p.shortageCost+' CR estimated to replenish the shortfall.'));
  if(q.available&&q.changed){
   const apply=button('Issue supplies',h.resupplySquad,'campaign-primary');
   apply.setAttribute('aria-label','Refill squad using '+q.cost.ammo+' HQ rounds, '+q.cost.medical+' medical packs, '+q.cost.wedges+' door wedges');
   body.append(apply);
  }
  for(const line of q.lines){
   const row=node('section','cxr-supply-allocation');row.append(node('h3','',line.name));
   const facts=[['Primary rounds',line.roundsIssued,line.roundsWanted],['Secondary rounds',line.secondary?.issued??0,line.secondary?.wanted??0],['Medical packs',line.medicalIssued,line.medicalWanted],['Wedges',line.wedgesIssued,line.wedgesWanted],...Object.entries(line.utilities??{}).map(([id,x])=>[id,x.issued,x.wanted])] as [string,number,number][];
   for(const [label,issued,wanted] of facts)if(wanted)row.append(node('p','campaign-note',label+' · '+issued+' / '+wanted));
   if(!facts.some(x=>x[2]))row.append(node('p','campaign-note','No refill needed'));
   if(line.blockedByCarry)row.append(node('p','campaign-note','Carry limit reached'));body.append(row);
  }
  body.append(node('p','campaign-note','Issue uses existing HQ stock. Carry-limited items stay in HQ.'));
  const members=c.squadIds.flatMap(id=>{const o=c.operators.find(o=>o.id===id&&o.status!=='lost'&&o.status!=='retired');return o?[o]:[];});
  body.append(createEquipmentReadinessPanel(members,{light:'unknown'},c.supplies.flash,h.carryMode));
 });
 root.append(issue);
 const stock=node('div','cxr-supply-stock');
 const offers:Record<SupplyOfferKey,(()=>void)|undefined>={ammo:h.buyAmmo,medical:h.buyMedical,flash:h.buyFlash,wedges:h.buyWedges,smoke:h.buySmoke,frag:h.buyFrag,'door-charge':h.buyCharge,'chem-light':h.buyMarker};
 for(const row of p.rows){
  const detail=node('details','cxr-supply-stock-route');detail.dataset.campaignDetail='supply:'+row.key;
  const summary=node('summary','cxr-stock-line');
  const image=node('span','campaign-supply-asset');image.dataset.campaignAsset=row.asset;image.setAttribute('aria-hidden','true');
  image.append(campaignNavIcon(row.key==='ammo'?'ammo':row.key==='medical'?'medical':'logistics'));
  const copy=node('span','cxr-supply-stock-copy');copy.append(node('strong','',row.label));
  const flags=[row.reserved?row.reserved+' requested':'',row.short?row.short+' short':''].filter(Boolean);
  if(flags.length)copy.append(node('small','',flags.join(' · ')));
  summary.setAttribute('aria-label','Select '+row.label.toUpperCase()+' · '+row.count+' in HQ stock');
  const quantity=node('strong','cxr-supply-count',String(row.count));
  const arrow=node('span','cxr-supply-arrow','›');arrow.setAttribute('aria-hidden','true');
  summary.append(image,copy,quantity,arrow);detail.append(summary);
  if(row.short)detail.dataset.short='true';
  focusCampaignDetail(detail,row.label,'sheet',body=>{
   const quote=row.quote,price=quote.cost?quote.cost+' CR':'NO CHARGE';
   body.append(node('h3','',row.count+' in reserve'),node('p','campaign-note',row.reserved?row.reserved+' requested by assigned team; final issue uses available stock at deployment.':row.wanted?row.wanted+' required by assigned team · '+row.issued+' available to issue':'No current refill requirement'));
   const buy=button('Buy '+quote.name+' · '+price,async()=>{
    if(!quote.ok||!offers[row.key]||!body.isConnected)return;
    if(quote.cost&&!await confirmFieldworkAction({title:'Replenish '+row.label+'?',message:price+' · Adds '+quote.quantity+' to HQ reserves. No equipment is issued.',confirmLabel:'PURCHASE'}))return;
    if(body.isConnected)offers[row.key]?.();
   },'campaign-primary');
   buy.disabled=!offers[row.key]||!quote.ok;buy.setAttribute('aria-label','Buy '+quote.name+' for '+price);
   body.append(buy);if(!quote.ok)body.append(node('p','campaign-note',quote.reason??'Unavailable'));
   body.append(node('p','campaign-note','Purchasing adds to HQ reserves; issue to the team separately.'));
  });
  stock.append(detail);
 }
 reserve.append(stock);root.append(reserve);
 if(c.logistics){
  const workshop=quoteCampaignWorkshop(c),maintenance=node('section','cxr-supply-maintenance');
  maintenance.append(node('h3','','Maintenance'));
  if(workshop.lines.length){
   maintenance.append(node('p','campaign-note',workshop.total+' CR needed'+(workshop.total!==workshop.payable?' · '+workshop.payable+' CR affordable':'')));
   if(!locked&&workshop.payable&&h.serviceSquad)maintenance.append(button('Service squad · '+workshop.payable+' CR',()=>h.serviceSquad?.(),'campaign-primary'));
   else if(locked)maintenance.append(node('p','campaign-note','Service reopens after deployment.'));
  }else{
   const serviceable=node('p','cxr-supply-serviceable');
   const tick=node('span','','✓');tick.setAttribute('aria-hidden','true');serviceable.append(tick,node('span','','All gear serviceable'));
   maintenance.append(serviceable);
  }
  root.append(maintenance);
  const requests=node('details','campaign-uxr-procurement cxr-supply-requests');requests.append(node('summary','','Requisitions'+(c.logistics.pending.length?' · '+c.logistics.pending.length+' incoming':'')));
  for(const o of c.logistics.pending){
   const line=node('div','campaign-note');line.append(node('strong','',(o.kind==='weapon'?familyPreset(o.item)?.name:gearName(o.item))??o.item),node('p','',o.quantity+' requested · '+(o.due<=c.day?'Awaiting stock capacity':'Arrives day '+o.due)));
   const cancel=button('Cancel · refund '+o.quantity*o.unitPrice+' CR',()=>h.cancelRequisition?.(o.id));cancel.disabled=!!c.activeContractId||!h.cancelRequisition;line.append(cancel);requests.append(line);
  }
  const options=[...catalogWeaponOfferings(c).map(w=>({kind:'weapon' as const,id:w.presetId,name:w.name})),...gearOfferings(c).map(g=>({kind:'gear' as const,id:g.id,name:g.name}))];
  const available=options.flatMap(o=>{const q=quoteRequisition(c,o.kind,o.id);return q.ok?[{...o,q}]:[];});
  if(!locked&&h.requestRequisition&&available.length){
   const selector=document.createElement('select');selector.setAttribute('aria-label','Select requisition item');
   for(const [i,o] of available.entries()){const option=document.createElement('option');option.value=String(i);option.textContent=o.name+' · '+o.q.cost+' CR · day '+o.q.due;selector.append(option);}
   const request=button('Request selected equipment',async()=>{
    const o=available[Number(selector.value)];if(!o)return;
    if(!await confirmFieldworkAction({title:'Place requisition?',message:o.name+' · '+o.q.cost+' CR paid now · due day '+o.q.due,confirmLabel:'REQUEST'}))return;
    h.requestRequisition?.(o.kind,o.id);
   });request.disabled=!h.requestRequisition;requests.append(selector,request);
  }
  if(requests.childElementCount>1)root.append(requests);
 }
 if(isOperationsCareer(c)&&!c.equipmentEconomy&&h.enableGearEconomy){
  const setup=node('section','campaign-section');
  setup.append(node('h3','','Equipment ownership'),node('p','campaign-note','Existing issue is retained. Returned equipment can be reissued without charge.'));
  const enable=button('Enable equipment economy',h.enableGearEconomy);
  enable.disabled=!!c.activeContractId;setup.append(enable);root.append(setup);
 }
 const armory=node('details','campaign-uxr-procurement cxr-supply-armory');armory.dataset.campaignDetail='weapon-procurement';
 armory.append(node('summary','','Armory & equipment inventory'));
 focusCampaignDetail(armory,'ARMORY & PROCUREMENT','page',body=>{
  const receipt=c.logistics?.receipts.at(-1);
  if(receipt)body.append(node('p','campaign-note','Last requisition · '+receipt.event+' · '+receipt.item+' × '+receipt.quantity+' · Day '+receipt.day));
  body.append(createCampaignVisualCatalog(projectArmory(c,{buyWeapon:h.buyCatalogWeapon,buyGear:h.buyGearStock}),{state:a.state,funds:c.funds+' CR available',paint:a.paint}));
 });
 armory.addEventListener('toggle',()=>{if(armory.open)a.paint();});root.append(armory);if(locked)root.append(allocation);
 return root;
}
