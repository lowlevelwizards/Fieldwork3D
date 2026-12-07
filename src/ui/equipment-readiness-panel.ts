import {equipmentReadiness,type ReadinessMember,type ReadinessBrief} from '../equipment-readiness.ts';
import './equipment-readiness-panel.css';
import {uiNode as node} from './dom-elements.ts';
export function createEquipmentReadinessPanel(members:readonly (ReadinessMember&{callsign?:string})[],brief?:ReadinessBrief,flashStock?:number){
 const q=equipmentReadiness(members,brief,flashStock);
 const root=node('section','fw-equipment-readiness');
 root.setAttribute('aria-label','Squad equipment readiness');root.dataset.utilityReadiness='true';
 root.append(node('h3','','EQUIPMENT READINESS'));
 root.append(node('p','campaign-note',q.illumination+' / '+q.count+' with illumination · '+q.medical+' / '+q.count+' with medical supplies'));
 const shields=q.rows.filter(m=>m.shield).length;
 if(shields||q.flashRequested)root.append(node('p','campaign-note',[shields?shields+' serviceable shields':'',q.flashRequested?q.flashRequested+' flash items requested':''].filter(Boolean).join(' · ')));
 const matrix=node('div','fw-readiness-matrix');
 matrix.setAttribute('role','group');matrix.setAttribute('aria-label','Individual operator equipment readiness');
 for(const [index,row] of q.rows.entries()){
  const line=node('div','fw-readiness-member');line.dataset.operatorId=row.id;
  const name=members[index]?.callsign??row.id;
  line.append(node('strong','fw-readiness-name',name.toUpperCase()));
  const facts:[string,string,boolean][]=[
   ['LIGHT',row.light?'Fitted light':'No fitted light',row.light],
   ['NVG',row.nvg?'Mounted night vision':'No mounted night vision',row.nvg],
   ['MED',row.medical+' medical items',row.medical>0],
   ['KIT',Object.values(row.fields).reduce((sum,n)=>sum+n,0)+' field items',Object.values(row.fields).some(n=>n>0)]
  ];
  for(const [label,description,present] of facts){
   const item=node('span','fw-readiness-fact');item.dataset.capability=label.toLowerCase();item.dataset.present=String(present);
   item.setAttribute('aria-label',description);item.title=description;
   item.append(node('span','fw-readiness-dot',present?'●':'○'),node('span','',label));
   line.append(item);
  }
  matrix.append(line);
 }
 root.append(matrix);
 for(const message of q.notes)root.append(node('small','campaign-note',message));
 return root;
}
