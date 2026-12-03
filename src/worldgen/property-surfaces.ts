/** MAP 16: functional property ground finishing.
 * Visual-only marks attached to existing exterior zones, never new collision.
 */
import {type Site,type ExteriorZone} from '../breach-site.ts';
import {primaryEntranceSpan} from './primary-entrance.ts';
import {arrivalAccessLane} from './property-access-lane.ts';
import {parkingStallCount,reservedParkingBay} from './parking-stalls.ts';
import {planRearServiceMarks} from './rear-service-program.ts';
import {planPublicStreet,type StreetRect} from './public-street-layout.ts';
import {planLandscapeBedMarks} from './landscape-bed-surfaces.ts';
import {planServiceBoundaryMarks} from './service-boundary-marks.ts';
import {planStreetMarkings} from './street-markings.ts';
import {planStreetFinishes} from './street-finish.ts';
import {planExteriorFinishDetails} from './exterior-finish-details.ts';
export type SurfaceKind='path'|'driveway-stripe'|'parking-divider'|
 'garden-border'|'service-pad'|'patio-paver'|'drainage-grate'|
 'sidewalk'|'curb-edge'|'curb-ramp'|'crosswalk-stripe'|
 'reserved-parking'|'access-hatch'|'stall-end-line'|
 'loading-zone'|'maintenance-bay'|'waste-collection'|'clear-route'|
 'planting-bed'|'planting-edge'|
 'waste-bay-line'|'utility-bay-line'|'loading-bay-line'|
 'amenity-apron'|'work-wear'|'pavement-joint'|
 'street-verge'|'street-shoulder'|'road-patch'|'road-manhole'|'street-drain'|'sidewalk-joint'|
 'road-centerline'|'road-edge-line'|'street-driveway-link'|'street-side-road';
export type PropertySurface={
 id:string;zoneId:string;kind:SurfaceKind;
 x:number;y:number;width:number;depth:number;
};
export function planPropertySurfaces(site:Site):PropertySurface[]{
 const marks:PropertySurface[]=[];
 const entry=site.entrySide??'south';
 const front=primaryEntranceSpan(site.doors);
 const frontCenter=front?{x:(front.a.x+front.b.x)/2,y:(front.a.y+front.b.y)/2}:undefined;
 const add=(zone:ExteriorZone,kind:SurfaceKind,x:number,y:number,
   width:number,depth:number)=>{
  if(width<=0||depth<=0)return;
  if(x-width/2<zone.x-zone.w/2-1||x+width/2>zone.x+zone.w/2+1||
     y-depth/2<zone.y-zone.h/2-1||y+depth/2>zone.y+zone.h/2+1)return;
  marks.push({id:zone.id+':'+kind+':'+marks.length,zoneId:zone.id,
    kind,x,y,width,depth});
 };
 // Public streets are authored by one site-edge layout instead of
 // independent sidewalk/curb estimates inside a forecourt rectangle.
 // These are presentation marks only: no new invisible obstruction.
 const street=planPublicStreet(site);
 const publicZone=site.exteriorZones?.find(z=>z.id==='arrival-forecourt');
 if(street&&(publicZone||site.streetInfrastructure)){
   const addStreet=(kind:SurfaceKind,r:StreetRect)=>{
     marks.push({id:'street:'+kind+':'+marks.length,
       zoneId:publicZone?.id??'public-street',kind,x:r.x,y:r.y,
       width:r.width,depth:r.depth});
   };
   for(const strip of street.sidewalkPieces)addStreet('sidewalk',strip);
   if(street.approach)addStreet('path',street.approach);
   for(const curb of street.curb)addStreet('curb-edge',curb);
   if(street.curbRamp)addStreet('curb-ramp',street.curbRamp);
 }
 for(const zone of site.exteriorZones??[]){
   if(zone.w<16||zone.h<16)continue;
   // Secondary pedestrian strips already own their full paved surface;
   // do not paint parking lines, vehicle drains or redundant paths on them.
   if(zone.id.startsWith('ad8-access-'))continue;
   const broad=zone.w>=zone.h;
   if(zone.kind==='yard'){
     const arrival=zone.id==='arrival-forecourt'&&frontCenter;
     if(arrival&&street)continue;
     const vertical=arrival?(entry==='south'||entry==='north'):broad;
     if(vertical){
       const x=arrival?Math.max(zone.x-zone.w/2+15,
         Math.min(zone.x+zone.w/2-15,frontCenter.x)):zone.x;
       add(zone,'path',x,zone.y,Math.min(24,zone.w*.26),zone.h*.92);
     }else{
       const y=arrival?Math.max(zone.y-zone.h/2+15,
         Math.min(zone.y+zone.h/2-15,frontCenter.y)):zone.y;
       add(zone,'path',zone.x,y,zone.w*.92,Math.min(24,zone.h*.26));
     }
   }
   if(zone.kind==='driveway'&&!zone.vehicleParking){
     const lane=arrivalAccessLane(site,zone);
     if(lane&&!street)add(zone,'path',lane.x,lane.y,
       Math.min(lane.w,24),Math.min(lane.h,zone.h*.9));
     if(broad)add(zone,'driveway-stripe',zone.x,zone.y,
       Math.max(15,zone.w-20),Math.min(zone.h*.10,5));
     else add(zone,'driveway-stripe',zone.x,zone.y,
       Math.min(zone.w*.10,5),Math.max(15,zone.h-20));
   }
   if(zone.kind==='driveway'||zone.kind==='service'){
     // Flush drains belong at the edge of paved traffic and maintenance
     // surfaces, not in grass, gardens or the middle of a walkway.
     if(broad)add(zone,'drainage-grate',zone.x,
       zone.y-zone.h*.37,zone.w*.62,3.5);
     else add(zone,'drainage-grate',
       zone.x-zone.w*.37,zone.y,3.5,zone.h*.62);
   }
   if(zone.vehicleParking){
     const p=zone.vehicleParking,broad=p.axis==='x',stride=p.alongLength/p.count;
     // Paint the actual vehicular entrance's private-side waiting line;
     // never paint a stop across the public carriageway or footway.
     if(p.version===1&&p.access){
      const a=p.access,sign=entry==='south'||entry==='east'?1:-1;
      const across=a.acrossCenter+sign*(a.depth/2-10);
      if(broad)add(zone,'stall-end-line',a.alongCenter,across,a.width-8,2);
      else add(zone,'stall-end-line',across,a.alongCenter,2,a.width-8);
     }
     if(p.role==='loading'){
      for(let i=0;i<p.count;i++){
       const along=p.alongCenter+(i+.5-p.count/2)*stride;
       if(broad)add(zone,'loading-zone',along,p.rowCenter,stride*.70,p.rowDepth*.70);
       else add(zone,'loading-zone',p.rowCenter,along,p.rowDepth*.70,stride*.70);
      }
     }
     if(p.role!=='residential')for(const row of p.secondRowCenter===undefined?[p.rowCenter]:[p.rowCenter,p.secondRowCenter]){
       for(let i=0;i<=p.count;i++){
        const along=p.alongCenter+(i-p.count/2)*stride;
        if(broad)add(zone,'parking-divider',along,row,1.6,p.rowDepth);
        else add(zone,'parking-divider',row,along,p.rowDepth,1.6);
       }
       const edge=row+Math.sign(p.aisleCenter-row)*p.rowDepth/2;
       if(broad)add(zone,'stall-end-line',p.alongCenter,edge,p.alongLength,1.5);
       else add(zone,'stall-end-line',edge,p.alongCenter,1.5,p.alongLength);
     }
     const reserved=reservedParkingBay(site,zone);
     if(reserved){
      const {x,y,bayWidth,short,side}=reserved;
      if(reserved.transferCenter!==undefined&&reserved.transferWidth!==undefined){
       const t=reserved.transferCenter,w=reserved.transferWidth;
       if(broad){add(zone,'reserved-parking',x,y,bayWidth-4,short-6);
        for(let n=-3;n<=3;n++)add(zone,'access-hatch',t+n*w/8,y,2,short-8);
       }else{add(zone,'reserved-parking',x,y,short-6,bayWidth-4);
        for(let n=-3;n<=3;n++)add(zone,'access-hatch',x,t+n*w/8,short-8,2);
       }
      }else if(broad){
       add(zone,'reserved-parking',x,y,bayWidth,short*.55);
       for(let n=-1;n<=1;n++)add(zone,'access-hatch',x+side*(bayWidth/2+5)+n*3.5,y,1.5,short*.48);
      }else{
       add(zone,'reserved-parking',x,y,short*.55,bayWidth);
       for(let n=-1;n<=1;n++)add(zone,'access-hatch',x,y+side*(bayWidth/2+5)+n*3.5,short*.48,1.5);
      }
     }
   }else if(zone.kind==='parking'){
     if(zone.id==='arrival-forecourt'&&frontCenter&&!street){
       const vertical=entry==='south'||entry==='north';
       if(vertical){
         const x=Math.max(zone.x-zone.w/2+14,
           Math.min(zone.x+zone.w/2-14,frontCenter.x));
         add(zone,'path',x,zone.y,Math.min(19,zone.w*.14),zone.h*.88);
       }else{
         const y=Math.max(zone.y-zone.h/2+14,
           Math.min(zone.y+zone.h/2-14,frontCenter.y));
         add(zone,'path',zone.x,y,zone.w*.88,Math.min(19,zone.h*.14));
       }
     }
     const slots=parkingStallCount(zone);
     // The marker and its sign must reference the SAME selected bay.
     // Still illustrative, not a declaration of accessibility compliance.
     const reserved=reservedParkingBay(site,zone);
     if(reserved){
       const {x,y,bayWidth,short,broad,side}=reserved;
       if(broad){
         add(zone,'reserved-parking',x,y,bayWidth,short*.55);
         const aisleX=x+side*(bayWidth/2+5);
         for(let n=-1;n<=1;n++)
           add(zone,'access-hatch',aisleX+n*3.5,y,1.5,short*.48);
         add(zone,'stall-end-line',x,zone.y-short*.36,bayWidth*.87,1.7);
       }else{
         add(zone,'reserved-parking',x,y,short*.55,bayWidth);
         const aisleY=y+side*(bayWidth/2+5);
         for(let n=-1;n<=1;n++)
           add(zone,'access-hatch',x,aisleY+n*3.5,short*.48,1.5);
         add(zone,'stall-end-line',zone.x-short*.36,y,1.7,bayWidth*.87);
       }
     }
     for(let i=1;i<slots;i++){
       const along=(i/slots-.5)*(broad?zone.w:zone.h);
       if(broad)add(zone,'parking-divider',zone.x+along,zone.y,
         1.6,zone.h*.72);
       else add(zone,'parking-divider',zone.x,zone.y+along,
         zone.w*.72,1.6);
     }
   }
   // The old garden-border drew full-length dark strips even when every
   // proposed plant had been rejected. Actual beds are added below from
   // accepted fixtures only; no phantom flowerbeds or solid green ribbons.
   if(zone.kind==='service')add(zone,'service-pad',
     zone.x,zone.y,zone.w*.77,zone.h*.74);
   if(zone.kind==='patio'){
     const count=Math.min(5,Math.floor((broad?zone.w:zone.h)/25));
     for(let i=0;i<count;i++){
       const along=(i+.5)/count-.5;
       if(broad)add(zone,'patio-paver',zone.x+along*zone.w*.82,zone.y,
         zone.w*.70/count,zone.h*.68);
       else add(zone,'patio-paver',zone.x,zone.y+along*zone.h*.82,
         zone.w*.68,zone.h*.70/count);
     }
   }
 }
 for(const m of planRearServiceMarks(site.exteriorZones??[]))
  marks.push({id:m.id,zoneId:m.zoneId,kind:m.kind,
   x:m.x,y:m.y,width:m.width,depth:m.depth});
 // Ground finishing follows objects which actually survived all placement
 // checks. Never invent a decorative bed where no plant/fixture exists.
 for(const mark of planLandscapeBedMarks(site))
  marks.push({id:mark.zoneId+':'+mark.kind+':'+marks.length,...mark});
 for(const mark of planServiceBoundaryMarks(site))
  marks.push({id:mark.zoneId+':'+mark.kind+':'+marks.length,...mark});
 // Render-only ground marks are clipped to their OWN authored exterior
 // substrate once, when a site loads. A long street sidewalk or service
 // decal must not visually extend through another lot zone or building.
 // This does not create physical geometry, path checks or simulation work.
 const zones=new Map((site.exteriorZones??[]).map(z=>[z.id,z]));
 const clipped:PropertySurface[]=[];
 for(const mark of marks){
  // A public roadway/sidewalk belongs to planPublicStreet's verified
  // map-edge substrate, not to the private arrival-forecourt zone.
  // C4 clipping applies to private ground decals only; clipping public
  // slabs to the yard erased real curbs/ramps on several orientations.
  if(street&&mark.id.startsWith('street:')){
   clipped.push(mark);continue;
  }
  const zone=zones.get(mark.zoneId);if(!zone)continue;
  const minX=Math.max(mark.x-mark.width/2,zone.x-zone.w/2);
  const maxX=Math.min(mark.x+mark.width/2,zone.x+zone.w/2);
  const minY=Math.max(mark.y-mark.depth/2,zone.y-zone.h/2);
  const maxY=Math.min(mark.y+mark.depth/2,zone.y+zone.h/2);
  if(maxX-minX<.75||maxY-minY<.75)continue;
  if(minX===mark.x-mark.width/2&&maxX===mark.x+mark.width/2&&
     minY===mark.y-mark.depth/2&&maxY===mark.y+mark.depth/2){
    clipped.push(mark);continue;
  }
  clipped.push({...mark,x:(minX+maxX)/2,y:(minY+maxY)/2,
    width:maxX-minX,depth:maxY-minY});
 }
 return [...clipped,...planExteriorFinishDetails(site,clipped),...planStreetFinishes(site),...planStreetMarkings(site)];
}
