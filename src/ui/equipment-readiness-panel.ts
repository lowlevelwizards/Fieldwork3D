import {equipmentReadiness,type ReadinessMember,type ReadinessBrief} from '../equipment-readiness.ts';
import {uiNode as node} from './dom-elements.ts';
export function createEquipmentReadinessPanel(members:readonly ReadinessMember[],brief?:ReadinessBrief,flashStock?:number){
 const q=equipmentReadiness(members,brief,flashStock);
 const root=node('section','campaign-quick-kit');
 root.setAttribute('aria-label','Squad equipment readiness');root.dataset.utilityReadiness='true';
 root.append(node('h3','','EQUIPMENT READINESS'));
 root.append(node('p','campaign-note',q.illumination+' / '+q.count+' with illumination · '+q.medical+' / '+q.count+' with medical supplies'));
 root.append(node('p','campaign-note',q.rows.filter(m=>m.shield).length+' serviceable shields · '+q.flashRequested+' flash items requested'));
 for(const message of q.notes)root.append(node('small','campaign-note',message));
 return root;
}
