/** The headset item is independent of color and mounting hardware. */
import {readHelmetField,resolveHelmetField} from './operator-helmet-field-policy.ts';

export const HEADSET_IDS=['radio-hook','passive-defenders','active-comms'] as const;
export type HeadsetId=typeof HEADSET_IDS[number];
export const HEADSET_NAMES:Record<HeadsetId,string>={
 'radio-hook':'Radio Earpiece','passive-defenders':'Passive Ear Defenders','active-comms':'Active Comms'
};
export const HEADSET_COLORS={
 black:{label:'Black',hex:0x323739},orange:{label:'Safety Orange',hex:0xdf792f},
 olive:{label:'Olive',hex:0x686d47},coyote:{label:'Coyote',hex:0x947951}
} as const;
export type HeadsetColor=keyof typeof HEADSET_COLORS;
export type HeadsetMount='headband'|'rail';
export const headsetColors=(id:string):readonly HeadsetColor[]=>id==='active-comms'?['black','olive','coyote']:
 id==='passive-defenders'?['black','orange']:['black'];
export function headsetRailShell(id:string):id is 'mich-2001'|'mich-2002'{
 return id==='mich-2001'||id==='mich-2002';
}
export function headsetRailAvailable(shell:string,field:unknown):boolean{
 return headsetRailShell(shell)&&resolveHelmetField(shell,readHelmetField(field)).rails;
}
export function headsetFitReason(id:string,head:string,face:string,mode?:string):string|undefined{
 if(id==='comms-none')return;
 if(face==='gas-gp5'||face==='shemagh'&&mode==='head-wrap'&&head==='bare')
  return 'Ears are covered by this facewear';
 if(id==='radio-hook')return;
 if(['gas-mask','gas-m17','gas-m40','gas-m50'].includes(face))
  return 'Earcups conflict with this mask';
 if(['ach','pasgt','m1-steel','soviet-steel','ddr-m56','police-helmet','bump-helmet'].includes(head))
  return 'Helmet does not leave room for the earcups';
}
