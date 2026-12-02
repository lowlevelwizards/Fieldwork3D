import {planSharedPropertyExterior,overlapsPropertyRect,overlapsSharedAccess,isPropertyAccess} from './shared-property-exterior.ts';
/** Architectural exterior zones share existing tactical bounds.
 * Does not invent a new world coordinate system or dynamic-bound API.
 */
import {type Site,type ExteriorZone} from '../breach-site.ts';
import {seeded} from './seeded-rng.ts';
import {exteriorRoleRequests,exteriorRoleBudget} from './exterior-role-program.ts';
import {exteriorClusterCandidates,preferExteriorCluster} from './exterior-cluster-candidates.ts';
import {exteriorDoorReserves,intersectsExteriorDoorReserve} from './exterior-door-reserve.ts';
import {type Obstacle} from '../breach-core.ts';
import {propDefinition} from './asset-catalog.ts';
import {arrivalAccessLane,overlapsArrivalLane} from './property-access-lane.ts';
import {parkingStallCandidates} from './parking-stalls.ts';
import {proposeVehicleParkingLayout,proposeResidentialDriveway,intersectsVehicleParkingReserve} from './vehicle-parking-layout.ts';
import {SERVICE_EDGE_FIXTURES,serviceYardEdgeCandidates} from './service-yard-layout.ts';
import {SERVICED_FACING_FIXTURES,serviceEnvelope,
 serviceFacingOrientation,intersectsServiceAccess}
 from './service-clear-route.ts';
import {landscapeEdgeCandidates} from './landscape-edge-program.ts';
/** Temporarily retire exterior shrub cover before placement, not after rendering. */
const retiredShrub=(id:string)=>['shrub-round','shrub-tall','bush','hedge'].includes(id);
import {serviceFixtureInRoad} from './road-service-fixtures.ts';
import {proposeStreetInfrastructure,streetConflicts} from './street-infrastructure.ts';
import {planPublicStreet,overlapsPublicStreetRoad} from './public-street-layout.ts';
import {landscapePhysicalFootprint,TREE_FIXTURES} from './landscape-footprint.ts';
import {outdoorFixtureAllowed,frontageEdgeCandidates,expandFrontageCandidates}
 from './outdoor-fixture-policy.ts';
const overlaps=(a:Obstacle,b:Obstacle)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+17&&Math.abs(a.y-b.y)<(a.h+b.h)/2+17;
export function addExteriorProperty(site:Site,seed:number,vehiclePlacement=false,arrivalRetrofit=false):Site{
 const minX=Math.min(...site.rooms.map(r=>r.x));
 const maxX=Math.max(...site.rooms.map(r=>r.x+r.w));
 const minY=Math.min(...site.rooms.map(r=>r.y));
 const maxY=Math.max(...site.rooms.map(r=>r.y+r.h));
 const kind=site.archetype??'house';
 const industrial=['garage','warehouse','utility'].includes(kind);
 const residential=['house','townhouse','apartment','motel'].includes(kind);
 const zones:ExteriorZone[]=[];
 const bounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 const entry=site.entrySide??'south';
 const width=Math.max(54,maxX-minX-28),depth=Math.max(54,maxY-minY-28);
 const middleX=(minX+maxX)/2,middleY=(minY+maxY)/2;
 const frontKind:ExteriorZone['kind']=industrial?'driveway':
   kind==='clinic'||kind==='retail'||kind==='motel'?'parking':'yard';
 const backKind:ExteriorZone['kind']=industrial||['retail','office','clinic'].includes(kind)?'service':
   residential?'garden':'patio';
 type Cardinal='north'|'south'|'east'|'west';
 const opposite:Record<Cardinal,Cardinal>={
   north:'south',south:'north',east:'west',west:'east'
 };
 // Use the actual façade orientation rather than pretending that all
 // properties face south. The road and this arrival zone share one side.
 const edgeZone=(side:Cardinal,id:string,zoneKind:ExteriorZone['kind'],
   maxLength=112)=>{
  const horizontal=side==='north'||side==='south';
  const gap=side==='north'?minY-bounds.minY:
    side==='south'?bounds.maxY-maxY:
    side==='west'?minX-bounds.minX:bounds.maxX-maxX;
  if(gap<32)return;
  const privateGap=id==='arrival-forecourt'&&site.streetInfrastructure?
   (side==='south'?site.streetInfrastructure.privateEdge-maxY:side==='north'?minY-site.streetInfrastructure.privateEdge:side==='east'?site.streetInfrastructure.privateEdge-maxX:minX-site.streetInfrastructure.privateEdge):undefined;
  const thickness=privateGap===undefined?Math.min(maxLength,Math.max(24,gap-18)):Math.min(maxLength,privateGap-7);
  if(thickness<24)return;
  // Arrival pavement starts at the facade, not floating halfway across
  // a deep setback; the actual public door must meet its outside approach.
  // Industrial rear service yards must touch the rear facade, not float
  // halfway across the open property where a loading door cannot reach.
  const nearFacade=id==='arrival-forecourt'||
    (id==='rear-property'&&zoneKind==='service');
  const inset=7;
  const c=side==='north'?minY-(nearFacade?thickness/2+inset:gap/2):
    side==='south'?maxY+(nearFacade?thickness/2+inset:gap/2):
    side==='west'?minX-(nearFacade?thickness/2+inset:gap/2):
    maxX+(nearFacade?thickness/2+inset:gap/2);
  zones.push({id,kind:zoneKind,
    x:horizontal?middleX:c,y:horizontal?c:middleY,
    w:horizontal?width:thickness,h:horizontal?thickness:depth});
 };
 edgeZone(entry,'arrival-forecourt',frontKind,118);
 // Try a larger, genuinely paved arrival only in the explicit new-site
 // pilot. If the actual private depth cannot hold a row plus its aisle,
 // restore the original forecourt exactly, with no parking placeholders.
 if(vehiclePlacement&&['clinic','retail','motel','office','restaurant','apartment','garage','warehouse','utility'].includes(kind)){
  const original=zones[0];
  if(original?.id==='arrival-forecourt'){
   zones.shift();
   edgeZone(entry,'arrival-forecourt',industrial?'driveway':'parking',site.streetInfrastructure?440:220);
   const candidate=zones[0];
   const layout=candidate&&proposeVehicleParkingLayout({...site,exteriorZones:zones},candidate);
   if(layout)zones[0]={...candidate,vehicleParking:layout};
   else{zones.length=0;zones.push(original);}
  }
 }
 if(vehiclePlacement&&['house','townhouse'].includes(kind)&&zones[0]){
  const domestic=proposeResidentialDriveway({...site,exteriorZones:zones},zones[0]);
  if(domestic){zones[0]=domestic.yard;zones.push(domestic.driveway);}
 }
 edgeZone(opposite[entry],'rear-property',backKind,80);
 const sideOptions:Cardinal[]=entry==='north'||entry==='south'?
   ['east','west']:['north','south'];
 const freeGap=(side:Cardinal)=>side==='east'?bounds.maxX-maxX:
   side==='west'?minX-bounds.minX:side==='north'?
   minY-bounds.minY:bounds.maxY-maxY;
 sideOptions.sort((a,b)=>freeGap(b)-freeGap(a));
 const sideService=industrial||(['restaurant','motel'].includes(kind)&&freeGap(sideOptions[0])>=88);
 edgeZone(sideOptions[0],'side-passage',sideService?'service':'yard',sideService?64:42);
 // Open courts and step-backs are exterior, not missing room floors. Dress
 // their surfaces without placing a random crate in the circulation gap.
 const xEdges=[...new Set(site.rooms.flatMap(r=>[r.x,r.x+r.w]))].sort((a,b)=>a-b);
 const yEdges=[...new Set(site.rooms.flatMap(r=>[r.y,r.y+r.h]))].sort((a,b)=>a-b);
 let courts=0;
 for(let row=0;row<yEdges.length-1&&courts<2;row++)
  for(let col=0;col<xEdges.length-1&&courts<2;col++){
   const x=xEdges[col],y=yEdges[row],w=xEdges[col+1]-x,
    h=yEdges[row+1]-y;
   if(w<62||h<62)continue;
   const cx=x+w/2,cy=y+h/2;
   if(cx<=minX||cx>=maxX||cy<=minY||cy>=maxY||
     site.rooms.some(r=>cx>r.x&&cx<r.x+r.w&&cy>r.y&&cy<r.y+r.h))
     continue;
   const adjacent=site.rooms.filter(r=>
     (Math.abs(r.x+r.w-x)<1||Math.abs(r.x-(x+w))<1)&&
       Math.min(r.y+r.h,y+h)-Math.max(r.y,y)>35||
     (Math.abs(r.y+r.h-y)<1||Math.abs(r.y-(y+h))<1)&&
       Math.min(r.x+r.w,x+w)-Math.max(r.x,x)>35).length;
   if(adjacent<2)continue;
   zones.push({id:'court-'+courts++,kind:industrial?'service':
     residential?'garden':'patio',x:cx,y:cy,w,h});
  }
 // Shared yards replace generic court patches in the inter-building gap.
 const shared=planSharedPropertyExterior(site);
 if(shared.length&&!arrivalRetrofit){
  for(let i=zones.length-1;i>=0;i--)
   if(zones[i].id.startsWith('court-')&&shared.some(z=>overlapsPropertyRect(z,zones[i])))zones.splice(i,1);
  zones.push(...shared);
 }
 // Author the property frontage ONCE from the final exterior zones.
 // A single geometric road/curb plan drives BOTH placement and presentation.
 // Never introduce extra runtime geometry or a second motor collider.
 // A finished-site retrofit owns only the frontage. Preserve every other
 // authored zone (including courts), wall, door and structural prop.
 const originalFront=site.exteriorZones?.find(z=>z.id==='arrival-forecourt');
 const modernFront=zones.filter(z=>z.id==='arrival-forecourt'||z.id==='residential-driveway');
 if(arrivalRetrofit){
  if(!originalFront||!modernFront.length||(!site.streetInfrastructure&&!modernFront.some(z=>z.vehicleParking)))return site;
  const existing=site.exteriorZones??[];
  zones.splice(0,zones.length,...existing.flatMap(z=>z.id==='arrival-forecourt'?modernFront:[z]));
 }
 const refreshed=site.streetInfrastructure?proposeStreetInfrastructure({...site,exteriorZones:zones},site.streetInfrastructure.kind,site.streetInfrastructure.privateReserve,!!site.streetInfrastructure.curbside):null;
 const streetSite=refreshed?{...site,streetInfrastructure:refreshed,exteriorZones:zones}:{...site,exteriorZones:zones};
 const streetPlan=planPublicStreet(streetSite);
 const doorCenters=site.doors.map(d=>({
   x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2}));
 const doorReserves=exteriorDoorReserves(site.doors);
 const managed=arrivalRetrofit&&originalFront?new Set([
  ...exteriorRoleRequests(kind,originalFront,seed).flatMap(r=>r.alternatives),
  ...landscapeEdgeCandidates(originalFront,seed).map(p=>p.fixture),'parking-block'
 ]):null;
 const isFrontAmenity=(o:Obstacle)=>!!managed?.has(o.fixture??'')&&!!originalFront&&
  Math.abs(o.x-originalFront.x)+o.w/2<=originalFront.w/2&&
  Math.abs(o.y-originalFront.y)+o.h/2<=originalFront.h/2&&
  !site.rooms.some(r=>o.x+o.w/2>r.x&&o.x-o.w/2<r.x+r.w&&o.y+o.h/2>r.y&&o.y-o.h/2<r.y+r.h);
 // Re-author only ordinary frontage amenities that physically conflict
 // with the new row/aisle; never delete structural or indoor obstacles.
 const cover=site.cover.filter(o=>!arrivalRetrofit||!isFrontAmenity(o)||
   !(o.fixture==='parking-block'||o.fixture==='parking-sign'||modernFront.some(z=>intersectsVehicleParkingReserve(z,o))||
    (refreshed&&streetConflicts({...site,cover:[o]},refreshed).length>0)));
 const initialCount=cover.length;
 const protectedPoints=[...site.spawn,...site.enemies,site.objective,site.extract,site.entrance,
  ...(arrivalRetrofit?(site.encounter?.actors??[]).flatMap(a=>[a.position,...(a.routine??[])]):[]),
  ...(arrivalRetrofit?(site.encounter?.neutrals??[]).flatMap(a=>[a.position,...(a.routine??[])]):[])];
 const worldBounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 const placementZones=(arrivalRetrofit?modernFront:zones).filter(z=>!isPropertyAccess(z));
 for(const zone of placementZones){
  const requests=exteriorRoleRequests(kind,zone,seed);
  const budget=exteriorRoleBudget(zone);
  let acceptedRoles=0;
  const acceptedByRole=new Map<string,Obstacle>();
  for(const request of requests){
   if(acceptedRoles>=budget||cover.length-initialCount>=20)break;
   // Independent per-zone/role stream: a rejected asset never shifts
   // another role or a subsequent zone's random candidate sequence.
   let roleSeed=seed^0x15b8ad1;
   for(const ch of zone.id+':'+request.role)roleSeed=Math.imul(roleSeed^ch.charCodeAt(0),16777619);
   const rng=seeded(roleSeed);
   const anchor=request.clusterWith?acceptedByRole.get(request.clusterWith):undefined;
   // Try every legal alternative in this bounded semantic recipe.
   // No relaxation of the existing door, spawn, road or overlap rules.
   for(const item of request.alternatives){
    if(retiredShrub(item)||!outdoorFixtureAllowed(site,zone,item)||
      (zone.vehicleParking&&item==='parking-sign'))continue;
    if(cover.some((o,index)=>(arrivalRetrofit||index>=initialCount)&&o.fixture===item&&
      Math.abs(o.x-zone.x)<=zone.w/2&&Math.abs(o.y-zone.y)<=zone.h/2))continue;
   const asset=propDefinition(item);if(!asset)continue;
   const footprint=landscapePhysicalFootprint(item,asset.width,asset.depth);
   // Public fixtures face the actual street and keep the same physical
   // footprint as their rotated mesh on all four building orientations.
   const facesStreet=zone.id==='arrival-forecourt'&&
     ['mailbox','parking-sign','public-bench','bike-rack',
      'vending-machine','wayfinding-sign','street-lamp','hydrant'].includes(item);
   const orientation=facesStreet?
     entry==='east'?1:entry==='north'?2:entry==='west'?3:0:0;
   const quarterTurn=orientation%2===1;
   const envelope=serviceEnvelope(zone,item,footprint.w,footprint.h);
   const w=quarterTurn?envelope.h:envelope.w;
   const h=quarterTurn?envelope.w:envelope.h;
   const streetSpots=frontageEdgeCandidates(site,zone,item,w,h,streetPlan);
   const serviceEdge=zone.kind==='service'&&SERVICE_EDGE_FIXTURES.has(item);
   const edgeSpots=serviceEdge?serviceYardEdgeCandidates(zone,w,h,item):[];
   if(zone.w<w+22||zone.h<h+22)continue;
   let accepted=false;
   const baseFixed=expandFrontageCandidates(zone,item,streetSpots)??(serviceEdge?edgeSpots:null);
   const fixed=anchor&&baseFixed&&streetSpots===null?preferExteriorCluster(zone,baseFixed,anchor):baseFixed;
   const nearby=anchor&&!fixed?exteriorClusterCandidates(zone,anchor,w,h):[];
   for(let attempt=0;attempt<(fixed?fixed.length:12);attempt++){
    const edge=fixed?.[attempt]??nearby[attempt];
    const x=edge?.x??zone.x+(rng()-.5)*Math.max(0,zone.w-w-20);
    const y=edge?.y??zone.y+(rng()-.5)*Math.max(0,zone.h-h-18);
    // A commercial machine and its customer-facing side must actually sit
    // within the site's accessible front forecourt; never behind a wall.
    if((
       x-w/2<zone.x-zone.w/2||x+w/2>zone.x+zone.w/2||
       y-h/2<zone.y-zone.h/2||y+h/2>zone.y+zone.h/2))continue;
    const facesService=zone.kind==='service'&&
      SERVICED_FACING_FIXTURES.has(item);
    const serviceOrientation=facesService?
      serviceFacingOrientation(zone,{x,y}):undefined;
    const candidate:Obstacle={x,y,w,h,fixture:item,low:asset.cover==='low',
      ...(facesStreet?{orientation}:facesService?
        {orientation:serviceOrientation}:{})};
    if(x-w/2<worldBounds.minX+17||x+w/2>worldBounds.maxX-17||
      y-h/2<worldBounds.minY+23||y+h/2>worldBounds.maxY-22)continue;
    if(site.rooms.some(r=>x+w/2>r.x&&x-w/2<r.x+r.w&&
      y+h/2>r.y&&y-h/2<r.y+r.h))continue;
    if(serviceFixtureInRoad(site,item,candidate)||
       overlapsPublicStreetRoad(site,candidate,streetPlan)||
       intersectsServiceAccess(zone,candidate))continue;
    // A tree's leaf crown can hang over a planting bed, but must not
    // intersect a room wall or the actual accessible entry walkway.
    if(TREE_FIXTURES.has(item)){
      const canopy={...candidate,w:asset.width,h:asset.depth};
      if(site.rooms.some(room=>x+canopy.w/2>room.x-4&&
         x-canopy.w/2<room.x+room.w+4&&
         y+canopy.h/2>room.y-4&&
         y-canopy.h/2<room.y+room.h+4))continue;
      if(overlapsArrivalLane(site,zone,canopy))continue;
    }
    if(protectedPoints.some(p=>Math.abs(p.x-x)<w/2+32&&Math.abs(p.y-y)<h/2+32))continue;
    if(doorCenters.some(d=>(d.x-x)**2+(d.y-y)**2<68*68)||
      intersectsExteriorDoorReserve(doorReserves,candidate))continue;
    if(overlapsArrivalLane(site,zone,candidate)||intersectsVehicleParkingReserve(zone,candidate))continue;
    if(overlapsSharedAccess(zones,candidate))continue;
    if(cover.some(o=>overlaps(o,candidate)))continue;
    cover.push(candidate);acceptedByRole.set(request.role,candidate);accepted=true;break;
   }
   if(accepted){acceptedRoles++;break;}
   }
  }
 }
 // Wheel stops are actual low physical parking-block fixtures in empty
 // marked stalls, not painted decals and never on the front approach.
 // They are placed after vehicle selection so vacant bays remain usable.
 for(const zone of placementZones.filter(z=>z.kind==='parking'&&!z.vehicleParking)){
   const block=propDefinition('parking-block');
   if(!block)continue;
   const broad=zone.w>=zone.h;
   const candidates=parkingStallCandidates(zone,98,40);
   const lane=arrivalAccessLane(site,zone);
   let inserted=0;
   for(const slot of candidates){
     if(inserted>=2||cover.length-initialCount>=24)break;
     const w=broad?block.width:block.depth;
     const h=broad?block.depth:block.width;
     const candidate:Obstacle={
       x:broad?slot.x:zone.x-zone.w/2+14,
       y:broad?zone.y-zone.h/2+14:slot.y,
       w,h,low:true,fixture:'parking-block',orientation:broad?0:1
     };
     if(candidate.x-w/2<zone.x-zone.w/2+3||
       candidate.y-h/2<zone.y-zone.h/2+3||
       candidate.x+w/2>zone.x+zone.w/2-3||
       candidate.y+h/2>zone.y+zone.h/2-3)continue;
     if(lane&&Math.abs(candidate.x-lane.x)<(w+lane.w)/2+10&&
       Math.abs(candidate.y-lane.y)<(h+lane.h)/2+10)continue;
     if(overlapsPublicStreetRoad(site,candidate,streetPlan))continue;
     if(protectedPoints.some(p=>Math.abs(p.x-candidate.x)<w/2+23&&
       Math.abs(p.y-candidate.y)<h/2+23))continue;
     if(overlapsSharedAccess(zones,candidate))continue;
     if(intersectsExteriorDoorReserve(doorReserves,candidate)||cover.some(other=>overlaps(other,candidate)))continue;
     if(site.rooms.some(room=>candidate.x+w/2>room.x&&
       candidate.x-w/2<room.x+room.w&&candidate.y+h/2>room.y&&
       candidate.y-h/2<room.y+room.h))continue;
     cover.push(candidate);inserted++;
   }
 }
 // The landscaped perimeter is a sparse, legible set of real objects,
 // not a scatter cloud. Every object goes through the same collision,
 // tactical spawn and protected arrival-lane tests as furnishing.
 for(const zone of placementZones){
   const points=landscapeEdgeCandidates(zone,seed);
   for(const point of points){
     if(cover.length-initialCount>=24)break;
     if(retiredShrub(point.fixture))continue;
     const asset=propDefinition(point.fixture);if(!asset)continue;
     const footprint=landscapePhysicalFootprint(point.fixture,
       asset.width,asset.depth);
     const candidate:Obstacle={x:point.x,y:point.y,
       w:footprint.w,h:footprint.h,fixture:point.fixture,
       low:asset.cover==='low'};
     const {x,y,w,h}=candidate;
     if(x-w/2<zone.x-zone.w/2+9||x+w/2>zone.x+zone.w/2-9||
       y-h/2<zone.y-zone.h/2+9||y+h/2>zone.y+zone.h/2-9)continue;
     if(x-w/2<bounds.minX+17||x+w/2>bounds.maxX-17||
       y-h/2<bounds.minY+22||y+h/2>bounds.maxY-22)continue;
     if(overlapsPublicStreetRoad(site,candidate,streetPlan))continue;
     if(site.rooms.some(room=>x+w/2>room.x&&x-w/2<room.x+room.w&&
       y+h/2>room.y&&y-h/2<room.y+room.h))continue;
     if(protectedPoints.some(p=>Math.abs(p.x-x)<w/2+31&&
       Math.abs(p.y-y)<h/2+31))continue;
     if(doorCenters.some(d=>(d.x-x)**2+(d.y-y)**2<66*66)||
       intersectsExteriorDoorReserve(doorReserves,candidate))continue;
     if(overlapsArrivalLane(site,zone,candidate)||intersectsVehicleParkingReserve(zone,candidate))continue;
     if(TREE_FIXTURES.has(point.fixture)){
       const canopy={...candidate,w:asset.width,h:asset.depth};
       if(site.rooms.some(room=>x+canopy.w/2>room.x-4&&
         x-canopy.w/2<room.x+room.w+4&&
         y+canopy.h/2>room.y-4&&
         y-canopy.h/2<room.y+room.h+4))continue;
       if(overlapsArrivalLane(site,zone,canopy))continue;
     }
     if(overlapsSharedAccess(zones,candidate))continue;
     if(cover.some(o=>overlaps(o,candidate)))continue;
     cover.push(candidate);
   }
 }
 return {...streetSite,exteriorZones:zones,cover};
}
