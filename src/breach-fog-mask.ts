import {windowCoveringSightSegments} from './breach-window-covering-optics.ts';
/** One low-resolution, softly filtered fog mask shared by 2D and 3D.
 * The fog presentation never changes detection or player intelligence. */
import {W,H,WALLS,COVER,type Pt} from './breach-core.ts';
import {sessionWorldGeometry} from './breach-world-context.ts';
import type {Site,Room,WorldBounds} from './breach-site.ts';
import {team,type Session} from './breach-game.ts';
import {exteriorKnownFogRects,exteriorKnownFogPaths} from './breach-fog-domain.ts';
import {createVisionPolygonSampler} from './breach-vision-polygon.ts';
import {effectiveEyeHeight} from './breach-cover-height.ts';
import {NEAR_FINE_SIGHT_RANGE,sightRangeForSite} from './breach-visibility-range-policy.ts';
import {forEachRememberedMicroCell,rememberedFineCells} from './breach-fog-memory.ts';
import {traceFogCellContours,appendSmoothFogContours,type FogCell}
  from './breach-fog-contours.ts';
export const FOG_WIDTH=320,FOG_HEIGHT=370;
/** Display-only supersampling. Cap expanded sites to protect mobile VRAM. */
export const MAX_FOG_TEXTURE_EDGE=1280;
export const maskBounds=(site?:Site|null):WorldBounds=>
  site?.bounds??{minX:0,minY:0,maxX:W,maxY:H};
export const maskSize=(site?:Site|null)=>{
  // Preserve historical authored training map dimensions; procedural sites
  // receive the extra precision needed for smooth mobile isometric fog.
  if(!site)return {width:FOG_WIDTH,height:FOG_HEIGHT};
  const b=maskBounds(site);
  const worldW=b.maxX-b.minX,worldH=b.maxY-b.minY;
  const worldUnitsPerPixel=Math.max(1,worldW/MAX_FOG_TEXTURE_EDGE,
    worldH/MAX_FOG_TEXTURE_EDGE);
  return {width:Math.ceil(worldW/worldUnitsPerPixel),
    height:Math.ceil(worldH/worldUnitsPerPixel)};
};
const prepare=(ctx:CanvasRenderingContext2D,site?:Site|null)=>{
  const bounds=maskBounds(site),size=maskSize(site);
  if(ctx.canvas&&(ctx.canvas.width!==size.width||ctx.canvas.height!==size.height)){
    ctx.canvas.width=size.width;ctx.canvas.height=size.height;
  }
  const w=ctx.canvas?.width??size.width,h=ctx.canvas?.height??size.height;
  return {bounds,w,h};
};
/** A deep charcoal concealment field, not an accidental pitch-black hole.
 * Fully unknown cells are still opaque and disclose no underlying floor. */
export const UNKNOWN_FOG_COLOR='#122022';
export type FogDiagnostic='normal'|'palette';
export function paintFogMemory(ctx:CanvasRenderingContext2D,s:Session,
  diagnostic:FogDiagnostic='normal'){

  const {bounds,w,h}=prepare(ctx,s.site);
  const sx=w/(bounds.maxX-bounds.minX),sy=h/(bounds.maxY-bounds.minY);
  ctx.save();
  ctx.setTransform(sx,0,0,sy,-bounds.minX*sx,-bounds.minY*sy);
  ctx.globalCompositeOperation='source-over';
  ctx.clearRect(bounds.minX,bounds.minY,
    bounds.maxX-bounds.minX,bounds.maxY-bounds.minY);
  ctx.filter='none';
  ctx.fillStyle=diagnostic==='palette'?'#b2226f':UNKNOWN_FOG_COLOR;
  // Paint ONLY the precomputed indoor/enclosed-court footprint in Exterior
  // Known. Outside stays transparent from clearRect; there is no giant full-
  // world temporary fog fill, no outdoor grid scan and no erase/re-cover pass.
  // The same cached site footprint builds the static 3D fog mesh.
  if(s.intel.mode==='exterior-known'&&s.site){
    // Rasterize the union in one nonzero-winding fill. Separate fillRect
    // calls antialias each shared fractional edge independently, so two
    // opaque adjoining rooms can leave a partially transparent seam.
    // A single path preserves exact geometry without extending outside it.
    ctx.beginPath();
    if(s.site.rooms.some(r=>r.polygon)){
      for(const path of exteriorKnownFogPaths(s.site)){
        ctx.moveTo(path[0].x,path[0].y);
        for(const p of path.slice(1))ctx.lineTo(p.x,p.y);
        ctx.closePath();
      }
    }else for(const rect of exteriorKnownFogRects(s.site))
      ctx.rect(rect.x,rect.y,rect.w,rect.h);
    ctx.fill();
  }else{
    ctx.fillRect(bounds.minX,bounds.minY,
      bounds.maxX-bounds.minX,bounds.maxY-bounds.minY);
  }
  ctx.globalCompositeOperation='destination-out';
  // Public façades/windows do not reveal indoor floors. Only remembered
  // knowledge and genuine live LOS can erase indoor opacity.
  // Full View must clear the map outright, not leave a translucent tint
  // in 2D while 3D hides its fog mesh. It grants no new gameplay knowledge.
  if(s.intel.mode==='full-view'){
    ctx.globalCompositeOperation='destination-out';
    ctx.filter='none';ctx.fillStyle='#fff';
    ctx.fillRect(bounds.minX,bounds.minY,
      bounds.maxX-bounds.minX,bounds.maxY-bounds.minY);
    ctx.restore();
    return;
  }
  // Fog states: unknown = opaque, blueprint = 60% tint, explored = 45%
  // tint, live LOS = clear. Fine (20u) and micro (10u) exploration overlap
  // heavily. They MUST be drawn in ONE destination-out path: drawing each
  // as a separate 55%-erase pass multiplies their alpha and leaves nearly
  // all previously visited interiors transparent.
  const EXPLORED_ERASE=.55,BLUEPRINT_ERASE=.40;
  const exploredFine:Pt[]=rememberedFineCells(s.seenGround,bounds).map(c=>({x:c.col*20,y:c.row*20}));
  // The entire Floor Plan is briefed, not a set of independently
  // discovered cells. One uniform fill avoids blurred dark map borders
  // and the allocation of a full map's worth of unnecessary grid cells.
  if(s.intel.mode==='floor-plan'){
    ctx.fillStyle='rgba(255,255,255,'+BLUEPRINT_ERASE+')';
    ctx.fillRect(bounds.minX,bounds.minY,
      bounds.maxX-bounds.minX,bounds.maxY-bounds.minY);
  }
  // Merge every fine + micro tile into a single filled path, so overlapping
  // exploration cannot repeatedly erase fog. On Floor Plan the prebriefed
  // 40% erase already happened; a further 25% erase produces the SAME final
  // 45%-opaque explored tint as the other modes (.60 * .75 = .45).
  // Exact cell membership remains authoritative; round only the displayed
  // contour instead of blurring unknown ground into explored ground.
  ctx.filter='none';
  const exploredErase=s.intel.mode==='floor-plan'?.25:EXPLORED_ERASE;
  ctx.fillStyle='rgba(255,255,255,'+exploredErase+')';
  const microCells:FogCell[]=[];
  const microCount=forEachRememberedMicroCell(s.seenGround,bounds,
    (col,row)=>microCells.push({col,row}));
  if(exploredFine.length||microCount){
    // Reconstruct the outer boundary from the SAME fine/micro cells. This
    // affects presentation alone: original rectangular knowledge clips the
    // rounded shape, so an interpolated concavity cannot reveal unknown tiles.
    const canSmooth=typeof ctx.clip==='function'&&
      typeof ctx.quadraticCurveTo==='function'&&
      microCount+exploredFine.length*4<=12000;
    let smoothed=false;
    if(canSmooth){
      const cells:FogCell[]=microCells.slice();
      for(const p of exploredFine){
        const col=p.x/10,row=p.y/10;
        cells.push({col,row},{col:col+1,row},
          {col,row:row+1},{col:col+1,row:row+1});
      }
      const contours=traceFogCellContours(cells);
      if(contours.length){
        ctx.save();
        ctx.beginPath();
        for(const p of exploredFine)ctx.rect(p.x,p.y,20,20);
        for(const p of microCells)ctx.rect(p.col*10,p.row*10,10,10);
        ctx.clip();
        ctx.beginPath();
        appendSmoothFogContours(ctx,contours);
        ctx.fill('evenodd');
        ctx.restore();
        smoothed=true;
      }
    }
    if(!smoothed){
      // Old exact-mask fallback for limited canvas implementations or huge
      // maps; it never changes explored memory or LOS behavior.
      ctx.beginPath();
      for(const p of exploredFine)ctx.rect(p.x,p.y,20,20);
      for(const p of microCells)ctx.rect(p.col*10,p.row*10,10,10);
      ctx.fill();
    }
  }
  ctx.restore();
}
/** Live directional sight is the only high-frequency fog component. It
 * subtracts opacity from an already prepared static memory canvas. */
export function paintFogVisibility(ctx:CanvasRenderingContext2D,s:Session){
  const {bounds,w,h}=prepare(ctx,s.site);
  const sx=w/(bounds.maxX-bounds.minX),sy=h/(bounds.maxY-bounds.minY);
  ctx.save();
  ctx.setTransform(sx,0,0,sy,-bounds.minX*sx,-bounds.minY*sy);
  ctx.globalCompositeOperation='destination-out';
  // Live directional LOS is already vector geometry. Native raster
  // antialiasing keeps its edge crisp; no Gaussian halo through walls.
  ctx.filter='none';
  // Grade only VISIBLE ground, keeping distant sight readable even before
  // its staggered fine-cell discovery samples have been accumulated. The
  // weakest live erase must exceed the .55 explored erase: otherwise
  // visible-but-not-yet-remembered ground is darker than old memory and
  // isolated scheduled discovery cells look like bright square holes.
  // Unknown ground OUTSIDE each exact LOS polygon stays fully opaque.
  // This is presentation only, not actor sight, discovery or occlusion.
  // There are at most the living squad's few polygons per changed fog paint;
  // gradients are native Canvas paints, not extra point/visibility queries.
  const range=sightRangeForSite(s.site);
  const canGrade=typeof ctx.createRadialGradient==='function';
  // Both 2D floor plan and 3D fog use the SAME session-owned optical
  // geometry. Global WALLS/COVER can belong to another active session.
  const world=s.coverState?sessionWorldGeometry(s):null;
  const walls=world?.walls??s.site?.walls??WALLS;
  const cover=world?.cover??s.site?.cover??COVER;
  const sight=createVisionPolygonSampler(walls,s.doors,cover,low=>windowCoveringSightSegments(s,low));
  for(const a of team(s)){
    if(a.health<=0)continue;
    const low=a.posture==='crouch'||effectiveEyeHeight(a)<25;
    const poly=sight(a.p,a.heading,range,low);
    if(poly.length<3)continue;
    if(canGrade&&range>NEAR_FINE_SIGHT_RANGE){
      // Fixed *presentation* distance, rather than stretching the gradient
      // to an arbitrarily huge procedural-map diagonal. At 600+ units a
      // narrow window/crack must not project a fully bright triangular wedge
      // across the warehouse. Remote sight still exists in the simulation.
      const displayFadeEnd=Math.min(range,NEAR_FINE_SIGHT_RANGE*2.5);
      const ramp=ctx.createRadialGradient(a.p.x,a.p.y,
        NEAR_FINE_SIGHT_RANGE*.65,a.p.x,a.p.y,displayFadeEnd);
      ramp.addColorStop(0,'rgba(255,255,255,1)');
      ramp.addColorStop(.3,'rgba(255,255,255,.98)');
      ramp.addColorStop(.7,'rgba(255,255,255,.94)');
      ramp.addColorStop(1,'rgba(255,255,255,.90)');
      ctx.fillStyle=ramp;
    }else ctx.fillStyle='#fff';
    ctx.beginPath();
    ctx.moveTo(poly[0].x,poly[0].y);
    for(let i=1;i<poly.length;i++)ctx.lineTo(poly[i].x,poly[i].y);
    ctx.closePath();
    ctx.fill();
    // Physical occupancy provides only a tiny, feathered near-foot
    // context inside the existing operator collision radius. No square
    // patch or room-wide disclosure, even when the forward cone collapses.
    const footRadius=7;
    const footRamp=canGrade?ctx.createRadialGradient(a.p.x,a.p.y,2,a.p.x,a.p.y,footRadius):null;
    if(footRamp){footRamp.addColorStop(0,'rgba(255,255,255,1)');footRamp.addColorStop(1,'rgba(255,255,255,0)');}
    ctx.fillStyle=footRamp??'#fff';
    ctx.beginPath();
    // Polygon fallback keeps deterministic fake Canvas test support.
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,x=a.p.x+Math.cos(angle)*footRadius,y=a.p.y+Math.sin(angle)*footRadius;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.fill();
  }
  ctx.filter='none';
  ctx.restore();
}
/** FOW5: the single production composition path for 2D and 3D. The
 * refresh gate owns memory invalidation; canvas dimensions are an extra
 * resource-safety guard. Callers own their GPU texture and presentation
 * cadence. Neither composition nor cache changes session knowledge. */
export function composeFogLayers(ctx:CanvasRenderingContext2D,
  memory:CanvasRenderingContext2D,s:Session,memoryInvalid:boolean,
  diagnostic:FogDiagnostic='normal'):boolean{
  const size=maskSize(s.site);
  const resized=memory.canvas.width!==size.width||memory.canvas.height!==size.height;
  const repainted=memoryInvalid||resized;
  if(repainted)paintFogMemory(memory,s,diagnostic);
  const {w,h}=prepare(ctx,s.site);
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='source-over';
  ctx.filter='none';
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(memory.canvas,0,0);
  paintFogVisibility(ctx,s);
  return repainted;
}

/** Independent one-shot painter for diagnostics and deterministic tests.
 * Production renderers both use composeFogLayers instead. */
export function paintFogMask(ctx:CanvasRenderingContext2D,s:Session,
  diagnostic:FogDiagnostic='normal'){
  paintFogMemory(ctx,s,diagnostic);
  paintFogVisibility(ctx,s);
}

/** Room occupancy is used only to cut away camera roofs where appropriate.
 * It must NEVER erase any fog: discovery is strictly cone/LOS-driven. */
/** Read-only occupied rooms for callers needing actual room objects. */
export function occupiedFogRooms(s:Session):Room[];
/** Fill a reusable ID set for the 3D roof pass, without per-frame arrays. */
export function occupiedFogRooms(s:Session,ids:Set<string>):Set<string>;
export function occupiedFogRooms(s:Session,ids?:Set<string>):Room[]|Set<string>{
 ids?.clear();
 const rooms:Room[]|null=ids?null:[];
 if(!s.site)return ids??rooms!;
 // One occupancy policy for array and set callers. Iterating the canonical
 // operator list avoids allocating filtered squad and room arrays per frame.
 for(const room of s.site.rooms){
  for(const a of s.operators){
   if(a.side!=='blue'||a.health<=0)continue;
   if(a.p.x>room.x+4&&a.p.x<room.x+room.w-4&&
      a.p.y>room.y+4&&a.p.y<room.y+room.h-4){
    if(ids)ids.add(room.id);else rooms?.push(room);
    break;
   }
  }
 }
 return ids??rooms!;
}
