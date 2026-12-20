import * as THREE from '../vendor/three.module.min.js';
import { SOUNDING_RINGS, CREVASSE_ROUTE, DROP_PAD } from './world-layout.js';
import { terrainHeight } from './glacier-terrain.js';
import { canvasTexture, cylinder, box, material, flatPlane } from './scene-primitives.js';

const activeOrange='#ffb977';
const iceBlue='#a9e7e9';

function signSprite(text,color) {
  const map=canvasTexture(512,112,(ctx,w,h)=>{
    ctx.fillStyle='#102d43e6';ctx.fillRect(10,9,w-20,h-18);
    ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(10,9,w-20,h-18);
    ctx.fillStyle=color;ctx.font='bold 49px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(text,w/2,h/2);
  });
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));
  sprite.scale.set(82,18,1);
  return sprite;
}

function soundingGate(data,index) {
  const group=new THREE.Group();
  group.position.set(data.x,data.y,data.z);
  group.rotation.y=-data.heading;
  const material=new THREE.MeshBasicMaterial({color:activeOrange,transparent:true,opacity:.9});
  const haloMaterial=new THREE.MeshBasicMaterial({color:activeOrange,transparent:true,opacity:.15,depthWrite:false});
  const torus=new THREE.Mesh(new THREE.TorusGeometry(data.radius,.95,7,68),material);group.add(torus);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(data.radius,2.9,6,52),haloMaterial);group.add(halo);
  const segments=new THREE.Group();
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    const marker=box(segments,[3.3,1.3,1.3],[Math.cos(angle)*(data.radius+1.7),Math.sin(angle)*(data.radius+1.7),0],material);
    marker.rotation.z=angle+Math.PI/2;
  }
  group.add(segments);
  const label=signSprite('LAYER '+String(index+1).padStart(2,'0'),activeOrange);
  label.position.y=data.radius+15;group.add(label);
  return {group,material,haloMaterial,label,segments};
}

function photoGate(zone,index) {
  const group=new THREE.Group();group.position.set(zone.x,0,zone.z);
  const material=new THREE.MeshBasicMaterial({color:activeOrange,transparent:true,opacity:.92});
  const span=64;
  for(const side of [-1,1]){
    const x=side*span;
    const y=terrainHeight(zone.x+x,zone.z);
    cylinder(group,.6,.9,18,[x,y+9,0],new THREE.MeshStandardMaterial({color:'#a05039'}),8);
    for(let i=0;i<3;i++)cylinder(group,.74,.74,2,[x,y+4+i*5,0],new THREE.MeshBasicMaterial({color:'#f4e6c7'}),8);
    const beacon=new THREE.Mesh(new THREE.SphereGeometry(2,10,8),material);beacon.position.set(x,y+19.8,0);group.add(beacon);
    box(group,[1.5,35,1.5],[x*.66,y+37.5,0],material);
    box(group,[21,1.5,1.5],[x*.66-side*10,y+55,0],material);
    box(group,[15,1.5,1.5],[x*.66-side*7,y+20,0],material);
  }
  const label=signSprite('PHOTO '+String(index+1).padStart(2,'0'),activeOrange);
  label.position.y=terrainHeight(zone.x,zone.z)+67;group.add(label);
  return {group,material,label};
}

function impactMarker() {
  const group=new THREE.Group();
  const material=new THREE.MeshBasicMaterial({color:'#ffdc93',transparent:true,opacity:.9,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(5,6.3,32),material);ring.rotation.x=-Math.PI/2;group.add(ring);
  box(group,[15,.13,.6],[0,.08,0],material);
  box(group,[.6,.13,15],[0,.08,0],material);
  return group;
}

export function createSurveyMarkers(scene) {
  const sounding=SOUNDING_RINGS.map(soundingGate);
  const photo=CREVASSE_ROUTE.map(photoGate);
  const impact=impactMarker();
  for(const item of [...sounding,...photo])scene.add(item.group);
  scene.add(impact);
  return {
    update(tracker,description) {
      for(const [items,id] of [[sounding,'sounding'],[photo,'crevasse']]){
        items.forEach((item,index)=>{
          item.group.visible=tracker.id===id&&index>=tracker.completed&&index<=tracker.completed+3;
          const active=index===tracker.completed;
          item.material.color.set(active?activeOrange:iceBlue);item.material.opacity=active?1:.37;
          if(item.haloMaterial){item.haloMaterial.color.set(active?activeOrange:iceBlue);item.haloMaterial.opacity=active?.22:.025;}
          item.label.visible=active;
          if(item.segments)item.segments.visible=active;
        });
      }
      impact.visible=tracker.id==='drop'&&description.guess&&tracker.remaining>0;
      if(impact.visible){
        const p=description.guess;
        impact.position.set(p.x,terrainHeight(p.x,p.z)+.69,p.z);
        for(const child of impact.children)child.material.color.set(description.ready?'#81ecc0':'#ffd19a');
      }
    }
  };
}
