/** Only explicit, authorized empty identities are treated as removal.
 * Required garments, footwear and weapons are never inferred from a label. */
export function studioOptionalEmpty(slot:string,id:string):boolean{
 const empty:Record<string,readonly string[]>={head:['head-none','look:bare'],armor:['armor-none','look:armor-bare'],rig:['rig-none','look:no-rig'],belt:['belt-none','look:no-belt'],backpack:['backpack-none','look:no-pack'],hands:['hands-none','look:gloves-none'],medical:['medical-none'],utility:['utility-none'],tactical:['tactical-none']};
 return empty[slot]?.includes(id)??false;
}
export function studioAccessoryEmpty(group:string,id:string):boolean{
 const empty:Record<string,string>={facewear:'face-none',eyewear:'eyes-none',headset:'comms-none',knees:'knee-none',wrist:'wrist-none'};
 return empty[group]===id;
}
