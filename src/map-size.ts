/** The only map sizes offered to players. Historical generator profiles are
 * kept to reproduce sites already committed before this taxonomy changed. */
export const MAP_SIZES=['small','medium','large'] as const;
export type MapSize=typeof MAP_SIZES[number];
export type LegacyMapSize='standard'|'expanded';
export function legacyMapSize(value:unknown):LegacyMapSize|undefined{
 return value==='standard'||value==='expanded'?value:undefined;
}
export function normalizeMapSize(value:unknown):MapSize|undefined{
 switch(value){
  case 'small':return 'small';
  case 'medium':case 'standard':return 'medium';
  case 'large':case 'expanded':return 'large';
  default:return undefined;
 }
}
export function mapSizeLabel(value:unknown):'Small'|'Medium'|'Large'{
 const size=normalizeMapSize(value);
 return size==='small'?'Small':size==='large'?'Large':'Medium';
}
