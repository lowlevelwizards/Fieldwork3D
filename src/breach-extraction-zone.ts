/** Shared world-space extraction footprint. The original point remains the
 * center for navigation, old scenarios, and serialized replay compatibility. */
export const EXTRACTION_HALF_EXTENT=37;
type Point={x:number;y:number};
export function extractionBounds(center:Point,halfExtent=EXTRACTION_HALF_EXTENT){
 return {minX:center.x-halfExtent,maxX:center.x+halfExtent,minY:center.y-halfExtent,maxY:center.y+halfExtent};
}
export function pointInExtraction(point:Point,center:Point,halfExtent=EXTRACTION_HALF_EXTENT){
 const b=extractionBounds(center,halfExtent);
 return point.x>=b.minX&&point.x<=b.maxX&&point.y>=b.minY&&point.y<=b.maxY;
}
export function extractionCorners(center:Point):Point[]{
 const b=extractionBounds(center);
 return [{x:b.minX,y:b.minY},{x:b.maxX,y:b.minY},{x:b.maxX,y:b.maxY},{x:b.minX,y:b.maxY}];
}
