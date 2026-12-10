import {uiNode as node,uiButton as button} from '../dom-elements.ts';
export function metricGrid(facts:readonly (readonly [string,string|number])[],className='cxr-career-metrics'){
 const grid=node('div',className);
 for(const [label,value] of facts){const cell=node('div');cell.append(node('strong','',String(value)),node('small','',label));grid.append(cell);}
 return grid;
}
export function pageSlice<T>(items:readonly T[],requested:number,size:number){
 const limit=Math.max(1,Math.floor(size)||1),pages=Math.max(1,Math.ceil(items.length/limit));
 const page=Math.max(0,Math.min(pages-1,Number.isFinite(requested)?Math.floor(requested):0));
 return {page,pages,items:items.slice(page*limit,(page+1)*limit)};
}
export function renderPager(host:HTMLElement,page:number,pages:number,change:(page:number)=>void){
 host.replaceChildren();host.hidden=pages<=1;if(pages<=1)return;
 const prev=button('Previous',()=>change(page-1));prev.disabled=page===0;
 const next=button('Next',()=>change(page+1));next.disabled=page===pages-1;
 host.append(prev,node('span','',page+1+' / '+pages),next);
}
/** Append only the next batch; never build hidden archived rows. */
export function appendBatches<T>(body:HTMLElement,items:readonly T[],render:(item:T)=>HTMLElement,size=8,after?:()=>void){
 let count=0;const limit=Math.max(1,Math.floor(size)||1);
 const more=button('Show more',()=>draw());
 function draw(){
  more.remove();const stop=Math.min(items.length,count+limit);
  for(;count<stop;count++)body.append(render(items[count]!));
  if(count<items.length){more.textContent='Show more · '+(items.length-count)+' remaining';body.append(more);}
  after?.();
 }
 draw();
}
