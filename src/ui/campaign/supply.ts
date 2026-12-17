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
import {focusCampaignDetail} from './focused-detail.ts';
import {createCampaignVisualCatalog,type CatalogViewState} from './visual-catalog.ts';
import {projectSupply,projectArmory} from './supply-summary.ts';
import {createEquipmentReadinessPanel} from '../equipment-readiness-panel.ts';

export function createCareerSupply(c:CampaignState,h:CampaignHandlers,a:{state:CatalogViewState;paint:()=>void}){
 const p=projectSupply(c,h.carryMode),q=p.refill,root=node('section','campaign-section cxr-supply');
 const reserve=node('section','cxr-supply-reserve');
 const heading=node('div','cxr-supply-heading');heading.append(node('h2','','HQ reserves'));reserve.append(heading);
 const issue=node('section','cxr-supply-issue');
 issue.append(node('h3','','Deployment supplies'));
 if(!p.needs.length&&!q.changed)issue.append(node('p','campaign-note',q.available?'Assigned team supplied':'No issue available · '+(q.reason??'Unavailable')));
 else{
  for(const row of p.needs){
   const line=node('div','cxr-supply-need');
   line.append(node('span','',row.label),node('strong','',row.issued+' / '+row.wanted+' available to issue'));
   if(row.short)line.dataset.short='true';issue.append(line);
  }
  if(q.partial)issue.append(node('p','campaign-note',q.blockedByCarry?'Partial issue · carry limits and available stock apply.':'Partial issue · replenish HQ stock to restore the team.'));
  if(p.shortageCost)issue.append(node('p','campaign-note',p.shortageCost+' CR estimated purchase cost for reserve shortfall.'));
  const apply=button('Issue supplies',h.resupplySquad,'campaign-primary');apply.disabled=!q.available||!q.changed;
  apply.setAttribute('aria-label','Refill squad using '+q.cost.ammo+' HQ rounds, '+q.cost.medical+' medical packs, '+q.cost.wedges+' door wedges');issue.append(apply);
 }
 const allocation=node('details','campaign-uxr-refill-breakdown');allocation.dataset.campaignDetail='refill-breakdown';allocation.append(node('summary','','Allocation & issued readiness'));
 focusCampaignDetail(allocation,'Operator allocation','sheet',body=>{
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
 issue.append(allocation);root.append(issue);
 const stock=node('div','cxr-supply-stock');
 const offers:Record<SupplyOfferKey,(()=>void)|undefined>={ammo:h.buyAmmo,medical:h.buyMedical,flash:h.buyFlash,wedges:h.buyWedges,smoke:h.buySmoke,frag:h.buyFrag,'door-charge':h.buyCharge,'chem-light':h.buyMarker};
 for(const row of p.rows){
  const detail=node('details','cxr-supply-stock-route');detail.dataset.campaignDetail='supply:'+row.key;
  const summary=node('summary','campaign-uxr-stock-button');
  const image=node('span','campaign-supply-asset',row.key==='ammo'?'▥':'');image.dataset.campaignAsset=row.asset;image.setAttribute('aria-hidden','true');
  const copy=node('span','cxr-supply-stock-copy');copy.append(node('strong','',row.label),node('small','',row.count+' in HQ'+(row.reserved?' · '+row.reserved+' requested':'')+(row.short?' · '+row.short+' short':'')));
  summary.setAttribute('aria-label','Select '+row.label.toUpperCase()+' · '+row.count+' in HQ stock');
  summary.append(image,copy,node('span','','›'));detail.append(summary);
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
  const workshop=quoteCampaignWorkshop(c),maintenance=node('section','campaign-section');
  maintenance.append(node('h3','','Maintenance'),node('p','campaign-note',workshop.lines.length?workshop.total+' CR required · '+workshop.payable+' CR affordable now':'Assigned equipment serviceable'));
  const service=button('Service assigned squad · '+workshop.payable+' CR',()=>h.serviceSquad?.(),'campaign-primary');service.disabled=!h.serviceSquad||!workshop.payable||!!c.activeContractId;maintenance.append(service);root.append(maintenance);
  const requests=node('details','campaign-uxr-procurement');requests.append(node('summary','','Incoming & optional requisitions · '+c.logistics.pending.length));
  for(const o of c.logistics.pending){
   const line=node('div','campaign-note');line.append(node('strong','',(o.kind==='weapon'?familyPreset(o.item)?.name:gearName(o.item))??o.item),node('p','',o.quantity+' requested · '+(o.due<=c.day?'Awaiting stock capacity':'Arrives day '+o.due)));
   const cancel=button('Cancel · refund '+o.quantity*o.unitPrice+' CR',()=>h.cancelRequisition?.(o.id));cancel.disabled=!!c.activeContractId||!h.cancelRequisition;line.append(cancel);requests.append(line);
  }
  requests.append(node('p','campaign-note','Optional advance requisitions use the same armory. Immediate purchases remain available during this initial logistics rollout.'));
  const options=[...catalogWeaponOfferings(c).map(w=>({kind:'weapon' as const,id:w.presetId,name:w.name})),...gearOfferings(c).map(g=>({kind:'gear' as const,id:g.id,name:g.name}))];
  const available=options.flatMap(o=>{const q=quoteRequisition(c,o.kind,o.id);return q.ok?[{...o,q}]:[];});
  if(available.length){
   const selector=document.createElement('select');selector.setAttribute('aria-label','Select requisition item');
   for(const [i,o] of available.entries()){const option=document.createElement('option');option.value=String(i);option.textContent=o.name+' · '+o.q.cost+' CR · day '+o.q.due;selector.append(option);}
   const request=button('Request selected equipment',async()=>{
    const o=available[Number(selector.value)];if(!o)return;
    if(!await confirmFieldworkAction({title:'Place requisition?',message:o.name+' · '+o.q.cost+' CR paid now · due day '+o.q.due,confirmLabel:'REQUEST'}))return;
    h.requestRequisition?.(o.kind,o.id);
   });request.disabled=!h.requestRequisition;requests.append(selector,request);
  }else requests.append(node('p','campaign-note','No eligible advance requests at present.'));
  if(c.logistics.receipts.length){const last=c.logistics.receipts.at(-1)!;requests.append(node('p','campaign-note','Last request '+last.event+' · '+last.item+' × '+last.quantity+' · day '+last.day));}
  root.append(requests);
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
  body.append(createCampaignVisualCatalog(projectArmory(c,{buyWeapon:h.buyCatalogWeapon,buyGear:h.buyGearStock}),{state:a.state,funds:c.funds+' CR available',paint:a.paint}));
 });
 armory.addEventListener('toggle',()=>{if(armory.open)a.paint();});root.append(armory);
 return root;
}
