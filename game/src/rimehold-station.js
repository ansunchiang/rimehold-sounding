import * as THREE from '../vendor/three.module.min.js';
import { DROP_PAD, STATION } from './world-layout.js';
import { box, cylinder, beam, flatPlane, material, canvasTexture, softLightTexture, groundShadowTexture, batchStaticMeshes } from './scene-primitives.js';
import { seededRandom } from './random.js';

const wall = material('#b8c6c2');
const red = material('#9c483a');
const roof = material('#d9e4df');
const dark = material('#344a5c');
const amber = new THREE.MeshBasicMaterial({color:'#ffcc83'});
const steel = material('#718992',.54,{metalness:.22});
const black = material('#1f3442');

function hut(parent,x,z,w,l,h,color=red,name='') {
  const base = new THREE.Group();
  base.position.set(x,0,z);
  box(base,[w+2,.7,l+2],[0,.35,0],dark);
  box(base,[w,h,l],[0,h/2+.8,0],color);
  box(base,[w,.65,l],[0,1.1,0],wall);
  const peak = h + .8;
  const rise = w*.23;
  const roofAngle = Math.atan2(rise,w/2);
  const roofWidth = Math.hypot(w/2,rise)+1.4;
  for(const side of [-1,1]) {
    box(base,[roofWidth,.5,l+2.4],[side*w/4,peak+rise*.5,0],roof,[0,0,-side*roofAngle]);
  }
  const gable = new THREE.Shape();
  gable.moveTo(-w/2,0);gable.lineTo(w/2,0);gable.lineTo(0,rise);gable.closePath();
  const end = new THREE.Mesh(new THREE.ShapeGeometry(gable),color);
  end.position.set(0,peak,l/2+.01);base.add(end);
  const back = end.clone();back.rotation.y=Math.PI;back.position.z=-l/2-.01;base.add(back);
  for(let off=-l/2+4;off<l/2-2;off+=8) {
    box(base,[.21,h-.7,.33],[w/2+.05,h*.5+.8,off],dark);
    box(base,[.21,h-.7,.33],[-w/2-.05,h*.5+.8,off],dark);
    for(const side of [-1,1]) {
      box(base,[.35,2.5,3.8],[side*w/2,h*.56+1,off+1.5],dark);
      box(base,[.4,1.95,3.2],[side*(w/2+.14),h*.56+1,off+1.5],amber);
      box(base,[.5,2.2,.17],[side*(w/2+.2),h*.56+1,off+1.5],dark);
    }
  }
  box(base,[3.4,4.8,.35],[0,3.1,l/2+.1],dark);
  box(base,[2.8,4.2,.35],[0,3.1,l/2+.31],steel);
  box(base,[5,.7,3.5],[0,.55,l/2+1.8],dark);
  if(name){
    const texture=canvasTexture(512,96,(ctx,w,h) => {
      ctx.fillStyle='#dfe7df';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#294459';ctx.font='bold 52px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,w/2,h/2);
    });
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(w*.76,2.4),new THREE.MeshBasicMaterial({map:texture}));
    sign.position.set(0,peak-1.8,l/2+.41);base.add(sign);
  }
  parent.add(base);
  return base;
}

function latticeMast(scene,x,z) {
  const height=52, width=5;
  const feet=[[-width,0,-width],[width,0,-width],[width,0,width],[-width,0,width]];
  const point=(i,y) => [x+feet[i][0]*(1-y/height*.72),y,z+feet[i][2]*(1-y/height*.72)];
  for(let i=0;i<4;i++){
    beam(scene,point(i,0),point(i,height),.22,steel);
    for(let y=0;y<height-1;y+=8) {
      const next=Math.min(height,y+8);
      beam(scene,point(i,y),point((i+1)%4,y),.18,steel);
      beam(scene,point(i,y),point((i+1)%4,next),.15,red);
    }
  }
  cylinder(scene,.2,.35,10,[x,height+5,z],steel);
  beam(scene,[x-6,height+3,z],[x+6,height+3,z],.19,steel);
  for(const side of [-1,1]) {
    box(scene,[2.3,.22,1.5],[x+side*6,height+3,z],dark);
    beam(scene,[x+side*3,height+2,z-4],[x+side*3,height+2,z+4],.1,steel);
  }
  const beacon=new THREE.Mesh(new THREE.SphereGeometry(.8,10,8),new THREE.MeshBasicMaterial({color:'#ff6c4c'}));
  beacon.position.set(x,height+10.5,z);scene.add(beacon);
  const windVane = new THREE.Group();
  windVane.position.set(x,height+8,z);
  beam(windVane,[-4,0,0],[4,0,0],.13,steel);
  box(windVane,[2.8,1,.2],[-3,.4,0],red);
  scene.add(windVane);
  return windVane;
}

function stationLamp(scene,x,z,height,glowTexture) {
  cylinder(scene,.14,.27,height,[x,height/2,z],steel);
  beam(scene,[x,height-.5,z],[x+3,height,z],.15,steel);
  box(scene,[2.1,.48,1.3],[x+3,height,z],dark);
  box(scene,[1.7,.18,1],[x+3,height-.3,z],amber);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,opacity:.95,depthWrite:false}));
  glow.position.set(x+3,height-.4,z);glow.scale.set(17,17,1);scene.add(glow);
  const light=flatPlane(scene,26,26,[x+3,.24,z],new THREE.MeshBasicMaterial({
    map:glowTexture,transparent:true,opacity:.52,depthWrite:false,color:'#ffd398'
  }));
  return light;
}

function fuelDepot(scene,x,z) {
  const drumMaterials=[red,steel,material('#d29a50')];
  for(let i=0;i<16;i++){
    const dx=(i%4)*2.5,dz=Math.floor(i/4)*2.8;
    cylinder(scene,.97,.97,2.5,[x+dx,1.45,z+dz],drumMaterials[i%3]);
    for(const y of [.48,2.35]) cylinder(scene,1.03,1.03,.1,[x+dx,y,z+dz],dark);
  }
  const tank=cylinder(scene,3.4,3.4,16,[x+19,4,z+7],wall,20);
  tank.rotation.z=Math.PI/2;
  for(const d of [-5,5]) {
    box(scene,[2,1.5,4],[x+19+d,.9,z+7],dark);
  }
  box(scene,[.4,2.2,.4],[x+22,7.5,z+7],red);
}

function snowcat(scene,x,z) {
  const group = new THREE.Group();
  group.position.set(x,0,z); group.rotation.y=.65;
  for(const side of [-1,1]){
    box(group,[1.55,1.25,7.8],[side*2,.85,0],black);
    for(let i=0;i<6;i++){
      const wheel=cylinder(group,.65,.65,.43,[side*2.85,.8,-3+i*1.2],steel);
      wheel.rotation.z=Math.PI/2;
    }
  }
  box(group,[4,1.2,7.5],[0,1.8,0],red);
  box(group,[3.7,2.7,3.2],[0,3.4,-1.65],red);
  box(group,[3.15,1.25,.12],[0,3.75,-3.3],dark);
  box(group,[2.8,1.85,2.7],[0,3.15,2.1],wall);
  box(group,[4.5,.22,3.8],[0,4.85,-1.65],roof);
  scene.add(group);
}

function dropPad(scene) {
  const {x,z,radius}=DROP_PAD;
  const pad = canvasTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#8baebd';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#f9dfad';ctx.lineWidth=10;ctx.beginPath();ctx.arc(w/2,h/2,w*.44,0,2*Math.PI);ctx.stroke();
    ctx.strokeStyle='#e7f5ed';ctx.lineWidth=8;ctx.beginPath();ctx.arc(w/2,h/2,w*.28,0,2*Math.PI);ctx.stroke();
    ctx.fillStyle='#f0e6c7';ctx.fillRect(w*.47,h*.33,w*.06,h*.34);ctx.fillRect(w*.33,h*.47,w*.34,h*.06);
    ctx.font='bold 36px system-ui';ctx.textAlign='center';ctx.fillText('DROP',w/2,h*.22);
  });
  flatPlane(scene,radius*2,radius*2,[x,.15,z],new THREE.MeshStandardMaterial({map:pad,roughness:.93}));
  const glowTexture=softLightTexture();
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    const px=x+Math.cos(a)*radius*.95, pz=z+Math.sin(a)*radius*.95;
    cylinder(scene,.3,.7,1.2,[px,.6,pz],red);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color:'#ff9a58',opacity:.95,depthWrite:false}));
    glow.position.set(px,1.1,pz);glow.scale.set(10,10,1);scene.add(glow);
  }
}

export function createStation(scene,seed) {
  const station=new THREE.Group();station.name='Rimehold Station';
  const shadow=new THREE.MeshBasicMaterial({map:groundShadowTexture(),transparent:true,depthWrite:false,opacity:.75});
  flatPlane(station,250,330,[STATION.x+40,.1,STATION.z+8],shadow);
  const apron=flatPlane(station,165,240,[STATION.x+8,.11,STATION.z+5],material('#9bb8c6',.94));
  hut(station,151,-240,24,58,9,red,'RIMEHOLD');
  hut(station,197,-240,27,51,10,wall,'AEROMET');
  hut(station,245,-225,23,41,9,red,'LAB 02');
  hut(station,170,-134,35,49,12,wall,'HANGAR');
  hut(station,231,-140,18,29,7,red,'POWER');
  fuelDepot(station,113,-303);
  snowcat(station,119,-162);
  const vane=latticeMast(station,269,-352);
  const glow=softLightTexture();
  for(const [x,z] of [[122,-215],[220,-176],[240,-290],[195,-320],[100,-134],[265,-193]]) {
    stationLamp(station,x,z,12,glow);
  }
  const fence=material('#748b97');
  for(let z=-335;z<=-95;z+=16){
    cylinder(station,.19,.19,2.4,[284,1.2,z],fence,6);
    if(z<-95){beam(station,[284,.8,z],[284,.8,z+16],.062,fence);beam(station,[284,1.8,z],[284,1.8,z+16],.062,fence);}
  }
  dropPad(station);
  const sockGroup = new THREE.Group();
  sockGroup.position.set(51,0,-355);
  cylinder(sockGroup,.15,.24,12,[0,6,0],steel);
  const sock = new THREE.Group();sock.position.y=11.6;
  for(let i=0;i<5;i++) {
    const seg=cylinder(sock,.72-i*.09,.81-i*.09,1.5,[.65+i*1.43,0,0],i%2?wall:red,12);
    seg.rotation.z=-Math.PI/2;
    seg.position.y=-i*.18;
  }
  sockGroup.add(sock);station.add(sockGroup);
  batchStaticMeshes(station,[vane,sock]);
  scene.add(station);
  return { update(wind,time) {
    const angle=Math.atan2(wind.z,wind.x);
    sock.rotation.y=-angle;
    sock.rotation.z=-.12+.06*Math.sin(time*7);
    vane.rotation.y=-angle;
  }};
}
