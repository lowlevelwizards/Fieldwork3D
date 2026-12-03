import type {Site,Room} from '../breach-site.ts';
import type {Obstacle} from '../breach-core.ts';
import {publicPrimaryGroups,publicFixtureLegal} from './public-furnishing.ts';
import {roomContainsPoint} from './room-footprint.ts';
import {fixtureServiceClear} from './fixture-service-clearance.ts';
import {assessUnitContracts} from './unit-contracts.ts';
import {walkingNetwork,networkRoute} from './circulation-network.ts';
import {isPublicArchitecture} from './public-program.ts';
const inside=(r:Room,o:Obstacle)=>o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o);
export function inspectPublicArchitecture(site:Site){
 if(!isPublicArchitecture(site.archetype))return undefined;
 const network=walkingNetwork(site),groups=publicPrimaryGroups(site).map(g=>{
  const role=g.rooms[0].purpose??'',items=site.cover.filter(o=>g.rooms.some(r=>inside(r,o)));
  const missing=g.recipe.slice(0,g.required).filter(a=>!items.some(o=>a.includes(o.fixture??''))).map(a=>a.join('|'));
  const blocked=items.filter(o=>{const r=g.rooms.find(r=>inside(r,o))!;return !fixtureServiceClear(r,o,site.cover)||!publicFixtureLegal(site,r,o,site.cover);}).map(o=>o.fixture??'');
  const pair=role==='office'||role==='cubicles'||role==='reception'?['desk|reception-desk','office-chair']:
    role==='dining'||role==='meeting'?['dining-table|meeting-table','chair|office-chair']:role==='guest'?['bed','nightstand']:role==='exam'||role==='treatment'?['exam-bed','handwash-station|sink']:null;
  const related=pair?items.some(a=>pair[0].split('|').includes(a.fixture??'')&&items.some(b=>pair[1].split('|').includes(b.fixture??'')&&Math.hypot(a.x-b.x,a.y-b.y)<110)):undefined;
  return {role,roomIds:g.rooms.map(r=>r.id),missing,blocked,related};
 });
 const suites=assessUnitContracts(site).filter(u=>u.kind==='motel').map(u=>{
  const suiteGroups=groups.filter(g=>g.roomIds.some(id=>u.roomIds.includes(id)));
  const guest=site.rooms.find(r=>r.unitId===u.unitId&&r.purpose==='guest');
  const bath=site.rooms.find(r=>r.unitId===u.unitId&&r.purpose==='bathroom');
  const access=guest&&bath?networkRoute(network,guest.id,bath.id):null;
  return {...u,usable:!!access&&u.structuralComplete&&suiteGroups.every(g=>!g.missing.length&&!g.blocked.length)};
 });
 const privateRooms=site.rooms.filter(r=>['guest','exam','treatment','bathroom','restroom'].includes(r.purpose??''));
 const crossSuiteLinks=network.links.filter(l=>{
  const a=site.rooms.find(r=>r.id===l.a),b=site.rooms.find(r=>r.id===l.b);
  return !!a?.unitId&&!!b?.unitId&&a.unitId!==b.unitId;
 }).map(l=>l.id);
 const bathPublicLinks=network.links.filter(l=>{
  const a=site.rooms.find(r=>r.id===l.a),b=site.rooms.find(r=>r.id===l.b);
  return !!(a?.unitId&&a.purpose==='bathroom'&&a.unitId!==b?.unitId||b?.unitId&&b.purpose==='bathroom'&&b.unitId!==a?.unitId);
 }).map(l=>l.id);
 const privateThrough=privateRooms.filter(r=>{
  const neighbors=network.links.filter(l=>l.a===r.id||l.b===r.id).map(l=>site.rooms.find(q=>q.id===(l.a===r.id?l.b:l.a)));
  // Separate same-suite bath/sleep links from unrelated public circulation.
  return new Set(neighbors.filter(n=>n&&(!r.unitId||n.unitId!==r.unitId)).map(n=>n!.id)).size>1;
 }).map(r=>r.id);
 return {groups,suites,crossSuiteLinks,bathPublicLinks,privateThrough};
}
