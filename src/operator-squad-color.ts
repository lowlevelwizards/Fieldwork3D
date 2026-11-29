/** Identification colors are independent from garment dye and equipment. */
export const SQUAD_IDENTIFICATION_COLORS=['#88B4C8','#B7B57D','#C18F82','#88B89D','#B69CC9','#DEB37D'] as const;
export function readSquadColor(value:unknown):string|undefined{return typeof value==='string'&&SQUAD_IDENTIFICATION_COLORS.some(c=>c===value)?value:undefined;}
export function defaultSquadColor(index:number):string{return SQUAD_IDENTIFICATION_COLORS[Math.max(0,index)%SQUAD_IDENTIFICATION_COLORS.length];}
