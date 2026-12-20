import type {D2FaceSolid} from './operator-head-accessory-catalog.ts';

export type ShemaghColor=D2FaceSolid|'red-white'|'black-red';
export const SHEMAGH_DEFAULT_COLOR='olive';
export const SHEMAGH_PALETTE:Record<ShemaghColor,{label:string;cloth:number;thread:number;boldBorder?:boolean}>={
 olive:{label:'Olive Drab',cloth:0x666b48,thread:0x333721},
 foliage:{label:'Foliage Green',cloth:0x7a8177,thread:0x515b52},
 coyote:{label:'Coyote Brown',cloth:0x9d7e5b,thread:0x543b2a},
 brown:{label:'Field Brown',cloth:0x514031,thread:0xa77c54},
 charcoal:{label:'Charcoal',cloth:0x656969,thread:0x252728},
 black:{label:'Black',cloth:0x232524,thread:0x383a39},
 'off-white':{label:'Natural / Black',cloth:0xd8d0ba,thread:0x262421},
 'red-white':{label:'Red / White',cloth:0xdfd6c0,thread:0x9e3833,boldBorder:true},
 'black-red':{label:'Black / Red',cloth:0x282625,thread:0xa74943},
 // Existing saves still resolve to the original pale cloth and quiet weave.
 'winter-white':{label:'Winter White',cloth:0xcccbbd,thread:0xb9b8ad},
};
export const SHEMAGH_PICKER_COLORS:readonly ShemaghColor[]=[
 'olive','foliage','coyote','brown','charcoal','black','off-white','red-white','black-red',
];
export function isShemaghColor(value:unknown):value is ShemaghColor{
 return typeof value==='string'&&Object.hasOwn(SHEMAGH_PALETTE,value);
}
export function resolvedShemaghColor(color?:ShemaghColor,legacy?:D2FaceSolid):ShemaghColor{
 return color??legacy??SHEMAGH_DEFAULT_COLOR;
}
export function shemaghPickerColors(selected:ShemaghColor):readonly ShemaghColor[]{
 return selected==='winter-white'?[...SHEMAGH_PICKER_COLORS,selected]:SHEMAGH_PICKER_COLORS;
}
