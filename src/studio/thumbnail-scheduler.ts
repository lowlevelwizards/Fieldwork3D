/** Only near-visible cards are queued; one outstanding capture per panel.
 * Retiring the panel cancels its frame and observer and rejects late results. */
export function scheduleStudioThumbnails<T>(rail:HTMLElement,jobs:Map<HTMLElement,{frame:HTMLElement;target:T}>,
 render:(target:T)=>Promise<string|null>|null){
 let disposed=false,busy=false,frame:number|null=null;
 const queue:HTMLElement[]=[];
 const schedule=()=>{if(!disposed&&!busy&&frame===null&&queue.length)frame=requestAnimationFrame(()=>{frame=null;void paint();});};
 async function paint(){
  if(disposed||busy||!rail.isConnected)return;
  const card=queue.shift(),job=card&&jobs.get(card);if(!card||!job){schedule();return;}
  busy=true;jobs.delete(card);
  try{
   const url=await render(job.target);
   if(!disposed&&rail.contains(card)&&rail.isConnected){
    job.frame.dataset.thumbnail=url?'rendered':'unavailable';
    if(url){const image=rail.ownerDocument.createElement('img');image.src=url;image.alt='';image.decoding='async';job.frame.replaceChildren(image);}
    else job.frame.textContent='No preview';
   }
  }catch{if(!disposed&&rail.contains(card)){job.frame.dataset.thumbnail='unavailable';job.frame.textContent='No preview';}}
  finally{busy=false;schedule();}
 }
 const enqueue=(card:HTMLElement)=>{if(!disposed&&jobs.has(card)&&!queue.includes(card)){queue.push(card);schedule();}};
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  if(disposed)return;
  for(const entry of entries)if(entry.isIntersecting){enqueue(entry.target as HTMLElement);observer?.unobserve(entry.target);}
 },{root:rail,rootMargin:'48px'});
 for(const card of jobs.keys())if(observer)observer.observe(card);else enqueue(card);
 return ()=>{disposed=true;observer?.disconnect();if(frame!==null)cancelAnimationFrame(frame);frame=null;queue.length=0;jobs.clear();};
}
