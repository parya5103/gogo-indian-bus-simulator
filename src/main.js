import * as THREE from 'three';
import { stepVehicle } from './physics/vehicle.js';
import { getRoadLines } from './world/osm-roads.js';
import './style.css';

const mount = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb5a6);
scene.fog = new THREE.Fog(0x9bb5a6, 90, 420);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1200);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x52634b, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-40, 90, 30); sun.castShadow = true; scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200,1200), new THREE.MeshStandardMaterial({color:0x718d70}));
ground.rotation.x = -Math.PI/2; ground.position.y=-0.12; ground.receiveShadow=true; scene.add(ground);

const bus = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(2.7,3.3,8.5), new THREE.MeshStandardMaterial({color:0xd52c24,roughness:.55}));
body.position.y=2.25; body.castShadow=true; bus.add(body);
const glass = new THREE.Mesh(new THREE.BoxGeometry(2.45,1.05,.12), new THREE.MeshStandardMaterial({color:0x18384b,metalness:.15,roughness:.2}));
glass.position.set(0,3.05,-4.31); bus.add(glass);
const front = new THREE.Mesh(new THREE.BoxGeometry(2.72,.45,.18), new THREE.MeshStandardMaterial({color:0xf0c34b}));
front.position.set(0,.95,-4.3); bus.add(front);
for (const x of [-1.42,1.42]) for (const z of [-2.7,2.7]) {
 const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.32,20),new THREE.MeshStandardMaterial({color:0x17191c}));
 wheel.rotation.z=Math.PI/2; wheel.position.set(x,.72,z); bus.add(wheel);
}
scene.add(bus);

function addRoads(lines) {
 const material = new THREE.MeshStandardMaterial({color:0x34383b,roughness:1});
 for (const line of lines) {
  for (let i=1;i<line.length;i++) {
   const [ax,az]=line[i-1], [bx,bz]=line[i];
   const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
   if (len<1 || len>180) continue;
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(6.5,.08,len),material);
   mesh.position.set((ax+bx)/2,.02,(az+bz)/2);
   mesh.rotation.y=Math.atan2(dx,dz); mesh.receiveShadow=true; scene.add(mesh);
  }
 }
}
let mapReady=false;
try {
 const response=await fetch('/data/indore-roads.geojson');
 if(response.ok){const geo=await response.json();const lines=getRoadLines(geo);addRoads(lines);mapReady=lines.length>0;}
} catch(error) { console.warn('Indore OSM data is not installed yet.',error); }
document.querySelector('#notice').textContent=mapReady?'Indore OpenStreetMap roads loaded · OSM attribution':'Prototype ready. Run npm run map:indore to download real Indore roads.';

const input={throttle:0,brake:0,steer:0};
let vehicle={speed:0,steering:0};
let cameraMode=0;
const keys=new Set();
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key.toLowerCase()==='c')toggleCamera();if(e.key.toLowerCase()==='h')honk();});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function toggleCamera(){cameraMode=(cameraMode+1)%2;}
function honk(){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const ctx=new Audio();const osc=ctx.createOscillator();const gain=ctx.createGain();osc.type='sawtooth';osc.frequency.value=210;gain.gain.value=.07;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.28);osc.onended=()=>ctx.close();}
document.querySelector('#camera').addEventListener('click',toggleCamera);
document.querySelector('#horn').addEventListener('click',honk);
for(const button of document.querySelectorAll('[data-control]')){
 const {control,value}=button.dataset;
 const start=e=>{e.preventDefault();input[control]=Number(value);button.setPointerCapture?.(e.pointerId);};
 const end=()=>{input[control]=0;};
 button.addEventListener('pointerdown',start);button.addEventListener('pointerup',end);button.addEventListener('pointercancel',end);button.addEventListener('lostpointercapture',end);
}
let last=performance.now();
function animate(now){
 requestAnimationFrame(animate);
 const dt=Math.min((now-last)/1000,.05);last=now;
 input.throttle=keys.has('w')||keys.has('arrowup')?1:input.throttle;
 input.brake=keys.has('s')||keys.has('arrowdown')?1:input.brake;
 input.steer=keys.has('a')||keys.has('arrowleft')?-1:keys.has('d')||keys.has('arrowright')?1:input.steer;
 vehicle=stepVehicle(vehicle,input,dt);
 bus.rotation.y-=vehicle.steering*vehicle.speed*.012*dt;
 const forward=new THREE.Vector3(Math.sin(bus.rotation.y),0,-Math.cos(bus.rotation.y));
 bus.position.addScaledVector(forward,vehicle.speed*dt);
 if(!keys.has('w')&&!keys.has('arrowup')&&input.throttle===0)input.throttle=0;
 if(!keys.has('s')&&!keys.has('arrowdown')&&input.brake===0)input.brake=0;
 if(!keys.has('a')&&!keys.has('arrowleft')&&!keys.has('d')&&!keys.has('arrowright'))input.steer=0;
 if(cameraMode===0){const target=bus.position.clone().add(new THREE.Vector3(0,7,14).applyAxisAngle(new THREE.Vector3(0,1,0),bus.rotation.y));camera.position.lerp(target,.09);camera.lookAt(bus.position.x,bus.position.y+1,bus.position.z);}
 else {const offset=new THREE.Vector3(0,3.2,-1.2).applyAxisAngle(new THREE.Vector3(0,1,0),bus.rotation.y);camera.position.copy(bus.position).add(offset);camera.lookAt(bus.position.clone().add(forward.multiplyScalar(18)).add(new THREE.Vector3(0,2,0)));}
 document.querySelector('#speed').textContent=String(Math.round(vehicle.speed*3.6));
 document.querySelector('#gear').textContent=vehicle.speed<.2?'GEAR N':`GEAR ${Math.min(6,Math.ceil(vehicle.speed/5.5))}`;
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
