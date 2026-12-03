/** Exact snapshot cache, except standalone pistol geometry is independent of wearer and carry state. */
export function studioThumbnailKey(visualKey:string|null,target:unknown):string{
 if(target&&typeof target==='object'&&'kind' in target&&target.kind==='operator')return JSON.stringify(['operator-snapshot',target]);
 if(target&&typeof target==='object'&&'sidearmReference' in target&&typeof target.sidearmReference==='string')return JSON.stringify(['sidearm-reference',target.sidearmReference]);
 if(target&&typeof target==='object'&&'secondaryPreview' in target){
  const recipe=target.secondaryPreview as {model?:unknown;customization?:unknown}|undefined;
  if(recipe&&typeof recipe.model==='string'&&recipe.customization)return JSON.stringify(['standalone-sidearm',recipe.model,recipe.customization]);
 }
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
