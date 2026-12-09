/** Shared squad accent for HUD, routes and grounded selection feedback. */
const colors:Readonly<Record<string,string>>={
  rook:'#a2d4ca',moss:'#b9c6a0',ash:'#dfb992',vale:'#b7b1d9',kite:'#d8c580',piper:'#84a6d5',juno:'#d99baa',ember:'#95c9a0',
};
export const operatorAccent=(id:string):string=>colors[id]??'#d9c5a3';
