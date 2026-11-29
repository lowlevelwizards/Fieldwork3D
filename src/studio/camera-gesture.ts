/** Pure Studio gesture math; independent of gameplay and legacy preview orbit. */
export function studioOrbitPitch(pitch:number):number{return Math.max(-Math.PI*.39,Math.min(Math.PI*.39,Number.isFinite(pitch)?pitch:0));}
export function studioOrbitDelta(azimuth:number,pitch:number,dx:number,dy:number){return {azimuth:azimuth+dx*.012,pitch:studioOrbitPitch(pitch+dy*.009)};}
