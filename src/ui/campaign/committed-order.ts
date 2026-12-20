import type {CampaignState,Contract} from '../../campaign-state.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';
import {uiNode as node,uiButton as button} from '../dom-elements.ts';

export function committedCampaignOrder(c:CampaignState){
 return c.contracts.find(order=>order.id===c.activeContractId&&order.status==='accepted');
}

/** The same decision and callback are presented in HQ and Orders. */
export function createCommittedOrder(c:CampaignState,order:Contract,resume:()=>void){
 const panel=node('section','cxr-hq-decision cxr-case-committed');
 panel.setAttribute('aria-label','In-progress deployment');
 panel.append(node('div','cxr-hq-kicker','In progress'),
  node('h2','cxr-hq-title',campaignIncidentView(c,order).title),
  node('p','cxr-hq-description',order.region),
  button('Resume planning',resume,'campaign-primary campaign-overview-primary-action'));
 return panel;
}
