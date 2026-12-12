import {responseIsQueued} from '../../dispatch-response-calendar.ts';
/** CG8: fictional city diagram; no undiscovered graph nodes or tactical geometry. */
import type {CampaignState,Contract} from '../../campaign-state.ts';
import {graphLocation,graphCaseLabel,graphSourceNarrative,graphSituation,VERDIGRIS_STREETS} from '../../dispatch-campaign-graph.ts';
import {campaignIncidentView} from '../../dispatch-incident-view.ts';

const active=(c:CampaignState,k:Contract)=>k.status==='accepted'||(k.status==='available'&&!responseIsQueued(k)&&k.deadline>=c.day);
export function projectVerdigrisMap(c:CampaignState){
 const revealed=c.contracts.flatMap(k=>{
  const location=graphLocation(k);
  if(!location)return [];
  if(responseIsQueued(k))return [];
  const status=k.status==='available'&&k.deadline<c.day?'expired':k.status;
  return [{id:k.id,rootId:k.graph!.rootId,location,status,title:campaignIncidentView(c,k).title,
   property:k.dispatchCase?.archetype??'site',deadline:k.deadline,
   situation:graphSituation(c,k)?.notes??[],
   sources:k.graph!.sources.map(s=>({id:s.contractId,
    description:graphSourceNarrative(k,s,c.history.find(r=>r.contractId===s.contractId))}))}];
 });
 const roots=c.contracts.filter(k=>k.graph?.nodeId==='opening'&&revealed.some(p=>p.id===k.id));
 const groups=roots.map(root=>{
  const points=revealed.filter(p=>p.rootId===root.id);
  const ids=new Set(points.map(p=>p.id));
  return {id:root.id,label:graphCaseLabel(root)??'Investigation',
   active:c.contracts.some(k=>k.graph?.rootId===root.id&&active(c,k)),
   concluded:points.some(p=>p.status==='completed'&&c.contracts.find(k=>k.id===p.id)?.graph?.nodeId==='conclusion'),
   points,edges:points.flatMap(p=>p.sources.filter(s=>ids.has(s.id)).map(s=>({from:s.id,to:p.id})))};
 }).sort((a,b)=>Number(b.active)-Number(a.active)||a.label.localeCompare(b.label)||a.id.localeCompare(b.id));
 return {groups,independent:c.contracts.filter(k=>!k.graph&&active(c,k)).length};
}

function element<K extends keyof HTMLElementTagNameMap>(tag:K,className='',text=''){
 const e=document.createElement(tag);e.className=className;e.textContent=text;return e;
}
function control(label:string,action:()=>void){
 const b=element('button','verdigris-map-control',label);b.type='button';b.onclick=action;return b;
}
function svg<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
 return e;
}
export function renderVerdigrisMap(c:CampaignState,onReview:(k:Contract)=>void,
 selection:{root:string|null;point:string|null},onSelect:(root:string,point:string)=>void){
 const model=projectVerdigrisMap(c);
 if(!model.groups.length)return null;
 const wrapper=element('section','verdigris-map');
 const heading=element('h3','','VERDIGRIS · CASE MAP');
 const note=element('p','campaign-note','Schematic city map · select a revealed property to inspect its case. Lines show recorded links, not travel routes.');
 const nav=element('div','verdigris-map-nav'), map=element('div','verdigris-map-plot');
 const summary=element('div','verdigris-map-summary');
 const legend=element('p','campaign-note verdigris-map-legend','○ Available   ◇ Accepted   ✓ Completed   × Failed / expired · faint dots: other active investigations');
 const groupTitle=element('div','verdigris-map-group-title');
 const groupLabel=element('strong'),groupState=element('small');
 groupTitle.append(groupLabel,groupState);
 let index=model.groups.findIndex(g=>g.id===selection.root);
 if(index<0)index=0;
 let selected=selection.point;
 const prev=control('PREV',()=>{index--;selected=null;draw();});
 const next=control('NEXT',()=>{index++;selected=null;draw();});
 nav.append(prev,groupTitle,next);
 const picker=element('details','verdigris-map-picker');
 picker.append(element('summary','','ALL INVESTIGATIONS · '+model.groups.length));
 const groupButtons=model.groups.map((g,i)=>{
  const b=control(g.label+' · '+(g.active?'ACTIVE':g.concluded?'CONCLUDED':'NO OPEN LEADS'),()=>{
   index=i;selected=null;picker.open=false;draw();
   picker.querySelector('summary')?.focus({preventScroll:true});
  });
  picker.append(b);return b;
 });
 wrapper.append(heading,note,nav,picker,map,legend,summary,
  element('p','campaign-note',model.independent+' independent open or accepted call'+(model.independent===1?'':'s')+' · listed separately below.'));
 function draw(){
  const group=model.groups[index];
  const point=group.points.find(p=>p.id===selected)??group.points.find(p=>p.status==='available'||p.status==='accepted')??group.points[0];
  selected=point.id;
  onSelect(group.id,point.id);
  prev.disabled=index===0;next.disabled=index===model.groups.length-1;
  groupLabel.textContent=group.label;
  groupButtons.forEach((button,i)=>button.setAttribute('aria-current',i===index?'true':'false'));
  groupState.textContent=(index+1)+' / '+model.groups.length+' · '+(group.active?'ACTIVE':group.concluded?'CONCLUDED':'NO OPEN LEADS');
  map.replaceChildren();
  const picture=svg('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'});
  picture.classList.add('verdigris-map-streets');
  for(let i=0;i<8;i++){
   const x=5+(i%2)*47,y=3+Math.floor(i/2)*24;
   picture.append(svg('rect',{x,y,width:40,height:20,rx:1,class:'verdigris-city-block'}));
   for(let j=0;j<3;j++)picture.append(svg('rect',{x:x+3+j*12,y:y+3,width:9,height:12,rx:.5,class:'verdigris-city-building'}));
   const label=svg('text',{x:x+2,y:y+2.4,class:'verdigris-street-label'});
   label.textContent=VERDIGRIS_STREETS[i];picture.append(label);
  }
  for(const other of model.groups.filter(g=>g.id!==group.id&&g.active))
   for(const p of other.points)picture.append(svg('circle',{cx:p.location.x,cy:p.location.y,r:1.35,class:'verdigris-other-case'}));
  for(const edge of group.edges){
   const a=group.points.find(p=>p.id===edge.from)!,b=group.points.find(p=>p.id===edge.to)!;
   picture.append(svg('path',{d:'M '+a.location.x+' '+a.location.y+' L '+b.location.x+' '+b.location.y,
    class:'verdigris-case-edge'}));
  }
  map.append(picture);
  for(const p of group.points){
   const glyph=p.status==='completed'?'✓':p.status==='accepted'?'◇':p.status==='available'?'○':'×';
   const b=control(glyph,()=>{
    selected=p.id;draw();
    map.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll:true});
   });
   b.classList.add('verdigris-map-pin','verdigris-pin-'+p.status);
   b.style.left=p.location.x+'%';b.style.top=p.location.y+'%';
   b.setAttribute('aria-label',p.title+' · '+p.location.label+' · '+p.status);
   b.setAttribute('aria-pressed',String(p.id===selected));
   map.append(b);
  }
  summary.replaceChildren(element('strong','',point.title),
   element('p','campaign-note',point.location.label+' · '+point.property.toUpperCase()),
   element('p','campaign-note',point.status.toUpperCase()+(point.status==='available'?' · DUE DAY '+point.deadline:'')));
  for(const s of point.sources)summary.append(element('p','campaign-note',s.description));
  for(const note of point.situation)summary.append(element('p','campaign-note',note));
  const contract=c.contracts.find(k=>k.id===point.id);
  if(contract&&!c.activeContractId&&point.status==='available'){
   const review=control('REVIEW ASSIGNMENT',()=>onReview(contract));
   review.classList.add('campaign-primary');summary.append(review);
  }
 }
 draw();
 return wrapper;
}
