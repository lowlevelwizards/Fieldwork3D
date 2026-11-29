/** Exact snapshot cache: no approximate cross-kit or cross-operator reuse. */
export function studioThumbnailKey(visualKey:string|null,target:unknown):string{
 return JSON.stringify([visualKey,target]);
}
export function readStudioThumbnail(cache:Map<string,string>,key:string):string|undefined{
 const hit=cache.get(key);
 if(hit!==undefined){cache.delete(key);cache.set(key,hit);}
 return hit;
}
export function rememberStudioThumbnail(cache:Map<string,string>,key:string,data:string,limit:number):void{
 if(limit<1)return;
 cache.delete(key);cache.set(key,data);
 while(cache.size>limit){const first=cache.keys().next().value;if(first===undefined)break;cache.delete(first);}
}
