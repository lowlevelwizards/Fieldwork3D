import * as THREE from 'three';
import {newSession} from '../src/breach-game.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {LocalIlluminationReceiver,enableLocalIlluminationMaterial,configureWallIllumination} from '../src/rendering/breach-local-illumination.ts';
export function runLightingFixture(){

  const p=(x,y)=>({x,y}),wall=(x1,y1,x2,y2)=>({a:p(x1,y1),b:p(x2,y2)});
  const site={seed:912,name:'EIE adjoining rooms',layout:'corridor',archetype:'house',condition:'occupied',conditionLevel:12,
   rooms:[{id:'a',kind:'room',purpose:'living',tone:1,x:80,y:80,w:160,h:160},{id:'b',kind:'room',purpose:'storage',tone:1,x:240,y:80,w:160,h:160}],
   roomCount:2,walls:[wall(80,80,400,80),wall(80,240,400,240),wall(80,80,80,240),wall(240,80,240,240),wall(400,80,400,240)],
   cover:[],doors:[],windows:[],enemies:[p(300,160)],spawn:[p(100,160),p(120,160),p(140,160),p(160,160)],entrance:p(60,160),objective:p(320,160),extract:p(460,160),bounds:{minX:0,minY:0,maxX:480,maxY:320}};
  const s=newSession(0,912,'floor-plan','small','hold',site);
  s.lightingMode='day';s.sitePower=environmentPower(site,{mode:'day',power:'supplied'});
  setSiteFixtureSwitch(s,'light:b',false);
  const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(480,320);renderer.setPixelRatio(1);
  const receiver=new LocalIlluminationReceiver(renderer);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x222222);
  scene.add(new THREE.AmbientLight(0xffffff,1.6));
  const camera=new THREE.OrthographicCamera(-240,240,160,-160,.1,1000);
  camera.position.set(240,500,160);camera.up.set(0,0,-1);camera.lookAt(240,0,160);
  const geometry=new THREE.PlaneGeometry(480,320);geometry.rotateX(-Math.PI/2);
  const m=new THREE.MeshStandardMaterial({color:0x999999,roughness:1});
  const toon=new THREE.MeshToonMaterial({color:0x999999});
  if(!enableLocalIlluminationMaterial(m)||!enableLocalIlluminationMaterial(toon))throw Error('Receiver material identity mismatch');
  const floor=new THREE.Mesh(geometry,m);floor.position.set(240,0,160);scene.add(floor);
  const sample=new THREE.WebGLRenderTarget(480,320);
  const read=(x,y)=>{const rgba=new Uint8Array(4);renderer.readRenderTargetPixels(sample,x,319-y,1,1,rgba);return (rgba[0]+rgba[1]+rgba[2])/3;};
  let current=s;
  const draw=()=>{receiver.update(current,true,0);renderer.setRenderTarget(sample);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(scene,camera);};
  draw();const before={lit:read(150,160),dark:read(300,160),outside:read(40,160),boundaryDark:read(245,160)};
  const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;display:grid;place-items:center;background:#222;z-index:99999';host.append(renderer.domElement);document.body.append(host);
  const initial=renderer.domElement.toDataURL();
  setSiteFixtureSwitch(s,'light:a',false);draw();
  const after={lit:read(150,160),dark:read(300,160),outside:read(40,160)};
  floor.material=toon;draw();
  const toonDark=read(150,160);
  floor.visible=false;
  const wallGeometry=new THREE.BoxGeometry(9,50,160);
  const wallMaterial=new THREE.MeshStandardMaterial({color:0x999999});
  configureWallIllumination(wallMaterial,site,wall(80,80,80,240),true);
  enableLocalIlluminationMaterial(wallMaterial);
  const mesh=new THREE.Mesh(wallGeometry,wallMaterial);mesh.position.set(80,25,160);scene.add(mesh);
  const face=(outside)=>{camera.position.set(outside?0:160,25,160);camera.up.set(0,1,0);camera.lookAt(80,25,160);draw();return read(240,160);};
  const outsideDark=face(true),insideDark=face(false);
  setSiteFixtureSwitch(s,'light:a',true);
  const outsideLit=face(true),insideLit=face(false);
  scene.remove(mesh);wallGeometry.dispose();wallMaterial.dispose();
  // Use the very same shader and renderer for the natural-light witness.
  const connected={...site,rooms:site.rooms.map(r=>({...r})),
   walls:[wall(80,80,400,80),wall(80,240,400,240),wall(80,80,80,120),wall(80,200,80,240),
    wall(240,80,240,125),wall(240,195,240,240),wall(400,80,400,240)],
   doors:[{id:'AB',...wall(240,125,240,195),open:false,openFraction:0,openedAt:-1,kind:'hinged',hinge:'a',style:'wood'}],
   windows:[{id:'W',x:80,y:160,width:80,vertical:true}]};
  current=newSession(0,912,'floor-plan','small','hold',connected);
  current.lightingMode='day';current.sitePower=environmentPower(connected,{mode:'day',power:'supplied'});
  setSiteFixtureSwitch(current,'light:a',false);setSiteFixtureSwitch(current,'light:b',false);
  floor.visible=true;floor.material=m;
  camera.position.set(240,500,160);camera.up.set(0,0,-1);camera.lookAt(240,0,160);
  draw();const daylightClosed={windowed:read(210,210),adjacent:read(360,210),outside:read(40,160)};
  current.doors[0].open=true;current.doors[0].openFraction=1;current.seconds+=.25;current.objectRevision++;
  draw();const daylightOpen={windowed:read(210,210),adjacent:read(360,210),outside:read(40,160)};
  const daylightImage=renderer.domElement.toDataURL();
  current.windows[0].covering={family:'curtain',side:1,opening:0,palette:'linen',integrity:1};
  current.seconds+=.25;current.objectRevision++;
  draw();const daylightCovered={windowed:read(210,210),adjacent:read(360,210),outside:read(40,160)};
  const materials=renderer.info.programs?.length??0;
  receiver.dispose();geometry.dispose();m.dispose();toon.dispose();sample.dispose();renderer.dispose();host.remove();
  return {before,after,toonDark,materials,initial,outsideDark,insideDark,outsideLit,insideLit,daylightClosed,daylightOpen,daylightCovered,daylightImage};
}
