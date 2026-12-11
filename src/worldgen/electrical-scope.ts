/** EIC: one stable distribution identity derived from existing architecture. */
import type {Room,Site} from '../breach-site.ts';
export type ScopedPowerCircuit=`zone:${string}`;
export function electricalScope(room:Room):string{
 return room.unitId?'unit:'+room.unitId:room.structureId?'structure:'+room.structureId:'main';
}
export function scopedLightingCircuit(room:Room):ScopedPowerCircuit{
 return `zone:${electricalScope(room)}`;
}
export function scopeDisplay(site:Site,scope:string):string{
 if(scope==='main')return 'Building';
 if(scope.startsWith('unit:')){
  const id=scope.slice(5),index=site.units?.findIndex(u=>u.id===id)??-1;
  return (site.archetype==='motel'?'Guest unit':'Apartment')+(index>=0?' '+(index+1):'');
 }
 return 'Annex';
}
