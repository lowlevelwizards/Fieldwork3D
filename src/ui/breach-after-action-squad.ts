/** V4 Stage 2: mission-first squad ranking and contextual inspection.
 * The record is evidence-derived; never feed presentation points to gameplay.
 * Actual shared 3D operator models are a separate Stage 3 presentation owner.
 */
import type {AfterActionReport,OperatorAfterAction,ContributionEvidence}
 from '../breach-after-action-report.ts';
import type {ReplayManifest} from '../breach-replay-manifest.ts';
import {SQUAD_IDENTIFICATION_COLORS} from '../campaign-state.ts';
import type {AfterActionInventoryCloseout}
 from '../breach-after-action-inventory.ts';
import {renderAfterActionCarrySummary,renderAfterActionTeamReadiness}
 from './breach-after-action-inventory.ts';

const el=(tag:string,cls='',label?:string)=>{
 const e=document.createElement(tag);
 if(cls)e.className=cls;
 if(label!==undefined)e.textContent=label;
 return e;
};
function action(label:string,onClick:()=>void,cls:string){
 const button=document.createElement('button');button.type='button';
 button.className=cls;button.textContent=label;
 button.addEventListener('click',onClick);return button;
}
const categories=['combat','recon','support','objective'] as const;
const categoryName={
 combat:'COMBAT',recon:'RECON',support:'SUPPORT',objective:'OBJECTIVE'
};
const statusName=(status:OperatorAfterAction['status'])=>({
 active:'ACTIVE',wounded:'WOUNDED',heavy:'HEAVILY WOUNDED',
 incapacitated:'INCAPACITATED',unknown:'STATUS NOT RECORDED'
})[status];
const recordedCondition=(op:OperatorAfterAction)=>op.portraitCondition==='deceased'?'DECEASED':
 op.portraitCondition==='stabilized'?'STABILIZED · '+statusName(op.status):statusName(op.status);
function distinction(op:OperatorAfterAction):string|null{
 if(op.incapacitations>0&&op.shots>=5&&op.hits===op.shots)
   return 'MARKSMAN · ALL RECORDED SHOTS HIT';
 if((op.doorsForced??0)>0)return 'ENTRY SPECIALIST';
 if((op.windowsTraversed??0)>0)return 'WINDOW ENTRY';
 if(op.categories.objective>0)return 'OBJECTIVE CONTRIBUTOR';
 if(op.contactReports>0)return 'CONTACT REPORTER';
 if(op.rank===1&&op.contribution>0)return 'TOP CONTRIBUTOR';
 return null;
}
function categoryTile(label:string,points:number){
 const tile=el('div','fw-v4-category-tile');
 tile.append(el('span','',label),el('strong','',String(points)+' pts'));
 return tile;
}
function breakdown(points:{combat:number;recon:number;support:number;objective:number}){
 const grid=el('div','fw-v4-category-grid');
 grid.setAttribute('aria-label','Weighted contribution category totals');
 for(const category of categories)
   grid.append(categoryTile(categoryName[category],points[category]));
 return grid;
}
function methodology():HTMLElement{
 const wrapper=el('details','fw-v5-methodology');
 wrapper.append(el('summary','','HOW CONTRIBUTIONS ARE CALCULATED'),
   pointExplanation());
 return wrapper;
}
function contributionBar(points:OperatorAfterAction['categories']):HTMLElement{
 const bar=el('div','fw-v5-contribution-bar');
 bar.setAttribute('role','img');
 bar.setAttribute('aria-label',categories.map(c=>
   categoryName[c]+' '+points[c]+' points').join(', '));
 for(const category of categories){
   if(points[category]<=0)continue;
   const segment=el('span','fw-v5-contribution-segment');
   segment.setAttribute('data-category',category);
   segment.setAttribute('style','flex-grow:'+points[category]);
   bar.append(segment);
 }
 if(!categories.some(c=>points[c]>0))
   bar.append(el('span','fw-v5-contribution-empty'));
 return bar;
}
const evidenceTime=(seconds:number)=>Math.floor(seconds/60)+':'+
 String(Math.floor(seconds%60)).padStart(2,'0');
function squadCondition(ops:readonly OperatorAfterAction[]):string{
 const heavy=ops.filter(op=>op.status==='heavy').length;
 const wounded=ops.filter(op=>op.status==='wounded').length;
 const down=ops.filter(op=>op.status==='incapacitated').length;
 const unknown=ops.filter(op=>op.status==='unknown').length;
 const parts:string[]=[];
 if(heavy)parts.push(heavy+' HEAVILY WOUNDED');
 if(wounded)parts.push(wounded+' WOUNDED');
 if(down)parts.push(down+' INCAPACITATED');
 if(unknown)parts.push(unknown+' STATUS UNKNOWN');
 if(!parts.length)parts.push('NO RECORDED OPERATOR INJURIES');
 return 'SQUAD CONDITION · '+parts.join(' · ');
}
function evidenceList(evidence:readonly ContributionEvidence[]|undefined,
 inspect?:((key:string)=>void),limit=3):HTMLElement|null{
 if(!evidence?.length)return null;
 const top=evidence.slice().sort((a,b)=>b.points-a.points||a.at-b.at)
   .slice(0,limit);
 const group=el('section','fw-v5-recorded-actions');
 group.append(el('h3','','RECORDED ACTIONS'));
 for(const entry of top){
   const label=entry.label.replaceAll(' / ',' · ');
   const meta=evidenceTime(entry.at)+' · +'+entry.points+' PTS';
   if(inspect){
     const item=action('',()=>inspect(entry.sourceKey),'fw-v5-recorded-action');
     item.append(el('span','fw-v6-record-description',label),
       el('small','fw-v6-record-meta',meta));
     item.setAttribute('aria-label','Inspect '+label+' at '+meta);
     group.append(item);
   }else{
     const item=el('p','fw-v5-recorded-action-text');
     item.append(el('span','fw-v6-record-description',label),
       el('small','fw-v6-record-meta',meta));
     group.append(item);
   }
 }
 return group;
}
function pointExplanation():HTMLElement{
 return el('p','fw-v4-scoring-note',
   'Contribution is a weighted summary of recorded actions, not the mission grade or Campaign XP. '+
   'Combat: incapacitations 12 pts, damaging hits 2 pts, confirmed armor stops 1 pt. '+
   'Recon: distinct sightings and intelligence reports 2 pts. '+
   'Support: doors opened 2 pts, forced 4 pts, '+
   'window entries 3 pts. Objective: secured actions 8 pts.');
}
function scoreRank(op:OperatorAfterAction,operators:OperatorAfterAction[]){
 const tied=operators.filter(member=>member.rank===op.rank).length>1;
 return (tied?'TIED #':'#')+op.rank;
}
function rankRow(op:OperatorAfterAction,operators:OperatorAfterAction[],
 selectedId:string|null,open:(id:string)=>void,
 color:string){
 const row=action('',()=>open(op.id),'fw-v3-roster-card fw-v4-rank-row');
 row.setAttribute('aria-pressed',String(op.id===selectedId));
 row.setAttribute('data-after-operator-id',op.id);
 row.setAttribute('data-after-condition',op.status);
 row.setAttribute('aria-label','Open '+op.name+' operator record, '+
   scoreRank(op,operators)+' in recorded contribution, '+
   op.contribution+' points, '+recordedCondition(op));
 const rank=el('span','fw-v4-rank-number',scoreRank(op,operators));
 const name=el('span','fw-v4-rank-identity');
 name.append(el('strong','',op.name),
   el('small','',recordedCondition(op)));
 const points=el('span','fw-v4-rank-points');
 points.append(el('strong','',String(op.contribution)),
   el('small','','PTS'));
 row.append(rank,name,points);
 const card=el('div','fw-v7-operator-card');
 card.setAttribute('data-after-card-id',op.id);
 // Colors are a fixed UI palette, independent of wardrobe or armor.
 const safeColor=SQUAD_IDENTIFICATION_COLORS.find(c=>c===color)??
   SQUAD_IDENTIFICATION_COLORS[0];
 card.setAttribute('style','--fw-after-operator-color:'+safeColor);
 const dot=action('',()=>open(op.id),'fw-v7-operator-dot');
 dot.setAttribute('aria-label','Open '+op.name+' operator record');
 dot.setAttribute('title',op.name+' identification color');
 card.append(row,dot);
 return card;
}
function initialOverview(report:AfterActionReport,
 inventory?:AfterActionInventoryCloseout){
 const root=el('div','fw-v4-team-overview');
 const total=report.operators.reduce((sum,op)=>sum+op.contribution,0);
 const heading=el('div','fw-v4-overview-heading');
 heading.append(el('span','fw-after-caption','RECORDED TEAM CONTRIBUTIONS'),
   el('strong','',total+' pts'));
 root.append(heading);
 const totals={combat:0,recon:0,support:0,objective:0};
 for(const op of report.operators)
   for(const category of categories)
     totals[category]+=op.categories[category];
 root.append(contributionBar(totals),breakdown(totals));
 root.append(el('p','fw-v4-select-note',
   'Tap a name, character, or color dot to open the full recorded profile.'));
 root.append(methodology());
 if(inventory)root.append(renderAfterActionTeamReadiness(inventory));
 return root;
}
function selectedOverview(op:OperatorAfterAction,
 operators:OperatorAfterAction[],choose:(id:string|null)=>void,
 more:(id:string)=>void,inspect?:((key:string)=>void),
 inventory?:AfterActionInventoryCloseout){
 const root=el('div','fw-v4-selected-overview');
 const top=el('div','fw-v4-selected-top');
 const name=el('div','fw-v3-squad-name');
 name.append(el('small','',scoreRank(op,operators)+' OF '+operators.length+
   ' · RECORDED CONTRIBUTION'),
   el('h2','',op.name),
   el('span','',recordedCondition(op)));
 const points=el('div','fw-v4-selected-total');
 points.append(el('strong','',String(op.contribution)),
   el('small','','TOTAL PTS'));
 top.append(name,points);
 root.append(top,contributionBar(op.categories),breakdown(op.categories));
 const linked=evidenceList(op.contributions,inspect);
 if(linked)root.append(linked);
 const counts=el('div','fw-v4-selected-counts');
 counts.append(
   el('span','',op.shots?op.hits+' / '+op.shots+' HITS / SHOTS':'NO SHOTS RECORDED'),
   el('span','',op.incapacitations+' INCAPACITATIONS'),
   el('span','',op.contactReports+' CONTACT REPORTS')
 );
 root.append(counts);
 const carried=inventory?.operators.find(item=>item.id===op.id);
 if(carried)root.append(renderAfterActionCarrySummary(carried));
 const earned=distinction(op);
 if(earned)root.append(el('div','fw-v3-distinction','✦ '+earned));
 const actions=el('div','fw-v4-selected-actions');
 actions.append(
   action('FULL OPERATOR RECORD',()=>more(op.id),'fw-v3-details-link'),
   action('ALL OPERATORS',()=>choose(null),'fw-v4-overview-back')
 );
 root.append(actions);
 if(!op.shots&&!op.contactReports&&!op.contribution)
   root.append(el('p','fw-after-muted',
     'NO ATTRIBUTABLE RECORDED CONTRIBUTIONS · NOT A MEASURE OF PERFORMANCE'));
 return root;
}
export function renderSquadView(report:AfterActionReport,
 _manifest:ReplayManifest|null,selectedId:string|null,
 choose:(id:string|null)=>void,more:(id:string)=>void,
 inspect?:((key:string)=>void),
 inventory?:AfterActionInventoryCloseout,
 colors?:ReadonlyMap<string,string>):HTMLElement{
 const section=el('section','fw-v3-squad fw-v4-squad');
 const operators=report.operators;
 section.setAttribute('data-squad-count',String(operators.length));
 section.setAttribute('style','--fw-debrief-squad-count:'+Math.max(1,operators.length));
 if(operators.length>4)section.classList.add('fw-v7-large-squad');
 if(!operators.length){
   section.append(el('p','fw-after-empty','NO RECORDED SQUAD AVAILABLE'));
   return section;
 }
 const intro=el('header','fw-v4-squad-heading');
 intro.append(el('h2','','SQUAD CONTRIBUTION'),
   el('p','','Recorded contributions · '+operators.length+' operators'));
 const condition=el('p','fw-v6-squad-condition',squadCondition(operators));
 condition.setAttribute('aria-label','Recorded squad condition');
 section.append(intro,condition);
 const content=el('div','fw-v4-squad-content');
 const roster=el('nav','fw-v3-roster fw-v4-rank-list');
 roster.setAttribute('aria-label','Open operator records in contribution order');
 roster.setAttribute('style','--fw-v7-roster-count:'+operators.length);
 const selected=operators.find(op=>op.id===selectedId)??null;
 if(selected)section.classList.add('fw-v4-has-selection');
 const deployed=(_manifest?.actors??[]).filter(actor=>actor.side==='blue');
 for(const [index,op] of operators.entries()){
   // Fallback identity follows deployed squad order, never the ranking.
   // Otherwise a Quick Play operator changes colors when points change.
   const slot=deployed.findIndex(actor=>actor.id===op.id);
   const paletteIndex=slot>=0?slot:index;
   const color=colors?.get(op.id)??
     SQUAD_IDENTIFICATION_COLORS[paletteIndex%SQUAD_IDENTIFICATION_COLORS.length];
   roster.append(rankRow(op,operators,selected?.id??null,more,color));
 }
 const focus=el('div','fw-v3-squad-focus fw-v4-squad-focus');
 const viewer=el('div',selected?'fw-v4-squad-model':
   'fw-v4-squad-model fw-v7-lineup-model','LOADING RECORDED 3D OPERATORS');
 viewer.setAttribute('data-after-squad-model','');
 viewer.setAttribute('aria-label',selected?
   'Historical 3D model for '+selected.name:
   'Historical 3D squad lineup. Each column is tappable; drag to rotate');
 focus.append(viewer,selected?selectedOverview(selected,operators,choose,more,inspect,inventory):
   initialOverview(report,inventory));
 content.append(roster,focus);section.append(content);
 if(!report.complete)section.append(el('p','fw-after-muted fw-v4-partial',
   'PARTIAL REPLAY · RANKING MAY OMIT UNRECORDED ACTIONS'));
 return section;
}
export function renderSquadDetails(op:OperatorAfterAction,
 inspect?:((key:string)=>void),
 inventory?:AfterActionInventoryCloseout):HTMLElement{
 const root=el('section','fw-v3-operator-details');
 root.append(el('h3','',op.name+' / RECORDED CONTRIBUTIONS'));
 const pairs:[string,string][]=[
  ['CONDITION',recordedCondition(op)],
  ['CONTRIBUTION RANK','#'+String(op.rank)],
  ['TOTAL RECORDED CONTRIBUTION',String(op.contribution)+' pts'],
  ['COMBAT CONTRIBUTION',String(op.categories.combat)+' pts'],
  ['RECON CONTRIBUTION',String(op.categories.recon)+' pts'],
  ['SUPPORT CONTRIBUTION',String(op.categories.support)+' pts'],
  ['OBJECTIVE CONTRIBUTION',String(op.categories.objective)+' pts'],
  ['SHOTS',String(op.shots)],['HITS',String(op.hits)],
  ['DAMAGING HITS',String(op.damagingHits)],
  ['CONFIRMED ARMOR STOPS',String(op.armorStops)],
  ...(op.shieldStops?[['CONFIRMED SHIELD STOPS',String(op.shieldStops)] as [string,string]]:[]),
  ['INCAPACITATIONS',String(op.incapacitations)],
  ['CONTACT REPORTS',String(op.contactReports)],
  ['DOORS OPENED',op.doorsOpened===null?'NOT RECORDED':String(op.doorsOpened)],
  ['DOORS FORCED',op.doorsForced===null?'NOT RECORDED':String(op.doorsForced)],
  ['WINDOW ENTRIES',op.windowsTraversed===null?'NOT RECORDED':String(op.windowsTraversed)]
 ];
 for(const [label,value] of pairs){
  const row=el('div','fw-after-pair');
  row.append(el('span','',label),el('span','',value));root.append(row);
 }
 const earned=distinction(op);
 if(earned)root.append(el('p','fw-v3-distinction','✦ '+earned));
 const fullHistory=evidenceList(op.contributions,inspect,Infinity);
 if(fullHistory)root.append(fullHistory);
 root.append(methodology());
 const carried=inventory?.operators.find(item=>item.id===op.id);
 if(carried)root.append(renderAfterActionCarrySummary(carried,true));
 return root;
}
