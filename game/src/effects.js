import * as THREE from '../vendor/three.module.min.js';
import { seededRandom, clamp } from './random.js';
import { terrainHeight } from './glacier-terrain.js';
import { canvasTexture, cylinder, box, material, flatPlane, groundShadowTexture } from './scene-primitives.js';
import { sunDirection } from './sky-twilight.js';

function powderTexture() {
  return canvasTexture(64,64,(ctx,w,h)=>{
    const fade=ctx.createRadialGradient(32,32,1,32,32,32);
    fade.addColorStop(0,'#f5fcffdc');fade.addColorStop(.30,'#e1f4f8ac');
    fade.addColorStop(.66,'#c2def83a');fade.addColorStop(1,'#c2def800');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
  });
}

class PowderTrail {
  constructor(scene,seed,count=420) {
    this.random=seededRandom(seed);
    this.count=count;
    this.particles=Array.from({length:count},()=>({life:0,x:0,y:-999,z:0,vx:0,vy:0,vz:0}));
    this.cursor=0;
    const positions=new Float32Array(count*3);
    for(let i=0;i<count;i++)positions[i*3+1]=-999;
    this.geometry=new THREE.BufferGeometry();
    this.geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    this.points=new THREE.Points(this.geometry,new THREE.PointsMaterial({
      size:1.9,map:powderTexture(),transparent:true,opacity:.81,depthWrite:false,sizeAttenuation:true,color:'#d7edf7'
    }));
    this.points.frustumCulled=false;scene.add(this.points);
    this.carry=0;
  }
  reset(){for(const p of this.particles)p.life=0;this.carry=0;this.cursor=0;}
  update(state,dt) {
    const onIce=(state.onGround||state.crashed||state.clearance<3.15);
    const intensity=onIce?clamp(state.speed/26,0,2.2):0;
    this.carry+=dt*intensity*(state.crashed?170:110);
    const forwardX=Math.sin(state.heading),forwardZ=-Math.cos(state.heading);
    const rightX=Math.cos(state.heading),rightZ=Math.sin(state.heading);
    while(this.carry>=1){
      this.carry--;
      const p=this.particles[this.cursor++%this.count];
      const side=this.random()<.5?-1:1;
      p.x=state.x+rightX*side*(1.9+this.random()*.7)-forwardX*(.6+this.random()*2.9);
      p.z=state.z+rightZ*side*(1.9+this.random()*.7)-forwardZ*(.6+this.random()*2.9);
      p.y=terrainHeight(p.x,p.z)+.36+this.random()*.55;
      p.vx=state.wind.x*.65+rightX*side*(2+this.random()*3)-forwardX*(3+this.random()*4);
      p.vz=state.wind.z*.65+rightZ*side*(2+this.random()*3)-forwardZ*(3+this.random()*4);
      p.vy=.6+this.random()*(state.crashed?5:2.6);
      p.life=.55+this.random()*(state.crashed?1.8:1.3);
    }
    const pos=this.geometry.attributes.position;
    for(let i=0;i<this.count;i++){
      const p=this.particles[i];
      if(p.life>0){
        p.life-=dt;
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
        p.vy-=dt*2.8;
        p.y=Math.max(p.y,terrainHeight(p.x,p.z)+.18);
        pos.setXYZ(i,p.x,p.y,p.z);
      }else pos.setXYZ(i,0,-999,0);
    }
    pos.needsUpdate=true;
  }
}

function canister() {
  const group=new THREE.Group();
  const orange=material('#d47835',.56), band=material('#f1e2b9',.72), metal=material('#5f7882',.59,{metalness:.2});
  cylinder(group,.6,.6,1.9,[0,0,0],orange,16);
  for(const y of [-.74,.74])cylinder(group,.65,.65,.23,[0,y,0],metal,16);
  cylinder(group,.49,.62,.27,[0,1.07,0],band,16);
  cylinder(group,.53,.60,.26,[0,-1.04,0],band,16);
  box(group,[.1,.36,.16],[0,1.28,0],metal);
  box(group,[.65,.12,.2],[0,1.36,0],metal);
  return group;
}

function flurryField(scene,seed) {
  const random=seededRandom(seed+322);
  const count=100;
  const data=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    data[i*3]=(random()-.5)*350;data[i*3+1]=(random()-.5)*160;data[i*3+2]=(random()-.5)*350;
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(data,3));
  const points=new THREE.Points(geometry,new THREE.PointsMaterial({
    color:'#d8f0fd',size:.43,sizeAttenuation:true,transparent:true,opacity:.49,depthWrite:false,map:powderTexture()
  }));
  points.frustumCulled=false;scene.add(points);
  return points;
}

export function createEffects(scene,aircraft,seed) {
  const plume=new PowderTrail(scene,seed+111);
  const flurry=flurryField(scene,seed);
  const shadow=flatPlane(scene,20,12,[0,.18,0],new THREE.MeshBasicMaterial({
    map:groundShadowTexture(),transparent:true,depthWrite:false,opacity:.85
  }));
  const mounted=canister();mounted.rotation.x=Math.PI/2; mounted.position.set(0,-1.36,.1);aircraft.root.add(mounted);
  const falling=[canister(),canister()];
  falling.forEach(item=>{scene.add(item);item.visible=false;});
  return {
    reset(){plume.reset();},
    update(state,tracker,dt) {
      plume.update(state,dt);
      flurry.position.set(state.x+Math.sin(state.time*.51)*9,state.y,state.z+Math.cos(state.time*.39)*7);
      flurry.visible=!state.onGround;
      const offset=Math.min(95,state.clearance*1.45);
      const x=state.x-sunDirection.x*offset,z=state.z-sunDirection.z*offset;
      shadow.position.set(x,terrainHeight(x,z)+.24,z);
      shadow.rotation.z=state.heading;
      shadow.material.opacity=clamp(.87-state.clearance*.012,0,.72);
      shadow.scale.set(1+state.clearance*.026,1+state.clearance*.015,1);
      mounted.visible=tracker.id==='drop'&&tracker.remaining>0;
      falling.forEach((item,i)=>{
        const p=tracker.payloads[i];item.visible=!!p;
        if(p){
          item.position.set(p.x,p.y,p.z);
          item.rotation.set(p.landed?.15:Math.sin(p.age*6)*.32,p.age*1.2,p.landed?0:Math.sin(p.age*5)*.18);
        }
      });
    }
  };
}
