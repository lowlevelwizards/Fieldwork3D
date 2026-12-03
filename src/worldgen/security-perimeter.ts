/** Physical chain-link fence sections joined by an operable mesh gate.
 * Emitted only where a valid exterior zone has uninterrupted safe frontage.
 */
import type {Site} from '../breach-site.ts';
import type {Obstacle,Pt,Door} from '../breach-core.ts';
import {auditTacticalMobility} from './tactical-mobility-audit.ts';
import {propDefinition} from './asset-catalog.ts';
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export function addSecurityPerimeter(site:Site,seed:number):Site{
 if(!['house','townhouse','garage','warehouse','utility'].includes(site.archetype??''))return site;
 const zone=site.exteriorZones?.find(z=>z.id==='rear-property')??null;
 if(!zone)return site;
 const horizontal=zone.w>=zone.h,span=horizontal?zone.w:zone.h;
 if(span<222)return site;
 const fixture=site.archetype==='warehouse'?'chain-link-fence':
   site.archetype==='utility'||site.archetype==='townhouse'?'iron-fence':'privacy-fence';
 const width=propDefinition(fixture)?.width??80;
 const build=(x:number,y:number):Site|null=>{
 const positions=horizontal?[
  {x:x-(48+width)/2,y},{x:x+(48+width)/2,y}
 ]:[{x,y:y-(48+width)/2},{x,y:y+(48+width)/2}];
 const sections:Obstacle[]=positions.map(p=>({
  ...p,w:horizontal?width:5,h:horizontal?5:width,
  low:false,fixture,material:fixture==='privacy-fence'?'hardwood':'sheet-metal'
 }));
 const gate:Door={
  id:'PROPERTY-GATE',a:horizontal?{x:x-24,y}:{x,y:y-24},
  b:horizontal?{x:x+24,y}:{x,y:y+24},
  kind:'hinged',style:fixture==='privacy-fence'?'wood':'mesh-gate',hinge:'a',swing:-1,
  open:false,openedAt:-1,latchIntegrity:1.5,frameIntegrity:3.2
 };
 const bounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 const obstacles=[...sections,{x,y,w:horizontal?48:5,h:horizontal?5:48}];
 if(obstacles.some(o=>o.x-o.w/2<bounds.minX+14||o.x+o.w/2>bounds.maxX-14||
    o.y-o.h/2<bounds.minY+14||o.y+o.h/2>bounds.maxY-14))return null;
 const protectedPoints=[...site.spawn,...site.enemies,site.objective,site.extract,site.entrance];
 if(obstacles.some(o=>protectedPoints.some(p=>Math.abs(p.x-o.x)<o.w/2+32&&
    Math.abs(p.y-o.y)<o.h/2+32)))return null;
 if(sections.some(o=>site.cover.some(c=>
    Math.abs(c.x-o.x)<(c.w+o.w)/2+5&&Math.abs(c.y-o.y)<(c.h+o.h)/2+5)))return null;
 if(site.doors.some(d=>dist({x,y},{x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2})<76))return null;
 return {...site,cover:[...site.cover,...sections],doors:[...site.doors,gate]};
 };
 if(site.circulationDesign!==1)return build(zone.x,zone.y)??site;
 // An optional security installation must have a useful opening on both
 // sides. Try a handful of placements within the real property zone.
 const offset=Math.min(44,Math.max(0,(span-2*width-48)/2-8));
 const hard=(s:Site)=>auditTacticalMobility(s,s.doors.length).issues.filter(i=>i.kind==='blocked-flow'||i.kind==='blocked-approach'||i.kind==='pinched-threshold');
 const existingIssues=new Set(hard(site).map(i=>JSON.stringify(i)));
 for(const shift of [0,offset,-offset,offset/2,-offset/2]){
  const candidate=build(zone.x+(horizontal?shift:0),zone.y+(horizontal?0:shift));
  if(!candidate)continue;
  const gate=candidate.doors.at(-1)!;
  for(const swing of [-1,1] as const){
   const door={...gate,swing};
   const audit=auditTacticalMobility({...candidate,doors:[door]});
   if(audit.blockedApproaches||audit.blockedFlow||audit.pinchedThresholds||audit.blockedSwings)continue;
   const installed={...candidate,doors:[...site.doors,door]};
   if(hard(installed).some(i=>!existingIssues.has(JSON.stringify(i))))continue;
   return installed;
  }
 }
 // No legitimate placement: leave the optional installation absent rather
 // than emit a gate whose actual route is blocked. Never delete other props.
 void seed;
 return site;
}
