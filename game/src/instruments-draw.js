import * as THREE from '../vendor/three.module.min.js';
import { canvasTexture } from './scene-primitives.js';
import { clamp } from './random.js';

export const DIALS = {
  speed: { name:'AIRSPEED', units:'KNOTS', ticks:[0,20,40,60,80,100,120,140,160], max:160, arc:1.5, green:[48,112] },
  altitude: { name:'ALTITUDE', units:'FEET', ticks:[0,1,2,3,4,5,6,7,8,9], max:10, full:true },
  climb: { name:'VERTICAL SPEED', units:'1000 FT / MIN', ticks:['−2','−1','0','1','2'], max:4, arc:1.5 },
  rpm: { name:'ENGINE RPM', units:'× 100', ticks:[0,5,10,15,20,25,30], max:30, arc:1.5, green:[15,26] },
  heading: { name:'GYRO HEADING', units:'MAGNETIC', ticks:['N','03','06','E','12','15','S','21','24','W','30','33'], max:12, full:true },
  fuel: { name:'FUEL QTY', units:'PERCENT', ticks:['E','¼','½','¾','F'], max:100, arc:1.5 }
};

function arcAngle(t,full) {
  return full ? -Math.PI/2 + Math.PI*2*t : Math.PI*.75+Math.PI*1.5*t;
}

export function dialFace(spec) {
  return canvasTexture(256,256,(ctx,w,h)=>{
    const r=w/2,c=r;
    const fill=ctx.createRadialGradient(c,c,15,c,c,r);
    fill.addColorStop(0,'#324653');fill.addColorStop(.7,'#192e3a');fill.addColorStop(1,'#091a26');
    ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#78a3aa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(c,c,r*.89,0,Math.PI*2);ctx.stroke();
    const count=spec.ticks.length;
    const ticks=(spec.full?count:count-1)*5;
    if(spec.green) {
      ctx.strokeStyle='#73baa5';ctx.lineWidth=7;ctx.beginPath();
      ctx.arc(c,c,r*.82,arcAngle(spec.green[0]/spec.max,false),arcAngle(spec.green[1]/spec.max,false));ctx.stroke();
      ctx.strokeStyle='#db8062';ctx.beginPath();ctx.arc(c,c,r*.82,arcAngle(.94,false),arcAngle(1,false));ctx.stroke();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<=ticks;i++){
      const angle=arcAngle(i/ticks,spec.full), long=i%5===0;
      const x=Math.cos(angle),y=Math.sin(angle);
      ctx.strokeStyle=long?'#e8e5c7':'#9ab6b3';ctx.lineWidth=long?2.8:1.25;
      ctx.beginPath();
      ctx.moveTo(c+x*r*.86,c+y*r*.86);
      ctx.lineTo(c+x*r*(long?.72:.79),c+y*r*(long?.72:.79));ctx.stroke();
      if(long && i/5<count) {
        ctx.fillStyle='#f3e6bc';ctx.font='bold '+(spec.full?17:18)+'px system-ui';
        ctx.fillText(spec.ticks[i/5],c+x*r*.59,c+y*r*.59);
      }
    }
    ctx.fillStyle='#bdc9bf';ctx.font='bold 12px system-ui';
    ctx.fillText(spec.name,c,c+44);
    ctx.fillStyle='#96b4bb';ctx.font='10px system-ui';ctx.fillText(spec.units,c,c+59);
    ctx.fillStyle='#64828a';ctx.fillRect(c-10,c-1,20,2);
  });
}

export function needleMesh(length,width,color='#f4ba74') {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([
    -width*.55,-length*.20,0, width*.55,-length*.20,0, width*.27,length*.13,0,
    0,length,0, -width*.27,length*.13,0
  ],3));
  geometry.setIndex([0,1,2,0,2,4,4,2,3]);geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));
}

export function dialNeedleAngle(value,max,full) {
  const ratio=full ? ((value%max)+max)%max/max : clamp(value/max,0,1);
  return -arcAngle(ratio,full)-Math.PI/2;
}

export function attitudeFace() {
  return canvasTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#276489';ctx.fillRect(0,0,w,h/2);
    ctx.fillStyle='#8d6b4a';ctx.fillRect(0,h/2,w,h/2);
    ctx.fillStyle='#e9e0bf';ctx.fillRect(0,h/2-2,w,4);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px system-ui';ctx.strokeStyle='#ebebd8';
    for(let i=-4;i<=4;i++){
      if(!i)continue;const y=h/2+i*19;
      ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w/2-30,y);ctx.lineTo(w/2+30,y);ctx.stroke();
      ctx.fillText(Math.abs(i)*5,w/2-44,y);ctx.fillText(Math.abs(i)*5,w/2+44,y);
    }
  });
}

export function glassTexture() {
  return canvasTexture(128,128,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.beginPath();ctx.arc(64,64,62,0,Math.PI*2);ctx.clip();
    const g=ctx.createLinearGradient(0,0,128,128);g.addColorStop(0,'#d8f0ff77');g.addColorStop(.28,'#d8f0ff22');g.addColorStop(.47,'#d8f0ff00');g.addColorStop(1,'#cae3ec15');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#edf9ff3c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(64,64,58,3.6,5.05);ctx.stroke();
    ctx.restore();
  });
}
