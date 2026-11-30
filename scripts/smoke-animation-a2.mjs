/** A2.0: real WebGL motion gallery, not an offline projected-pose mock. */
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const port=4212,origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js',
 '--host','127.0.0.1','--port',String(port),'--strictPort'],
 {stdio:'ignore'});
const ha13=process.argv.includes('--ha13')?'1':process.argv.includes('--ha13-baseline')?'0':null;
const ha10=ha13!==null?'1':process.argv.includes('--ha10')?'1':process.argv.includes('--ha10-baseline')?'0':null;
const ha9=ha10!==null?'1':process.argv.includes('--ha9')?'1':process.argv.includes('--ha9-baseline')?'0':null;
const ha8=ha9!==null?'1':process.argv.includes('--ha8')?'1':process.argv.includes('--ha8-baseline')?'0':null;
const ha7=ha8!==null?'1':process.argv.includes('--ha7')?'1':process.argv.includes('--ha7-baseline')?'0':null;
const ha6=ha7!==null?'1':process.argv.includes('--ha6')?'1':process.argv.includes('--ha6-baseline')?'0':null;
const ha5=ha6!==null?'1':process.argv.includes('--ha5')?'1':process.argv.includes('--ha5-baseline')?'0':null;
const ha4=ha5!==null?'1':process.argv.includes('--ha4')?'1':process.argv.includes('--ha4-baseline')?'0':null;
const ha3=ha4!==null?'1':process.argv.includes('--ha3')?'1':process.argv.includes('--ha3-baseline')?'0':null;
const ha2=ha3!==null?'1':process.argv.includes('--ha2')?'1':process.argv.includes('--ha2-baseline')?'0':null;
const out=ha13!==null?'artifacts/ha13/gallery/'+(ha13==='1'?'candidate':'baseline'):
 ha10!==null?'artifacts/ha10/gallery/'+(ha10==='1'?'candidate':'baseline'):
 ha9!==null?'artifacts/ha9/gallery/'+(ha9==='1'?'candidate':'baseline'):
 ha8!==null?'artifacts/ha8/gallery/'+(ha8==='1'?'candidate':'baseline'):
 ha7!==null?'artifacts/ha7/gallery/'+(ha7==='1'?'candidate':'baseline'):
 ha6!==null?'artifacts/ha6/gallery/'+(ha6==='1'?'candidate':'baseline'):
 ha5!==null?'artifacts/ha5/gallery/'+(ha5==='1'?'candidate':'baseline'):
 ha4!==null?'artifacts/ha4/gallery/'+(ha4==='1'?'candidate':'baseline'):
 ha3!==null?'artifacts/ha3/gallery/'+(ha3==='1'?'candidate':'baseline'):
 ha2===null?'artifacts/animation-a2/gallery':
 'artifacts/ha2/gallery/'+(ha2==='1'?'candidate':'baseline');
await mkdir(out,{recursive:true});
const fullTracks=[
 {name:'walk',time:900},{name:'run',time:850},
 {name:'accelerate',time:950},{name:'stop',time:1300},
 {name:'restart',time:1800},
 {name:'strafe-reverse',time:1550},{name:'turn-90',time:1250},
 {name:'strafe-left',time:750},{name:'strafe-right',time:750},
 {name:'back',time:1250},{name:'turn-180',time:1800},
 {name:'pivot-reverse',time:2200},
 {name:'pie',time:1500},{name:'crouch-walk',time:1200},
 {name:'active-aim',time:1100},{name:'short-stock',time:900},
 {name:'low-ready',time:650},{name:'high-ready',time:650},
 {name:'ready',time:650},{name:'point-shoot',time:650}
];
const tracks=ha13!==null?[
 {name:'walk',time:900,armor:'armor-bare',pack:'no-pack'},
 {name:'walk',time:900,armor:'plate-standard',pack:'field-pack'},
 {name:'run',time:850,armor:'plate-standard',pack:'field-pack'},
 {name:'accelerate',time:950,armor:'plate-standard',pack:'rucksack'},
 {name:'stop',time:1300,armor:'plate-standard',pack:'rucksack'},
 {name:'active-aim',time:1100,armor:'plate-standard',pack:'field-pack'}
]:ha10!==null?[
 {name:'wounded',time:900},{name:'wounded-arm',time:1000},
 {name:'wounded-leg',time:1000},{name:'wounded-head',time:900},
 {name:'flash-stagger',time:850},{name:'down-forward',time:750},
 {name:'down-back',time:750},{name:'down-left',time:750},
 {name:'down-right',time:750},{name:'down-slump',time:900}
]:ha9!==null?[
 {name:'pre-open-handle',time:550},{name:'pre-open-handle',time:1200},
 {name:'pre-open-hinge',time:1200},{name:'pre-open-cancel',time:2450},
 {name:'stack-shoulder',time:1200},{name:'stack-shoulder-crouch',time:1200},
 {name:'stack-shoulder-cancel',time:2450},{name:'door',time:1000},
 {name:'kick',time:1000},{name:'bash',time:1000}
]:ha8!==null?[
 {name:'idle',time:900},{name:'idle',time:2600},
 {name:'idle-relaxed',time:1700},{name:'idle-watch',time:1700},
 {name:'idle-observe',time:1700},{name:'idle-tense',time:1700},
 {name:'idle-injured',time:1700},{name:'stop',time:1500},
 {name:'aim',time:1500}
]:ha7!==null?[
 {name:'reload-emergency',time:880,weapon:'ar-m4a1'},
 {name:'reload-retention',time:880,weapon:'ak-akm'},
 {name:'reload-emergency',time:890,weapon:'hk-mp5a3'},
 {name:'reload-shotgun',time:140,weapon:'r870-police-wood'},
 {name:'reload-interrupt',time:1000,weapon:'ar-m4a1'},
 {name:'pistol-reload-emergency',time:650,weapon:'glock-g19-gen3'},
 {name:'pistol-reload-interrupt',time:1100,weapon:'glock-g19-gen3'}
]:ha6!==null?[
 {name:'pistol-draw',time:250,weapon:'glock-g19-gen3'},
 {name:'pistol-draw',time:450,weapon:'glock-g19-gen3'},
 {name:'pistol-holster',time:450,weapon:'glock-g19-gen3'},
 {name:'pistol-holster',time:650,weapon:'glock-g19-gen3'},
 {name:'low-ready',time:650,weapon:'ar-m4a1'},
 {name:'short-stock',time:900,weapon:'ak-akm'},
 {name:'high-ready',time:650,weapon:'hk-mp5a3'}
]:ha5!==null?[
 {name:'posture-cycle',time:850},{name:'posture-cycle',time:2550},
 {name:'posture-moving',time:920},{name:'posture-interrupt',time:1050},
 {name:'posture-kneel',time:950},{name:'posture-escort',time:2200},
 {name:'posture-medical',time:950},{name:'posture-cover',time:950}
]:ha4!==null?[
 {name:'accelerate',time:200},{name:'accelerate',time:950},
 {name:'stop',time:1300},{name:'restart',time:1700},
 {name:'strafe-reverse',time:1600},{name:'turn-90',time:1250},
 {name:'turn-180',time:1800},{name:'pivot-reverse',time:2200},
 {name:'walk',time:900},{name:'run',time:850}
]:ha2===null?fullTracks:[
 {name:'walk',time:330},{name:'walk',time:900},
 {name:'run',time:330},{name:'run',time:850},
 {name:'strafe-left',time:750},{name:'strafe-right',time:750},
 {name:'back',time:1250},{name:'pie',time:1500},
 {name:'crouch-walk',time:1200},{name:'squeeze',time:900},
 {name:'wounded',time:900}
];
try{
 let ready=false;
 for(let i=0;i<110;i++){
  try{if((await fetch(origin+'/operator-lab.html')).ok){ready=true;break;}}
  catch{}
  await new Promise(r=>setTimeout(r,140));
 }
 if(!ready)throw Error('A2 Vite lab unavailable');
 const browser=await chromium.launch({headless:true,args:[
  '--enable-webgl','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},
   deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/operator-lab.html?tab=poses'+(ha2===null?'':'&ha2='+ha2)+(ha3===null?'':'&ha3='+ha3)+(ha4===null?'':'&ha4='+ha4)+(ha5===null?'':'&ha5='+ha5)+(ha6===null?'':'&ha6='+ha6)+(ha7===null?'':'&ha7='+ha7)+(ha8===null?'':'&ha8='+ha8)+(ha9===null?'':'&ha9='+ha9)+(ha10===null?'':'&ha10='+ha10)+(ha13===null?'':'&ha13='+ha13),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#preview')?.dataset.ready==='true',
   null,{timeout:40000});
  // Pose QA MUST render a physical firearm. The Lab defaults to an
  // unarmed mannequin, which previously made carry screenshots misleading.
  await page.locator('#poseWeapon').selectOption('ar-m4a1');
  if(ha2!==null){
   await page.waitForFunction(mode=>document.querySelector('#preview')?.dataset.authoredLocomotion===mode,
    ha2==='1'?'ha2':'baseline',{timeout:20000});
   if(await page.locator('#gaitReference').inputValue()!=='candidate')
    throw Error('HA2 comparison must use identical hybrid contact source');
  }
  if(ha3!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredLowerBody===mode,
    ha3==='1'?'ha3':'baseline',{timeout:20000});
  if(ha4!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredTransitions===mode,
    ha4==='1'?'ha4':'baseline',{timeout:20000});
  if(ha5!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredPosture===mode,
    ha5==='1'?'ha5':'baseline',{timeout:20000});
  if(ha6!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredHandling===mode,
    ha6==='1'?'ha6':'baseline',{timeout:20000});
  if(ha7!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredManipulation===mode,
    ha7==='1'?'ha7':'baseline',{timeout:20000});
  if(ha8!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredIdle===mode,
    ha8==='1'?'ha8':'baseline',{timeout:20000});
  if(ha9!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredInteraction===mode,
    ha9==='1'?'ha9':'baseline',{timeout:20000});
  if(ha10!==null)await page.waitForFunction(mode=>
    document.querySelector('#preview')?.dataset.authoredTrauma===mode,
    ha10==='1'?'ha10':'baseline',{timeout:20000});
  if(ha13!==null)await page.waitForFunction(mode=>document.querySelector('#preview')?.dataset.authoredEquipmentWeight===mode,ha13==='1'?'ha13':'baseline');
  const carryModes={
   'low-ready':'low','high-ready':'high','ready':'ready',
   'point-shoot':'point','active-aim':'ads','short-stock':'short'
  };
  for(const item of tracks){
   if(item.armor)await page.locator('#poseArmor').selectOption(item.armor);
   if(item.pack)await page.locator('#posePack').selectOption(item.pack);
   if(item.weapon)await page.locator('#poseWeapon').selectOption(item.weapon);
   await page.locator('#poseAnimation').selectOption(item.name);
   await page.locator('#timeline').evaluate((node,time)=>{
    node.value=String(time);node.dispatchEvent(new Event('input',{bubbles:true}));
   },item.time);
   await page.waitForFunction(({name,time})=>{
    const d=document.querySelector('#preview')?.dataset;
    return d?.ready==='true'&&d.track===name&&
      Math.abs(Number(d.time)-time/1000)<.003&&Number(d.drawCalls)>0;
   },item,{timeout:20000});
   if(carryModes[item.name])
    await page.waitForFunction(({mode})=>
     document.querySelector('#preview')?.dataset.weaponHandling===mode,
     {mode:carryModes[item.name]},{timeout:20000});
   if(ha6===null&&await page.locator('#weapon').inputValue()!=='carbine')
    throw Error('Weapon QA unexpectedly became unarmed');
   await page.screenshot({path:out+'/iphone-'+item.name+(ha2===null?'':'-'+item.time)+(item.pack?'-'+item.pack:'')+'.png'});
  }
  await page.setViewportSize({width:1120,height:820});
  for(const item of (ha2!==null?tracks:[tracks[0],tracks[1],tracks[4],tracks[9],
   ...tracks.filter(t=>['low-ready','high-ready','ready','point-shoot',
      'active-aim','short-stock'].includes(t.name))])){
   if(item.armor)await page.locator('#poseArmor').selectOption(item.armor);
   if(item.pack)await page.locator('#posePack').selectOption(item.pack);
   if(item.weapon)await page.locator('#poseWeapon').selectOption(item.weapon);
   await page.locator('#poseAnimation').selectOption(item.name);
   await page.locator('#timeline').evaluate((node,time)=>{
    node.value=String(time);node.dispatchEvent(new Event('input',{bubbles:true}));
   },item.time);
   await page.waitForFunction(({name,time})=>{
    const d=document.querySelector('#preview')?.dataset;
    return d?.track===name&&Math.abs(Number(d.time)-time/1000)<.003;
   },item,{timeout:20000});
   if(carryModes[item.name])
    await page.waitForFunction(({mode})=>
     document.querySelector('#preview')?.dataset.weaponHandling===mode,
     {mode:carryModes[item.name]},{timeout:20000});
   await page.screenshot({path:out+'/desktop-'+item.name+(ha2===null?'':'-'+item.time)+(item.pack?'-'+item.pack:'')+'.png'});
  }
  // Three silhouettes cannot prove all weapon families, but these are
  // actual 3D model frames of distinct AR, AK and HK proportions, not a
  // generic procedural illustration.
  for(const id of (ha2===null?['ak-akm','hk-g3a3','hk-mp5a3']:[])){
   await page.locator('#poseWeapon').selectOption(id);
   for(const name of ['low-ready','high-ready','short-stock']){
    await page.locator('#poseAnimation').selectOption(name);
    await page.locator('#timeline').evaluate(node=>{
     node.value='650';node.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await page.waitForFunction(({id,mode})=>{
     const d=document.querySelector('#preview')?.dataset;
     return d?.ready==='true'&&d.poseFitWeapon===id&&
      d.weaponHandling===mode&&d.track!==undefined&&
      Math.abs(Number(d.time)-.650)<.003;
    },{id,mode:carryModes[name]},{timeout:20000});
    await page.screenshot({path:out+'/desktop-'+id+'-'+name+'.png'});
   }
  }
  if(errors.length)throw Error('A2 browser errors: '+errors.join('; '));
  console.log('A2 actual mobile/desktop WebGL motion gallery PASS',tracks.length);
 }finally{await browser.close();}
}finally{server.kill('SIGTERM');}
