/** One coherent input snapshot for a synchronous presentation pass.
 * Outside a pass, reads are fresh (e.g. pointer picking or direct preview).
 * Never cache across ticks, session swaps, replay seeks, or exceptions.
 */
export function createPresentationFrameScope<T>(capture:()=>T){
 let active:{value:T}|undefined;
 function read():T{return active?active.value:capture();}
 function run<R>(draw:()=>R):R{
  const previous=active;
  active={value:capture()};
  try{return draw();}finally{active=previous;}
 }
 return {read,run};
}
