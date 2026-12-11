/** Actual WebGL shader and powered-room pixel witness; not a real-device benchmark. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:4298',out='artifacts/eie-lighting';
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4298','--strictPort'],{stdio:'ignore'});
let browser;
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/index.html')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready,'Vite did not start');
 browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram|GL_INVALID/i.test(m.text()))errors.push(m.text());});
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
 const result=await page.evaluate(async()=>{
  const THREE=await import('/node_modules/three/build/three.module.js');
  const {newSession}=await import('/src/breach-game.ts');
  const {environmentPower}=await import('/src/equipment-operation-environment.ts');
  const {setSiteFixtureSwitch}=await import('/src/equipment-site-power.ts');
  const {LocalIlluminationReceiver,enableLocalIlluminationMaterial,configureWallIllumination}=await import('/src/rendering/breach-local-illumination.ts');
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
  const draw=()=>{receiver.update(s,true,0);renderer.setRenderTarget(sample);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(scene,camera);};
  draw();const before={lit:read(150,160),dark:read(300,160),outside:read(40,160),boundaryDark:read(245,160)};
  const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;display:grid;place-items:center;background:#222;z-index:99999';host.append(renderer.domElement);document.body.append(host);
  const initial=renderer.domElement.toDataURL();
  setSiteFixtureSwitch(s,'light:a',false);draw();
  const after={lit:read(150,160),dark:read(300,160),outside:read(40,160)};
  floor.material=toon;draw();
  const toonDark=read(150,160);
  const materials=renderer.info.programs?.length??0;
  receiver.dispose();geometry.dispose();m.dispose();toon.dispose();sample.dispose();renderer.dispose();host.remove();
  return {before,after,toonDark,materials,initial};
 });
 assert.deepEqual(errors,[]);
 assert.ok(result.before.lit>result.before.dark+25,JSON.stringify(result.before));
 assert.ok(result.before.boundaryDark<result.before.lit,JSON.stringify(result.before));
 assert.ok(result.before.outside>result.before.dark+25);
 assert.ok(result.after.lit<result.before.lit-20);
 assert.ok(Math.abs(result.before.outside-result.after.outside)<3);
 assert.ok(Number.isFinite(result.toonDark));
 await writeFile(out+'/rooms.png',Buffer.from(result.initial.split(',')[1],'base64'));
 delete result.initial;
 await writeFile(out+'/results.json',JSON.stringify(result,null,2));
 console.log('EIE_LIGHTING '+JSON.stringify(result));
}finally{await browser?.close();server.kill('SIGTERM');}
