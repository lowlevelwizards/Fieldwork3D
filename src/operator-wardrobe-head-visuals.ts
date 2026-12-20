/** Procedural wardrobe accessories. Cosmetics only: no anatomy, hitboxes,
 * vision cones, weapon contacts, sound or protection stats are changed.
 * One group per model family, toggled at pose time and never reallocated.
 */
import * as THREE from 'three';
import type {PoliceVisorOptions} from './operator-police-visor-policy.ts';
import {createM56Extras,updateM56Extras,type M56Extras} from './operator-ddr-m56-visuals.ts';
import type {M56Options} from './operator-ddr-m56-policy.ts';
import {createM1HelmetCoverLayers,updateM1HelmetCoverLayers,
 type M1HelmetCoverLayers} from './operator-helmet-cover-visuals.ts';
import type {HelmetCoverConfig} from './operator-helmet-cover-policy.ts';
import {createM1RetentionLayers,updateM1RetentionLayers,type M1RetentionLayers}
 from './operator-m1-retention.ts';
import {createSsh40RetentionLayers,updateSsh40RetentionLayers,type Ssh40RetentionLayers}
 from './operator-ssh40-retention.ts';
import {createModernHelmetCoverLayers,updateModernHelmetCoverLayers,
 type ModernHelmetCoverLayers} from './operator-helmet-cover-geometry.ts';
import {isH1ModernHelmet,type HelmetSetupV1} from './operator-helmet-setup-policy.ts';
import {resolveEffectiveHelmetAppearance} from './operator-helmet-effective-appearance.ts';
import {resolveHelmetFieldColor,type HelmetFieldOptions} from './operator-helmet-field-policy.ts';
import {createHelmetFieldLayers,updateHelmetFieldLayers,type HelmetFieldLayers} from './operator-helmet-field-visuals.ts';
import {headwearSolidHex} from './operator-headwear-colors.ts';
import type {HeadwearCamoId} from './operator-headwear-camo.ts';
import {createPasgtCoverLayers,updatePasgtCoverLayers,type PasgtCoverLayers}
 from './operator-pasgt-cover-visuals.ts';
import {type PasgtDetails} from './operator-pasgt-cover-policy.ts';
import {mapBoxPixelUV} from './rendering/pixel-materials.ts';
import {bakeGearGeometryAO} from './operator-baked-gear-ao.ts';
import {consolidateVisualGroup} from './operator-visual-mesh-merge.ts';
import {createHeadwearSilhouette,ACH_MICH_SHELLS} from './operator-headwear-silhouettes.ts';
import {createAchMichDetails,updateAchMichDetails,type AchMichDetailLayers}
 from './operator-ach-mich-details.ts';
import {createD2Balaclava} from './operator-d2-fabric-visuals.ts';
import {createD2ShemaghMode,shemaghWeaveTexture} from './operator-d2-shemagh-v2.ts';
import {resolvedShemaghColor} from './operator-shemagh-palette.ts';
import {createD2FabricWrap} from './operator-d2-fabric-wraps.ts';
import {createCanonicalAttachment} from './operator-axis-convention.ts';
import {createD2Glasses} from './operator-d2-eyewear-visuals.ts';
import {createD2Goggles} from './operator-d2-goggle-visuals.ts';
import {fittedEyeOffset} from './operator-d2-eyewear-fit.ts';
import {createD2Mask} from './operator-d2-mask-visuals.ts';
import {D2_FACE_SOLID_COLORS,D2_FRAME_COLORS,D2_LENS_MATERIALS,D2_MASK_COLORS,
 resolveD2HeadAssembly,type D2FaceSolid,type D2AccessoryOptions,type D2MaskSolid} from './operator-head-accessory-catalog.ts';
import {createHeadwearDetailMaterial} from './operator-headwear-materials.ts';
import type {HeadSilhouetteId} from './operator-headwear-silhouettes.ts';
import type {WardrobeOptions,WardrobeSlot} from './operator-wardrobe-data.ts';
import {HEADSET_IDS,headsetRailAvailable} from './operator-headset-catalog.ts';
import {createHeadsetArt,fitHeadsetArt} from './operator-headset-visuals.ts';
type Model=Record<string,THREE.Group>;
export type WardrobeHeadLayers={
 headwear:Model;facewear:Model;eyewear:Model;headset:Model;
 headwearMaterials:Record<string,THREE.MeshStandardMaterial>;
 faceFabric:THREE.MeshStandardMaterial;
 faceFabricDefaultHex:number;
 shemaghFabric:THREE.MeshStandardMaterial;
 eyewearFrame:THREE.MeshStandardMaterial;
 eyewearLens:THREE.MeshStandardMaterial;
 eyewearStrap:THREE.MeshStandardMaterial;
 maskRubber:THREE.MeshStandardMaterial;
 /** Deferred only in battlefield rigs; Studio and Labs remain eager. */
 deferredEyewear:Record<string,()=>void>;
 deferredHeadwear:Record<string,()=>void>;
 deferredFacewear:Record<string,()=>void>;
 deferredHeadset:Record<string,()=>void>;
 headsetArt:Partial<Record<typeof HEADSET_IDS[number],ReturnType<typeof createHeadsetArt>>>;
 shemaghChest?:THREE.Mesh;
 shemaghCompactChest?:THREE.Mesh;
 twoHoleMouthCover?:THREE.Group;
 m1Cover?:M1HelmetCoverLayers;
 m1Retention?:M1RetentionLayers;
 ssh40Retention?:Ssh40RetentionLayers;
 m56Extras?:M56Extras;
 modernCovers:Record<string,ModernHelmetCoverLayers>;
 achMich:Record<string,AchMichDetailLayers>;
 helmetField:Record<string,HelmetFieldLayers>;
 pasgtCover?:PasgtCoverLayers;
};
const cube=(g:THREE.Group,m:THREE.Material,
 x:number,y:number,z:number,w:number,h:number,d:number)=>{
 const geometry=mapBoxPixelUV(new THREE.BoxGeometry(w,h,d),w,h,d);
 bakeGearGeometryAO(geometry,m);
 const mesh=new THREE.Mesh(geometry,m);
 mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;
 g.add(mesh);return mesh;
};
const group=(parent:THREE.Group)=>{const g=new THREE.Group();parent.add(g);return g;};
export function createWardrobeHeadLayers(head:THREE.Group,
 canonicalHead:THREE.Group,_cloth:THREE.Material,
 vest:THREE.Material,dark:THREE.Material,_skin:THREE.Material,
 lazyAccessories=false,chest?:THREE.Group):WardrobeHeadLayers{
 const headwear:Model={},facewear:Model={},eyewear:Model={},headset:Model={};
 const deferredHeadwear:Record<string,()=>void>={};
 const deferredFacewear:Record<string,()=>void>={};
 const deferredHeadset:Record<string,()=>void>={};
 let layersRef:WardrobeHeadLayers|null=null;
 let shemaghChest:THREE.Mesh|undefined;
 let shemaghCompactChest:THREE.Mesh|undefined;
 let m1Cover:M1HelmetCoverLayers|undefined;
 let m1Retention:M1RetentionLayers|undefined;
 let ssh40Retention:Ssh40RetentionLayers|undefined;
 let m56Extras:M56Extras|undefined;
 let pasgtCover:PasgtCoverLayers|undefined;
 const modernCovers:Record<string,ModernHelmetCoverLayers>={};
 const achMich:Record<string,AchMichDetailLayers>={};
 const helmetField:Record<string,HelmetFieldLayers>={};
 const addModernCover=(model:THREE.Group,id:string,shell:string)=>{
  modernCovers[id]=createModernHelmetCoverLayers(model,shell);
 };
 // A dedicated face textile material ensures color edits never recolor helmets,
 // uniform sleeves, straps or unrelated body pieces.
 // The connected D2 shells do not carry garment atlas UVs or baked
 // garment vertex colors. Inheriting the torso's textured/AO shader
 // multiplies the independently chosen face dye by unrelated fabric data.
 const faceFabric=new THREE.MeshStandardMaterial({color:0x515b50,roughness:1,flatShading:true,vertexColors:false});
 // Masks/wraps, scarf folds and goggle webbing receive the soft edge;
 // lenses, rubber, metal shell hardware and translucent faces do not.
 faceFabric.userData.fieldworkStudioSoftGear=true;
 const faceFabricDefaultHex=faceFabric.color.getHex();
 const shemaghFabric=faceFabric.clone();
 shemaghFabric.color.setHex(0xffffff);
 const eyewearFrame=new THREE.MeshStandardMaterial({color:0x24282b,
  roughness:.68,metalness:.03,flatShading:true});
 const eyewearLens=new THREE.MeshStandardMaterial({
  color:D2_LENS_MATERIALS.clear.hex,
  opacity:D2_LENS_MATERIALS.clear.opacity,transparent:true,depthWrite:false,
  roughness:.25,metalness:.05,side:THREE.DoubleSide});
 const eyewearStrap=new THREE.MeshStandardMaterial({color:0x323936,
  roughness:.90,flatShading:true});
 eyewearStrap.userData.fieldworkStudioSoftGear=true;
 const maskRubber=new THREE.MeshStandardMaterial({color:0x2b302e,
  roughness:.93,flatShading:true});
 const maskHardware=new THREE.MeshStandardMaterial({color:0x242c2b,
  roughness:.74,flatShading:true});
 const maskFilters=new THREE.MeshStandardMaterial({color:0x61685f,
  roughness:.84,flatShading:true});
 const maskLens=new THREE.MeshStandardMaterial({color:0x526760,
  transparent:false,opacity:1,depthWrite:true,roughness:.63,
  flatShading:true,side:THREE.DoubleSide});
 const maskMaterials={rubber:maskRubber,hardware:maskHardware,
  filters:maskFilters,lens:maskLens};
 // Each approved silhouette keeps its geometry, but now owns a neutral
 // recolorable material. Material detail never produces coplanar geometry.
 const headwearMaterials:Record<string,THREE.MeshStandardMaterial>={};
 const detail=(id:HeadSilhouetteId,key:string=id)=>{
  const material=createHeadwearDetailMaterial(id);
  if(['patrol-cap','beret','boonie','beanie'].includes(id))
   material.userData.fieldworkStudioSoftGear=true;
  headwearMaterials[key]=material;
  return material;
 };
 const g=(set:Model,id:string,canonical=false)=>{
  const model=group(canonical?canonicalHead:head);
  model.visible=false;set[id]=model;return model;
 };
 const defer=(registry:Record<string,()=>void>,id:string,model:THREE.Group,
  build:()=>void)=>{
  if(lazyAccessories)registry[id]=()=>{
   build();consolidateVisualGroup(model);delete registry[id];
  };
  else build();
 };
 const headModel=(id:string,canonical:boolean,build:(model:THREE.Group)=>void)=>{
  const model=g(headwear,id,canonical);
  defer(deferredHeadwear,id,model,()=>build(model));
  return model;
 };
 // Stage 1 silhouette prototypes live in -Z forward head space.
 headModel('patrol-cap',true,cap=>cap.add(
  createHeadwearSilhouette('patrol-cap',detail('patrol-cap'))));
 headModel('beret',true,cap=>cap.add(createHeadwearSilhouette('beret',detail('beret'))));
 // Stage 1G–1J: these already exist in the wardrobe catalog. Replace
 // their older multi-cube placeholders with the same canonical, unified
 // silhouette system as the approved ACH and high-cut.
 for(const id of ['boonie','beanie','pasgt','soviet-steel'] as const)
  headModel(id,true,cap=>{
   cap.add(createHeadwearSilhouette(id,detail(id)));
   if(id==='soviet-steel'){
    ssh40Retention=createSsh40RetentionLayers(cap);
    if(layersRef)layersRef.ssh40Retention=ssh40Retention;
   }
   if(id==='pasgt'){
    pasgtCover=createPasgtCoverLayers(cap);
    helmetField.pasgt=createHelmetFieldLayers(cap,'pasgt');
    if(layersRef)layersRef.pasgtCover=pasgtCover;
   }
  });
 headModel('ddr-m56',true,model=>{
  model.add(createHeadwearSilhouette('ddr-m56',detail('ddr-m56')));
  m56Extras=createM56Extras(model,dark);
  if(layersRef)layersRef.m56Extras=m56Extras;
 });
 headModel('m1-steel',true,model=>{
  model.add(createHeadwearSilhouette('m1-steel',detail('m1-steel')));
  m1Cover=createM1HelmetCoverLayers(model);
  m1Retention=createM1RetentionLayers(model);
  if(layersRef){layersRef.m1Cover=m1Cover;layersRef.m1Retention=m1Retention;}
 });
 const helmet=(id:string,size:number,cut:number,rail:boolean)=>{
  headModel(id,false,model=>{
   cube(model,vest,-.5,6.85,0,size,2.45,size);
   cube(model,vest,-1.0,8.2,0,size-1.3,.3,size-1.1);
   cube(model,dark,3.85,5.9,0,.55,.7,size-.2);
   for(const side of [-1,1]){
    if(cut<2)cube(model,vest,-2.4,4.45,side*(size/2-.15),3.7,2.6,.78);
    if(rail)cube(model,dark,-1.1,6.0,side*(size/2+.22),4.1,.55,.35);
   }
   if(rail)cube(model,dark,2.0,8.52,0,1.4,.4,2.0);
  });
 };
 const addInwardBacking=(shell:THREE.Group)=>{
  const painted=shell.children.find((v):v is THREE.Mesh=>v instanceof THREE.Mesh);
  if(!painted)return;
  const liner=new THREE.Mesh(painted.geometry,new THREE.MeshBasicMaterial({
   color:0x343c35,side:THREE.BackSide
  }));
  liner.name='ach-mich-covered-interior';liner.userData.achMichInterior=true;
  liner.castShadow=false;liner.receiveShadow=false;liner.visible=false;
  shell.add(liner);
 };
 headModel('ach',true,model=>{
  const shell=createHeadwearSilhouette('ach',detail('ach'));
  shell.userData.achMichBareShell=true;addInwardBacking(shell);model.add(shell);
  addModernCover(model,'ach','ach');
  achMich.ach=createAchMichDetails(model,'ach');
  helmetField.ach=createHelmetFieldLayers(model,'ach');
 });
 for(const id of ['mich-2001','mich-2002'] as const)
  headModel(id,true,model=>{
   const shell=createHeadwearSilhouette(id,detail(id));
   if((ACH_MICH_SHELLS as readonly string[]).includes(id))
    {shell.userData.achMichBareShell=true;addInwardBacking(shell);}
   model.add(shell);
   addModernCover(model,id,id);
   if((ACH_MICH_SHELLS as readonly string[]).includes(id))
    achMich[id]=createAchMichDetails(model,id);
   if((ACH_MICH_SHELLS as readonly string[]).includes(id))
    helmetField[id]=createHelmetFieldLayers(model,id);
  });
 helmet('bump-helmet',9.1,2,true);
 // D2-A1: fitted canonical -Z fabric shells with real skin-revealing apertures.
 let twoHoleMouthCover:THREE.Group|undefined;
 for(const id of ['balaclava-one','balaclava-three','balaclava-open'] as const){
  const model=g(facewear,id,true);
  defer(deferredFacewear,id,model,()=>{
   const fabricModel=createD2Balaclava(id,faceFabric);
   model.add(fabricModel);
   if(id==='balaclava-three'){
    twoHoleMouthCover=fabricModel.getObjectByName('d2-two-hole-mouth-cover') as THREE.Group;
    if(layersRef)layersRef.twoHoleMouthCover=twoHoleMouthCover;
   }
  });
 }
 // D2-A2: one model per wrap family, with physically distinct prebuilt modes.
 for(const id of ['gaiter','shemagh','bandana'] as const){
  const model=g(facewear,id,true);
  defer(deferredFacewear,id,model,()=>{
   if(id==='shemagh')shemaghFabric.map=shemaghWeaveTexture();
   const wrap=createD2FabricWrap(id,id==='shemagh'?shemaghFabric:faceFabric);
   model.add(wrap);
   // The long drape lies across the torso. Looking sideways must never
   // swing it through the upper chest or the shoulder straps.
   if(id==='shemagh'&&chest){
    const canonicalChest=createCanonicalAttachment(chest);
    canonicalChest.position.copy(head.position);
    const draped=wrap.children[0].children[0] as THREE.Mesh;
    const compact=createD2ShemaghMode('draped',shemaghFabric,true).children[0] as THREE.Mesh;
    const start=compact.userData.shoulderFoldStart;
    compact.geometry.setDrawRange(start,compact.geometry.getAttribute('position').count-start);
    compact.visible=false;
    canonicalChest.add(draped,compact);
    if(layersRef)layersRef.shemaghCompactChest=compact;
    else shemaghCompactChest=compact;
    draped.visible=false;
    if(layersRef)layersRef.shemaghChest=draped;
    else shemaghChest=draped;
   }
  });
 }
 // The retired scarf ID is migrated in readWardrobe; never show a duplicate.
 // D2-C1: replace the old flat lower-face placeholder with two real shells.
 for(const id of ['half-mask','respirator-half','gas-gp5','gas-m17',
                  'gas-m40','gas-m50'] as const){
  const model=g(facewear,id,true);
  defer(deferredFacewear,id,model,()=>model.add(createD2Mask(id,maskMaterials)));
 }
 // All seven eyewear families were previously built for every soldier,
 // including bare-eyed soldiers and enemies nobody has ever observed.
 // Battlefield actors defer those solid housings until actually equipped;
 // Studio, Lab and default callers keep fully eager previews.
 const deferredEyewear:Record<string,()=>void>={};
 const addEyewear=(id:string,build:()=>THREE.Group)=>{
  const model=g(eyewear,id,true);
  if(lazyAccessories)deferredEyewear[id]=()=>{
   model.add(build());delete deferredEyewear[id];
  };
  else model.add(build());
 };
 for(const id of ['glasses-standard','glasses-aviator',
                   'glasses-wrap','glasses-shield'] as const)
  addEyewear(id,()=>createD2Glasses(id,eyewearFrame,eyewearLens));
 for(const id of ['goggles-low','goggles-field','goggles-retro'] as const)
  addEyewear(id,()=>createD2Goggles(id,eyewearFrame,eyewearLens,eyewearStrap));
 const headsetArt:WardrobeHeadLayers['headsetArt']={};
 for(const id of HEADSET_IDS){
  const model=g(headset,id,true);
  defer(deferredHeadset,id,model,()=>{
   const built=createHeadsetArt(id);
   headsetArt[id]=built;model.add(built.art);
  });
 }
 // Consolidate only static meshes; hidden families still incur no draw calls.
 for(const set of [headwear,facewear,eyewear,headset])
  for(const model of Object.values(set))consolidateVisualGroup(model);
 const layers:WardrobeHeadLayers={headwear,facewear,eyewear,headset,headwearMaterials,
  faceFabric,faceFabricDefaultHex,shemaghFabric,eyewearFrame,eyewearLens,shemaghChest,shemaghCompactChest,
  eyewearStrap,maskRubber,deferredEyewear,deferredHeadwear,
  deferredFacewear,deferredHeadset,headsetArt,twoHoleMouthCover,m1Cover,m1Retention,
  ssh40Retention,m56Extras,
  modernCovers,achMich,pasgtCover,helmetField};
 layersRef=layers;return layers;
}
export function updateWardrobeHeadLayers(layers:WardrobeHeadLayers,
 headwear:string,facewear:string,eyewear:string,headset:string,
 d2FaceMode?:string,faceSolid?:D2FaceSolid,d2Eye?:D2AccessoryOptions,
 maskColor?:D2MaskSolid,beretDrape:'left'|'right'='right',
 helmetCover?:HelmetCoverConfig&M56Options&PoliceVisorOptions&{
  helmetSetup?:HelmetSetupV1;headwearCamo?:HeadwearCamoId;
  pasgtDetails?:PasgtDetails;helmetField?:HelmetFieldOptions;
  headwearColor?:string;shemaghColor?:WardrobeOptions['shemaghColor'];
  headsetColor?:WardrobeOptions['headsetColor'];headsetMount?:WardrobeOptions['headsetMount'];
 },camoIdentity='',coverRoll=0,nvgPresent=false,nvgDeployed=false,nvgDual=false){
 // Update the already allocated material; do not recreate meshes or geometry.
 layers.faceFabric.color.setHex(faceSolid?
  D2_FACE_SOLID_COLORS[faceSolid].hex:layers.faceFabricDefaultHex);
 layers.shemaghFabric.color.setHex(0xffffff);
 layers.maskRubber.color.setHex(D2_MASK_COLORS[maskColor??'black'].hex);
 const frame=D2_FRAME_COLORS[d2Eye?.eyeFrame??'black'];
 const tint=D2_LENS_MATERIALS[d2Eye?.eyeTint??'clear'];
 layers.eyewearFrame.color.setHex(frame.hex);
 layers.eyewearLens.color.setHex(tint.hex);
 layers.eyewearLens.opacity=tint.opacity;
 // Only the lens material makes the glass visible; no generic glint mesh.
 layers.eyewearLens.metalness=d2Eye?.eyeTint==='mirrored'?.48:.04;
 layers.eyewearLens.roughness=d2Eye?.eyeTint==='mirrored'?.33:.68;
 const assembly=resolveD2HeadAssembly({facewear,eyewear,headwear,headset,
  options:d2Eye,fabricMode:d2FaceMode});
 // The beret's asymmetrical crown remains one approved model, mirrored at
 // the whole-shape level. No mirrored badge glyph or spare geometry.
 const beret=layers.headwear.beret;
 if(beret)beret.scale.x=beretDrape==='left'?-1:1;
 // Only the worn accessories are built on battlefield rigs. Studio and
 // operator labs remain eager; switching a style builds it just once.
 layers.deferredHeadwear[assembly.headwear]?.();
 const shell=assembly.headwear;
 const helmet=resolveEffectiveHelmetAppearance({
  shell,helmetSetup:helmetCover?.helmetSetup,helmetField:helmetCover?.helmetField,
  pasgtDetails:helmetCover?.pasgtDetails,headwearCamo:helmetCover?.headwearCamo,
  headset:assembly.headset,eyewear:assembly.eyewear,facewear:assembly.facewear
 });
 const fieldActive=helmet.fieldActive,fieldState=helmet.field;
 let shellCovered=false;
 if(shell==='pasgt'&&layers.pasgtCover){
  shellCovered=helmet.cover;
  updatePasgtCoverLayers(layers.pasgtCover,helmet.cover,
   helmet.pasgt!,
   helmetCover?.headwearCamo,camoIdentity,coverRoll,
   !['half-mask','respirator-half','gas-gp5','gas-m17',
     'gas-m40','gas-m50','shemagh','bandana'].includes(assembly.facewear));
 }
 if(shell==='pasgt'&&layers.pasgtCover){
  const old=layers.pasgtCover.field;
  if(fieldActive)old.retention.visible=fieldState.fastened&&old.retention.visible;
  // Undo or reset must restore the original field-dress dyes as well.
  old.bandMaterial.color.setHex(fieldActive?
   resolveHelmetFieldColor(fieldState.bandColor,
    headwearSolidHex(shell,helmetCover?.headwearColor)??0x65705d,true):0x5a6650);
  old.webbingMaterial.color.setHex(fieldActive?
   resolveHelmetFieldColor(fieldState.webbingColor,
    headwearSolidHex(shell,helmetCover?.headwearColor)??0x65705d,true):0x58644e);
 }
 const modern=layers.modernCovers[assembly.headwear];
 if(modern&&isH1ModernHelmet(shell)){
  shellCovered=helmet.cover;
  updateModernHelmetCoverLayers(modern,shell,helmet.setup,
   helmetCover?.headwearCamo,camoIdentity,coverRoll);
  const details=layers.achMich[assembly.headwear];
  if(details){
   // H5.7: A fabric cover does NOT replace the protective shell. Keep the
   // actual solid exterior visible in both modes; the outer drape is fitted
   // proud of it. Only the inset underside liner changes with cover state.
   const hardShell=layers.headwear[assembly.headwear]?.children.find(
    child=>child.userData.achMichBareShell);
   if(hardShell){
    for(const child of hardShell.children){
     if(child instanceof THREE.Mesh)
      child.visible=child.userData.achMichInterior===true?
       shellCovered:true;
    }
   }
   updateAchMichDetails(details,shellCovered,
    (!fieldActive||fieldState.fastened)&&
    !['half-mask','respirator-half','gas-gp5','gas-m17','gas-m40',
      'gas-m50','shemagh','bandana'].includes(assembly.facewear));
   details.webbingMaterial.color.setHex(fieldActive?
    resolveHelmetFieldColor(fieldState.webbingColor,
     headwearSolidHex(shell,helmetCover?.headwearColor)??0x65705d):0x59654f);
  }

 }
 if(shell==='m1-steel')
  shellCovered=!!helmetCover?.helmetCover&&helmetCover.helmetCover!=='none';
 if(layers.m1Cover)updateM1HelmetCoverLayers(layers.m1Cover,
  assembly.headwear==='m1-steel'?helmetCover:undefined,camoIdentity,coverRoll);
 if(layers.m1Retention)updateM1RetentionLayers(layers.m1Retention,
  helmetCover?.m1Chinstrap,assembly.facewear);
 if(layers.ssh40Retention)updateSsh40RetentionLayers(layers.ssh40Retention,
  helmetCover?.ssh40Chinstrap,assembly.facewear);
 if(layers.m56Extras)updateM56Extras(layers.m56Extras,
  assembly.headwear==='ddr-m56'?helmetCover:undefined);
 layers.deferredFacewear[facewear]?.();
 if(facewear==='shemagh'){
  layers.shemaghFabric.map=shemaghWeaveTexture(resolvedShemaghColor(helmetCover?.shemaghColor,faceSolid));
 }
 layers.deferredHeadset[assembly.headset]?.();
 const headsetId=HEADSET_IDS.find(id=>id===assembly.headset);
 const art=headsetId&&layers.headsetArt[headsetId];
 if(art&&headsetId)fitHeadsetArt(art,headsetId,helmetCover?.headsetColor,shell,
  helmetCover?.headsetMount==='rail'&&headsetRailAvailable(shell,helmetCover?.helmetField),helmet.cover);

 layers.deferredEyewear[assembly.eyewear]?.();
 const choices:{slot:WardrobeSlot;map:Model;id:string}[]=[
  {slot:'headwear',map:layers.headwear,id:assembly.headwear},
  {slot:'facewear',map:layers.facewear,id:facewear},
  {slot:'eyewear',map:layers.eyewear,id:assembly.eyewear},
  {slot:'headset',map:layers.headset,id:assembly.headset}
 ];
 for(const {map,id} of choices)
  for(const [style,model] of Object.entries(map))model.visible=style===id;
 // R7.11: exactly the authored *bare shell* material may receive a white
 // Studio contour. Never outline the cover fabric, camo scrim, ear pads,
 // retention straps or helmet hardware. Update this after cover resolution so
 // changing fitted/loose/none instantly alters the preview without saving art.
 const bareShellIds=new Set([
  'ach','pasgt','mich-2001','mich-2002','m1-steel','soviet-steel',
  'ddr-m56'
 ]);
 const activeHeadwear=layers.headwear[assembly.headwear];
 const fieldLayers=layers.helmetField[assembly.headwear];
 if(fieldLayers){
  updateHelmetFieldLayers(fieldLayers,fieldState,
   headwearSolidHex(shell,helmetCover?.headwearColor)??0x65705d,
   shellCovered,assembly.eyewear,true,nvgPresent,nvgDeployed,nvgDual);
  if(!fieldActive)for(const g of Object.values(fieldLayers.modules))g.visible=false;
  if(['gas-gp5','gas-m17','gas-m40','gas-m50'].includes(assembly.facewear))
   fieldLayers.modules.unfastened.visible=false;
 }
 if(activeHeadwear){
  activeHeadwear.rotation.x=fieldActive?
   fieldState.tilt==='forward'?-.065:fieldState.tilt==='rear'?.055:-.012:0;
  const shellMat=layers.headwearMaterials[assembly.headwear];
  activeHeadwear.userData.fieldworkStudioBareShellMaterial=
   bareShellIds.has(assembly.headwear)&&!shellCovered&&shellMat?
    shellMat:null;
 }
 // A persistent option of the same balaclava, never a separate wardrobe card.
 if(layers.twoHoleMouthCover)
  layers.twoHoleMouthCover.visible=facewear==='balaclava-three'&&d2FaceMode==='two-hole';
 const standard=layers.eyewear['glasses-standard']?.children.find(x=>x.userData.modelAxes);
 if(standard){
  const wanted=d2Eye?.eyeMode??'rectangular';
  for(const shape of standard.children)
   shape.visible=shape.userData.d2EyeVariant===wanted;
 }
 // Fit the actual selected eyewear below the current headwear brow.
 // Geometry, materials, pose children and saved styles remain unchanged.
 const selectedEye=layers.eyewear[assembly.eyewear]?.children.find(
  child=>child.userData.modelAxes);
 if(selectedEye){
  const fit=fittedEyeOffset(assembly.headwear,
   Number(selectedEye.userData.d2EyeFitTop)||4.78,assembly.eyewear);
  if(assembly.eyewear.startsWith('goggles-')){
   selectedEye.position.set(0,0,0);
   for(const pose of selectedEye.children){
    const base=pose.userData.d2DefaultPosition as THREE.Vector3|undefined;
    if(!base)continue;
    pose.position.copy(base);
    if(pose.userData.d2GogglePlacement==='eyes'){
     pose.position.y+=fit.y;
     pose.position.z+=fit.z;
    }
   }
  }else selectedEye.position.set(0,fit.y,fit.z);
 }
 // Variant meshes stay allocated and mutually exclusive while the mask changes.
 for(const id of ['half-mask','respirator-half'] as const){
  const model=layers.facewear[id]?.children.find(x=>x.userData.modelAxes);
  if(!model)continue;
  const defaultMode=id==='half-mask'?'solid':'twin-filter';
  const valid=id==='half-mask'?['solid','mesh']:['twin-filter','compact-filter'];
  const mode=facewear===id&&d2FaceMode&&valid.includes(d2FaceMode)?
   d2FaceMode:defaultMode;
  for(const state of model.children)
   state.visible=state.userData.d2MaskMode===mode;
 }
 for(const id of ['goggles-low','goggles-field','goggles-retro'] as const){
  const model=layers.eyewear[id]?.children.find(x=>x.userData.modelAxes);
  if(!model)continue;
  for(const pose of model.children)
   pose.visible=pose.userData.d2GogglePlacement===assembly.eyewearPlacement;
 }
 // Only one wear state of each wrap is visible. Inactive models stay hidden.
 for(const id of ['gaiter','shemagh','bandana'] as const){
  const wrap=layers.facewear[id]?.children.find(child=>child.userData.modelAxes);
  if(!wrap)continue;
  const fallback=id==='gaiter'?'nose':id==='shemagh'?'draped':'raised';
  const supported=id==='gaiter'?['lowered','mouth','nose']:
   id==='shemagh'?['draped','face-wrap','head-wrap']:['raised','lowered'];
  const desired=facewear===id&&d2FaceMode&&supported.includes(d2FaceMode)?
   d2FaceMode:fallback;
  for(const state of wrap.children)
   state.visible=state.userData.d2WrapMode===desired;
  if(id==='shemagh'&&layers.shemaghChest){
   const drape=layers.shemaghChest;
   const compact=layers.shemaghCompactChest;
   drape.visible=assembly.facewear===id&&desired!=='head-wrap';
   if(compact)compact.visible=assembly.facewear===id&&desired==='head-wrap';
   // In either raised mode the lifted cloth replaces the standing collar.
   // Both versions retain the same shoulder fold; only the full wrap has a shorter point.
   const start=desired==='draped'?0:drape.userData.shoulderFoldStart;
   if(drape.geometry.drawRange.start!==start)
    drape.geometry.setDrawRange(start,drape.geometry.getAttribute('position').count-start);
  }
 }
}
